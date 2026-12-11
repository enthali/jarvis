"""Evaluate per-role Copilot model costs from .syspilot/stats/ and live state.vscdb.

Reads .syspilot/stats/*-stat.md and VS Code's state.vscdb (read-only) to compare
active Copilot models against each Jarvis actor's multi-Contract average token
profile. Never substitutes provider API dollar prices when Copilot metadata is
unavailable.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sqlite3
import subprocess
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

CANONICAL_ROLES = (
    "Research",
    "Architect",
    "Project Manager",
    "Quality",
    "Admin",
    "Technical Writer",
    "Developer",
    "Tester",
)
ROLE_SET = set(CANONICAL_ROLES)
VSCDB_KEY = "chat.cachedLanguageModels.v2"


class ModelCostError(Exception):
    """Raised when required usage records or live Copilot rates are unavailable."""


@dataclass(frozen=True)
class ModelRate:
    model_id: str
    name: str
    category: str
    input_cost: float
    output_cost: float
    cache_cost: float
    cache_write_cost: float
    long_context_note: str
    promo_note: str
    warning: bool


@dataclass(frozen=True)
class RoleProfile:
    role: str
    contracts: int
    rows: int
    avg_calls: float
    avg_observed_aiu: float
    avg_input: float
    avg_cache_read: float
    avg_uncached_input: float
    avg_cache_write: float
    avg_output: float

    @property
    def avg_non_cached_input(self) -> float:
        return self.avg_uncached_input + self.avg_cache_write

    @property
    def cache_hit_share(self) -> float:
        return (self.avg_cache_read / self.avg_input) if self.avg_input > 0 else 0.0


def default_vscdb_path() -> Path:
    if sys.platform == "win32":
        appdata = os.environ.get("APPDATA")
        if appdata:
            return Path(appdata) / "Code" / "User" / "globalStorage" / "state.vscdb"
    elif sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "Code" / "User" / "globalStorage" / "state.vscdb"
    xdg = os.environ.get("XDG_CONFIG_HOME")
    base = Path(xdg) if xdg else (Path.home() / ".config")
    return base / "Code" / "User" / "globalStorage" / "state.vscdb"


def default_stats_dir(cwd: Path | None = None) -> Path:
    base = (cwd or Path.cwd()).resolve()
    local = base / ".syspilot" / "stats"
    if local.is_dir() and any(local.glob("*-stat.md")):
        return local
    proc = subprocess.run(
        ["git", "-C", str(base), "rev-parse", "--git-common-dir"],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if proc.returncode == 0:
        common_git = Path(proc.stdout.strip())
        if not common_git.is_absolute():
            common_git = (base / common_git).resolve()
        else:
            common_git = common_git.resolve()
        shared = common_git.parent / ".syspilot" / "stats"
        if shared.is_dir():
            return shared
    return local


def parse_aliases(raw_aliases: Iterable[str]) -> dict[str, str]:
    aliases: dict[str, str] = {}
    for entry in raw_aliases:
        if "=" not in entry:
            raise ModelCostError(f"Invalid --alias {entry!r}; expected 'RAW_ACTOR=Role'.")
        raw, role = (part.strip() for part in entry.split("=", 1))
        if not raw or role not in ROLE_SET:
            raise ModelCostError(
                f"Invalid --alias {entry!r}; target role must be one of {', '.join(CANONICAL_ROLES)}."
            )
        aliases[raw] = role
    return aliases


def resolve_role(actor_cell: str, aliases: dict[str, str]) -> str | None:
    actor = actor_cell.strip()
    if actor in aliases:
        return aliases[actor]
    base = actor.split("@", 1)[0].strip()
    if base in aliases:
        return aliases[base]
    if base in ROLE_SET:
        return base
    return None


def _parse_int(cell: str) -> int:
    cleaned = cell.replace(" ", "").replace(",", "").strip()
    return int(cleaned) if cleaned and cleaned != "-" else 0


def _parse_float(cell: str) -> float:
    cleaned = cell.replace(" ", "").replace(",", "").strip()
    return float(cleaned) if cleaned and cleaned != "-" else 0.0


def load_role_profiles(
    stats_dir: Path,
    aliases: dict[str, str] | None = None,
) -> tuple[list[RoleProfile], dict[str, int], int]:
    aliases = aliases or {}
    if not stats_dir.is_dir():
        raise ModelCostError(f"Stats directory not found: {stats_dir}")
    stat_files = sorted(stats_dir.glob("*-stat.md"))
    if not stat_files:
        raise ModelCostError(f"No *-stat.md files found in {stats_dir}")

    role_totals: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    role_contracts: dict[str, set[str]] = defaultdict(set)
    unmapped_unnamed: Counter[str] = Counter()

    for stat_file in stat_files:
        text = stat_file.read_text(encoding="utf-8")
        in_usage = False
        header_idx: dict[str, int] = {}
        for line in text.splitlines():
            if line.startswith("## Usage per actor"):
                in_usage = True
                continue
            if in_usage and line.startswith("## "):
                break
            if not in_usage or not line.strip().startswith("|"):
                continue
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if not cells:
                continue
            if cells[0] == "Actor":
                header_idx = {name: i for i, name in enumerate(cells)}
                continue
            if cells[0].startswith("---") or cells[0] == "**Total**" or not header_idx:
                continue

            actor_name = cells[header_idx["Actor"]]
            role = resolve_role(actor_name, aliases)
            if role is None:
                if actor_name.startswith("(unnamed "):
                    unmapped_unnamed[actor_name] += 1
                continue

            inp = _parse_int(cells[header_idx["Input tokens"]])
            cached_raw = cells[header_idx["Cached"]].rstrip("%").strip()
            cached_pct = (float(cached_raw) / 100.0) if cached_raw not in ("", "-") else 0.0
            raw_cw = _parse_int(cells[header_idx["Cache write"]])
            out = _parse_int(cells[header_idx["Output tokens"]])
            calls = _parse_int(cells[header_idx["Calls"]])
            aiu = _parse_float(cells[header_idx["AIU"]])

            cache_read = min(inp, int(round(inp * cached_pct)))
            non_cached = max(0, inp - cache_read)
            cache_write = min(non_cached, raw_cw)
            uncached = max(0, non_cached - cache_write)

            bucket = role_totals[role]
            bucket["rows"] += 1
            bucket["calls"] += calls
            bucket["aiu"] += aiu
            bucket["input"] += inp
            bucket["cache_read"] += cache_read
            bucket["uncached"] += uncached
            bucket["cache_write"] += cache_write
            bucket["output"] += out
            role_contracts[role].add(stat_file.name)

    profiles: list[RoleProfile] = []
    for role in CANONICAL_ROLES:
        n_contracts = len(role_contracts.get(role, ()))
        if n_contracts == 0:
            continue
        b = role_totals[role]
        profiles.append(
            RoleProfile(
                role=role,
                contracts=n_contracts,
                rows=int(b["rows"]),
                avg_calls=b["calls"] / n_contracts,
                avg_observed_aiu=b["aiu"] / n_contracts,
                avg_input=b["input"] / n_contracts,
                avg_cache_read=b["cache_read"] / n_contracts,
                avg_uncached_input=b["uncached"] / n_contracts,
                avg_cache_write=b["cache_write"] / n_contracts,
                avg_output=b["output"] / n_contracts,
            )
        )
    if not profiles:
        raise ModelCostError(f"No canonical Jarvis actor rows matched in {stats_dir}")
    return profiles, dict(unmapped_unnamed), len(stat_files)


def _format_long_context(md: dict) -> str:
    lc_in = md.get("longContextInputCost")
    inp = md.get("inputCost")
    if lc_in is None or not inp:
        return "none"
    mult = lc_in / inp
    mult_str = f"{mult:g}x"
    lc_cr = md.get("longContextCacheCost")
    lc_cw = md.get("longContextCacheWriteCost")
    details = []
    if lc_cr is not None:
        details.append(f"CR {lc_cr:g}")
    if lc_cw is not None:
        details.append(f"CW {lc_cw:g}")
    return f"{mult_str} ({', '.join(details)})" if details else mult_str


def _format_promo(md: dict) -> str:
    promo = md.get("promo")
    if not isinstance(promo, dict):
        return ""
    pct = promo.get("discountPercent")
    ends = (promo.get("endsAt") or "")[:10]
    parts = []
    if pct is not None:
        parts.append(f"{pct:g}% promo")
    if ends:
        parts.append(f"until {ends}")
    return " ".join(parts)


def load_copilot_models(vscdb_path: Path, include_warnings: bool = False) -> list[ModelRate]:
    if not vscdb_path.is_file():
        raise ModelCostError(
            f"VS Code state.vscdb not found at {vscdb_path}; pass --vscdb and never substitute API dollar prices."
        )
    uri = f"file:{vscdb_path.resolve().as_posix()}?mode=ro"
    try:
        con = sqlite3.connect(uri, uri=True)
        row = con.execute("SELECT value FROM ItemTable WHERE key = ?", (VSCDB_KEY,)).fetchone()
        con.close()
    except sqlite3.Error as exc:
        raise ModelCostError(f"Failed reading {vscdb_path} read-only: {exc}") from exc

    if not row or not row[0]:
        raise ModelCostError(f"Key {VSCDB_KEY!r} missing or empty in {vscdb_path}")

    try:
        entries = json.loads(row[0])
    except json.JSONDecodeError as exc:
        raise ModelCostError(f"Malformed JSON in {VSCDB_KEY!r}: {exc}") from exc

    if not isinstance(entries, list):
        raise ModelCostError(f"Unexpected {VSCDB_KEY!r} structure: expected JSON array")

    models_by_id: dict[str, ModelRate] = {}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        md = entry.get("metadata")
        if not isinstance(md, dict) or md.get("vendor") != "copilot":
            continue
        if not md.get("isUserSelectable", False):
            continue
        in_cost = md.get("inputCost")
        out_cost = md.get("outputCost")
        if in_cost is None or out_cost is None:
            continue

        status_icon = md.get("statusIcon")
        has_warning_icon = isinstance(status_icon, dict) and status_icon.get("id") == "warning"
        tooltip = str(md.get("tooltip") or "")
        has_deprecation = bool(re.search(r"deprecat|retir", tooltip, re.IGNORECASE))
        is_warning = has_warning_icon or has_deprecation
        if is_warning and not include_warnings:
            continue

        model_id = str(md.get("id") or entry.get("identifier") or md.get("name"))
        category_raw = md.get("modelPickerCategory") or md.get("category") or ""
        if isinstance(category_raw, dict):
            category = str(category_raw.get("label") or "")
        else:
            category = str(category_raw)

        models_by_id[model_id] = ModelRate(
            model_id=model_id,
            name=str(md.get("name") or model_id),
            category=category or "-",
            input_cost=float(in_cost),
            output_cost=float(out_cost),
            cache_cost=float(md.get("cacheCost") or 0.0),
            cache_write_cost=float(md.get("cacheWriteCost") or 0.0),
            long_context_note=_format_long_context(md),
            promo_note=_format_promo(md),
            warning=is_warning,
        )

    if not models_by_id:
        raise ModelCostError(f"No active priced Copilot models found in {vscdb_path}")

    return sorted(
        models_by_id.values(),
        key=lambda m: (-m.input_cost, -m.output_cost, m.name.lower()),
    )


def estimate_credits(profile: RoleProfile, model: ModelRate, bucket_mode: str = "normalized") -> float:
    """Estimate average per-Contract Copilot Credits for a role on a candidate model."""
    if bucket_mode == "normalized":
        non_cached_rate = model.cache_write_cost if model.cache_write_cost > 0 else model.input_cost
        tokens_cost = (
            profile.avg_non_cached_input * non_cached_rate
            + profile.avg_cache_read * model.cache_cost
            + profile.avg_output * model.output_cost
        )
    elif bucket_mode == "recorded":
        eff_cw = model.cache_write_cost if model.cache_write_cost > 0 else model.input_cost
        tokens_cost = (
            profile.avg_uncached_input * model.input_cost
            + profile.avg_cache_read * model.cache_cost
            + profile.avg_cache_write * eff_cw
            + profile.avg_output * model.output_cost
        )
    else:
        raise ModelCostError(f"Unknown bucket mode: {bucket_mode!r}")
    return tokens_cost / 1_000_000.0


def find_baseline_model(models: list[ModelRate], selector: str) -> ModelRate | None:
    needle = selector.strip().lower()
    for m in models:
        if m.model_id.lower() == needle or m.name.lower() == needle:
            return m
    return None


def render_markdown(
    profiles: list[RoleProfile],
    models: list[ModelRate],
    stat_file_count: int,
    bucket_mode: str,
    baseline_selector: str,
    unmapped_unnamed: dict[str, int],
    missing_roles: list[str] | None = None,
) -> str:
    baseline = find_baseline_model(models, baseline_selector)
    lines = [
        "# Jarvis Actor Model Cost Comparison",
        "",
        f"- **Stat records scanned:** {stat_file_count}",
        f"- **Active Copilot models:** {len(models)}",
        f"- **Bucket mode:** `{bucket_mode}`",
        f"- **Relative baseline:** `{baseline.name}`" if baseline else "- **Relative baseline:** none",
    ]
    if missing_roles:
        lines.append(
            f"- **Missing canonical roles:** {', '.join(f'`{r}`' for r in missing_roles)} -- pass `--alias \"<raw>=<Role>\"` if present as an unnamed session."
        )
    if unmapped_unnamed:
        top_unnamed = ", ".join(
            f"`{name}` ({count} files)" for name, count in sorted(unmapped_unnamed.items(), key=lambda x: -x[1])[:3]
        )
        lines.append(
            f"- **Unmapped unnamed sessions:** {top_unnamed} -- pass `--alias \"<name>=<Role>\"` to include."
        )

    lines += [
        "",
        "## Live Active Copilot Rates (Credits per 1M Tokens)",
        "",
        "| Model | ID | Category | Input | Output | Cache Read | Cache Write | Long Context | Notes |",
        "|---|---|---|---:|---:|---:|---:|---|---|",
    ]
    for m in models:
        notes = ", ".join(n for n in (m.promo_note, "warning" if m.warning else "") if n) or "-"
        lines.append(
            f"| {m.name} | `{m.model_id}` | `{m.category}` | {m.input_cost:g} | {m.output_cost:g}"
            f" | {m.cache_cost:g} | {m.cache_write_cost:g} | {m.long_context_note} | {notes} |"
        )

    lines += ["", "## Per-Role Multi-Contract Cost Comparison"]
    for p in profiles:
        base_cost = estimate_credits(p, baseline, bucket_mode) if baseline else 0.0
        ranked = sorted(
            ((estimate_credits(p, m, bucket_mode), m) for m in models),
            key=lambda pair: (pair[0], pair[1].name.lower()),
        )
        lines += [
            "",
            f"### {p.role} ({p.contracts} Contracts, {p.rows} actor rows)",
            "",
            f"- **Avg per Contract:** `{p.avg_input:,.0f}` input (`{100 * p.cache_hit_share:.1f}%` cache read,"
            f" `{p.avg_uncached_input:,.0f}` uncached, `{p.avg_cache_write:,.0f}` cache write),"
            f" `{p.avg_output:,.0f}` output | `{p.avg_calls:.1f}` calls | `{p.avg_observed_aiu:.1f}` historical AIU",
            "",
            f"| Model | Category | Est. Credits / Contract | Relative (`vs {baseline.name}`) |" if baseline else "| Model | Category | Est. Credits / Contract | Relative |",
            "|---|---|---:|---:|",
        ]
        for cost, m in ranked:
            rel = f"{cost / base_cost:.2f}x" if base_cost > 0 else "-"
            lines.append(f"| {m.name} | `{m.category}` | {cost:.1f} | {rel} |")
    lines.append("")
    return "\n".join(lines)


def render_json(
    profiles: list[RoleProfile],
    models: list[ModelRate],
    stat_file_count: int,
    bucket_mode: str,
    baseline_selector: str,
    unmapped_unnamed: dict[str, int],
    missing_roles: list[str] | None = None,
) -> str:
    baseline = find_baseline_model(models, baseline_selector)
    payload = {
        "stat_files": stat_file_count,
        "bucket_mode": bucket_mode,
        "baseline_model": baseline.name if baseline else None,
        "missing_roles": missing_roles or [],
        "unmapped_unnamed": unmapped_unnamed,
        "models": [
            {
                "id": m.model_id,
                "name": m.name,
                "category": m.category,
                "input_cost": m.input_cost,
                "output_cost": m.output_cost,
                "cache_cost": m.cache_cost,
                "cache_write_cost": m.cache_write_cost,
                "long_context_note": m.long_context_note,
                "promo_note": m.promo_note,
                "warning": m.warning,
            }
            for m in models
        ],
        "roles": [
            {
                "role": p.role,
                "contracts": p.contracts,
                "rows": p.rows,
                "avg_calls": round(p.avg_calls, 2),
                "avg_observed_aiu": round(p.avg_observed_aiu, 2),
                "avg_input": round(p.avg_input, 1),
                "avg_cache_read": round(p.avg_cache_read, 1),
                "avg_uncached_input": round(p.avg_uncached_input, 1),
                "avg_cache_write": round(p.avg_cache_write, 1),
                "avg_output": round(p.avg_output, 1),
                "estimates": [
                    {
                        "model": m.name,
                        "id": m.model_id,
                        "credits_per_contract": round(cost, 2),
                        "relative_to_baseline": round(cost / base_cost, 4) if base_cost > 0 else None,
                    }
                    for cost, m in sorted(
                        ((estimate_credits(p, m, bucket_mode), m) for m in models),
                        key=lambda pair: (pair[0], pair[1].name.lower()),
                    )
                ],
            }
            for p in profiles
            for base_cost in [estimate_credits(p, baseline, bucket_mode) if baseline else 0.0]
        ],
    }
    return json.dumps(payload, indent=2) + "\n"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stats-dir", type=Path, default=None, help="Directory with *-stat.md files")
    parser.add_argument("--vscdb", type=Path, default=None, help="Path to VS Code state.vscdb (opened read-only)")
    parser.add_argument("--role", action="append", default=[], help="Filter output to canonical role(s)")
    parser.add_argument("--alias", action="append", default=[], help="Map RAW_ACTOR=Role (repeatable)")
    parser.add_argument("--include-warnings", action="store_true", help="Include deprecation-warned Copilot models")
    parser.add_argument(
        "--bucket-mode",
        choices=("normalized", "recorded"),
        default="normalized",
        help="Cross-vendor non-cached prompt bucket mode (default: normalized)",
    )
    parser.add_argument(
        "--baseline",
        default="Claude Sonnet 5.5",
        help="Model name or ID for relative cost column (default: Claude Sonnet 5.5)",
    )
    parser.add_argument("--format", choices=("markdown", "json"), default="markdown", help="Output format")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        aliases = parse_aliases(args.alias)
        stats_dir = args.stats_dir or default_stats_dir()
        vscdb_path = args.vscdb or default_vscdb_path()
        profiles, unmapped_unnamed, stat_count = load_role_profiles(stats_dir, aliases=aliases)
        if args.role:
            unknown = [r for r in args.role if r not in ROLE_SET]
            if unknown:
                raise ModelCostError(
                    f"Unknown --role {', '.join(unknown)}; choose from {', '.join(CANONICAL_ROLES)}."
                )
            wanted = set(args.role)
            profiles = [p for p in profiles if p.role in wanted]
            if not profiles:
                raise ModelCostError(f"Requested role(s) {', '.join(args.role)} have no matching rows in {stats_dir}")
            missing_roles: list[str] = []
        else:
            present = {p.role for p in profiles}
            missing_roles = [r for r in CANONICAL_ROLES if r not in present]
        models = load_copilot_models(vscdb_path, include_warnings=args.include_warnings)
        if args.format == "json":
            sys.stdout.write(
                render_json(
                    profiles, models, stat_count, args.bucket_mode, args.baseline, unmapped_unnamed, missing_roles
                )
            )
        else:
            sys.stdout.write(
                render_markdown(
                    profiles, models, stat_count, args.bucket_mode, args.baseline, unmapped_unnamed, missing_roles
                )
            )
        return 0
    except ModelCostError as exc:
        sys.stderr.write(f"error: {exc}\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
