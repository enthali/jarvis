#!/usr/bin/env python3
"""Compare the Needs a feature branch changed with its Change Contract.

Implements SPEC_REL_NEEDSCHECK / REQ_REL_NEEDSCHECK. The check reads only the
repository: the Needs data of two commits and the Contract file. It starts no
network access and writes only into a temporary directory.

Usage (from anywhere inside the repository):
    python scripts/check_contract_needs.py [--contract PATH] [--base REF]

Exit code 0 when no Need violates the rules, 1 when at least one does, 2 when
the check itself could not run, also for a Contract without a `## Goals` table.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path

DEFAULT_BASE = "development"
DOCS_DIR = "docs"
ONTOLOGY = "docs/Jarvis Ontology/ontology.toml"

SPEC_STATUSES = {"implemented", "verified"}
AC_STATUSES = {"approved", "verified"}
ID_PATTERN = re.compile(r"\b(?:US|AC)_[A-Za-z0-9]+(?:_[A-Za-z0-9]+)*")


class CheckError(Exception):
    """The check could not run; distinct from a Need violating a rule."""


def load_needs(path: Path) -> dict[str, dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    versions = data.get("versions", {})
    if not versions:
        raise CheckError(f"{path}: no 'versions' entry in needs.json")
    # The needs builder writes one version; take the current one when several exist.
    key = data.get("current_version", "")
    version = versions.get(key) or next(iter(versions.values()))
    return version.get("needs", {})


def changed_needs(base: dict[str, dict], head: dict[str, dict]) -> dict[str, dict]:
    """Needs whose ID is new or whose status or content differs; links are ignored."""
    changed = {}
    for need_id, need in head.items():
        old = base.get(need_id)
        if (
            old is None
            or old.get("status") != need.get("status")
            or old.get("content") != need.get("content")
        ):
            changed[need_id] = need
    return changed


def table_rows(text: str) -> list[list[str]]:
    """Cells of every table row in text, without the separator rows."""
    rows = []
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip("|").split("|")]
        if all(re.fullmatch(r":?-{3,}:?", cell) for cell in cells if cell):
            continue
        rows.append(cells)
    return rows


def section(contract: str, heading: str) -> str | None:
    """Body of the heading, up to the next heading of level 1 to 3."""
    level = len(heading) - len(heading.lstrip("#"))
    found = re.search(
        rf"^{re.escape(heading)}\s*$(.*?)(?=^#{{1,{level}}} |\Z)",
        contract,
        re.MULTILINE | re.DOTALL,
    )
    return found.group(1) if found else None


def parse_goals(contract: str) -> str:
    """Status cell of the `User Validation` goal ('' when the row is missing)."""
    body = section(contract, "## Goals")
    if body is None:
        raise CheckError("the Contract has no '## Goals' table; earlier formats are not checked")
    rows = table_rows(body)
    header = next((row for row in rows if "Status" in row), None)
    if header is None:
        raise CheckError("the '## Goals' table has no Status column")
    index = header.index("Status")
    for row in rows:
        if row[0].strip("*").strip() == "User Validation" and len(row) > index:
            return row[index]
    return ""


def parse_verification(contract: str) -> tuple[set[str], set[str], set[str]]:
    """IDs named in any Verification row, in User-owned rows, and in accepted User rows."""
    named: set[str] = set()
    user_named: set[str] = set()
    accepted: set[str] = set()
    outcome = 2
    for row in table_rows(section(contract, "### Verification") or ""):
        if "Owner" in row and "Outcome" in row:
            outcome = row.index("Outcome")
            continue
        found = set(ID_PATTERN.findall(" ".join(row)))
        named |= found
        if row[0].strip("*").strip() == "User":
            user_named |= found
            if len(row) > outcome and row[outcome].lower().startswith("accepted"):
                accepted |= found
    return named, user_named, accepted


def load_prefixes(ontology: Path) -> set[str]:
    """The `prefix` of every `[[needs.types]]` entry of the ontology file."""
    try:
        data = tomllib.loads(ontology.read_text(encoding="utf-8"))
    except (OSError, tomllib.TOMLDecodeError) as error:
        raise CheckError(f"{ontology}: cannot read the ontology: {error}") from error
    prefixes = {entry["prefix"] for entry in data.get("needs", {}).get("types", []) if "prefix" in entry}
    if not prefixes:
        raise CheckError(f"{ontology}: no [[needs.types]] prefix")
    return prefixes


def impact_tokens(contract: str) -> set[str]:
    """Upper-case PREFIX_NAME tokens of the Impact record; family references ending in `*` are skipped."""
    tokens = re.findall(r"\b[A-Z][A-Z0-9]*_[A-Z0-9_]*\*?", section(contract, "### Impact") or "")
    return {token for token in tokens if not token.endswith("*")}


def evaluate(
    base: dict[str, dict],
    head: dict[str, dict],
    contract: str,
    prefixes: set[str] | None = None,
) -> list[str]:
    """Return one `<ID>: <rule>` line per violation, ordered by Need ID.

    prefixes are the ontology's type prefixes; the repository's ontology when omitted.
    """
    if prefixes is None:
        prefixes = load_prefixes(Path(__file__).resolve().parent.parent / ONTOLOGY)
    goal_status = parse_goals(contract).strip()
    waived = re.fullmatch(r"n/a(?:\s*\([^()]*[^()\s][^()]*\))?", goal_status, re.IGNORECASE) is not None
    validated = re.fullmatch(r"checked @ [0-9a-fA-F]+", goal_status) is not None
    executed, user_named, accepted = parse_verification(contract)
    violations: list[str] = []

    for need_id, need in sorted(changed_needs(base, head).items()):
        need_type = need.get("type")
        status = need.get("status")
        if need_type in ("story", "req", "spec") and status not in SPEC_STATUSES:
            violations.append(
                f"{need_id}: REQ_REL_NEEDSCHECK AC-3: status '{status}' is not "
                "implemented or verified"
            )
        if need_type == "ac" and status not in AC_STATUSES:
            violations.append(
                f"{need_id}: REQ_REL_NEEDSCHECK AC-3: status '{status}' is not "
                "approved or verified"
            )
        if need_type == "story" and not waived and need_id not in user_named:
            violations.append(
                f"{need_id}: REQ_REL_NEEDSCHECK AC-4: not named in a Verification row "
                "owned by the User"
            )
        if need_type == "ac" and status in AC_STATUSES:
            expected = "verified" if need_id in executed else "approved"
            if status != expected:
                where = (
                    "names it in a Verification row"
                    if need_id in executed
                    else "does not name it in a Verification row"
                )
                violations.append(
                    f"{need_id}: REQ_REL_NEEDSCHECK AC-5: status is '{status}' but the "
                    f"Contract {where}, so '{expected}' is required"
                )
        if need_type in ("story", "ac") and not waived and need_id in user_named:
            if need_id not in accepted:
                violations.append(
                    f"{need_id}: REQ_REL_NEEDSCHECK AC-6: no User-owned Verification row "
                    "naming it has an Outcome that opens with 'accepted'"
                )
            if not validated:
                violations.append(
                    f"{need_id}: REQ_REL_NEEDSCHECK AC-6: a User-owned Verification row names it "
                    "but the User Validation goal is not 'checked @ <sha>'"
                )

    known = set(base) | set(head)
    for token in sorted(impact_tokens(contract) - known):
        if token.split("_")[0] + "_" in prefixes:
            problem = "named in Impact but not a Need of the base or the head"
        else:
            problem = "named in Impact with a prefix that is no type of the ontology"
        violations.append(f"{token}: REQ_REL_NEEDSCHECK AC-9: {problem}")
    return sorted(violations, key=lambda line: line.split(":")[0])


def git(repo: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(repo), *args], capture_output=True, text=True, encoding="utf-8"
    )
    if result.returncode != 0:
        raise CheckError(f"git {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout.strip()


def build_needs(worktree: Path, outdir: Path, ontology: Path) -> Path:
    """Build needs.json of a worktree with the given ontology (SPEC_REL_NEEDSCHECK AC-2)."""
    outdir.mkdir(parents=True, exist_ok=True)
    result = subprocess.run(
        [
            sys.executable, "-m", "sphinx", "-b", "needs", "-q",
            "-d", str(outdir / ".doctrees"),
            "-D", f"needs_from_toml={ontology}",
            str(worktree / DOCS_DIR), str(outdir),
        ],
        capture_output=True, text=True, encoding="utf-8",
    )
    produced = outdir / "needs.json"
    if not produced.exists():
        raise CheckError(f"needs build of {worktree} produced no needs.json:\n{result.stderr}")
    return produced


def run_with_builds(repo: Path, base_ref: str, contract_arg: str | None) -> list[str]:
    head_sha = git(repo, "rev-parse", "HEAD")
    merge_base = git(repo, "merge-base", base_ref, head_sha)

    if contract_arg:
        contract_rel = contract_arg
    else:
        branch = git(repo, "rev-parse", "--abbrev-ref", "HEAD")
        if not branch.startswith("feature/"):
            raise CheckError(
                f"branch '{branch}' is not feature/<name>; pass --contract explicitly"
            )
        contract_rel = f"docs/changes/{branch[len('feature/'):]}.md"

    tmp = Path(tempfile.mkdtemp(prefix="needscheck-"))
    worktrees: list[Path] = []
    try:
        for name, sha in (("base", merge_base), ("head", head_sha)):
            path = tmp / name
            git(repo, "worktree", "add", "--detach", str(path), sha)
            worktrees.append(path)
        head_tree = tmp / "head"
        contract_file = Path(contract_rel)
        if not contract_file.is_absolute():
            contract_file = head_tree / contract_rel
        if not contract_file.exists():
            raise CheckError(f"Contract not found at the branch head: {contract_rel}")

        ontology = head_tree / ONTOLOGY
        base_needs = load_needs(build_needs(tmp / "base", tmp / "out-base", ontology))
        head_needs = load_needs(build_needs(head_tree, tmp / "out-head", ontology))
        return evaluate(
            base_needs,
            head_needs,
            contract_file.read_text(encoding="utf-8"),
            load_prefixes(ontology),
        )
    finally:
        for path in worktrees:
            subprocess.run(
                ["git", "-C", str(repo), "worktree", "remove", "--force", str(path)],
                capture_output=True,
            )
        subprocess.run(["git", "-C", str(repo), "worktree", "prune"], capture_output=True)
        shutil.rmtree(tmp, ignore_errors=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--contract", help="Change Contract path (default docs/changes/<name>.md)")
    parser.add_argument("--base", default=DEFAULT_BASE, help=f"base ref (default {DEFAULT_BASE})")
    # The two options below feed prebuilt needs.json files and skip git and Sphinx.
    parser.add_argument("--base-needs", help="needs.json of the base (skips the builds)")
    parser.add_argument("--head-needs", help="needs.json of the head (skips the builds)")
    args = parser.parse_args(argv)

    try:
        if args.base_needs or args.head_needs:
            if not (args.base_needs and args.head_needs and args.contract):
                raise CheckError("--base-needs, --head-needs and --contract go together")
            violations = evaluate(
                load_needs(Path(args.base_needs)),
                load_needs(Path(args.head_needs)),
                Path(args.contract).read_text(encoding="utf-8"),
            )
        else:
            repo = Path(git(Path.cwd(), "rev-parse", "--show-toplevel"))
            violations = run_with_builds(repo, args.base, args.contract)
    except CheckError as error:
        print(f"check_contract_needs: {error}", file=sys.stderr)
        return 2

    for line in violations:
        print(line)
    return 1 if violations else 0


if __name__ == "__main__":
    sys.exit(main())
