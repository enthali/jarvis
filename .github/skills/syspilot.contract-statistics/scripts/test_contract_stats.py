"""Unit tests for worktree-aware contract_stats.py."""
import importlib.util
import os
import sqlite3
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "contract_stats.py"
spec = importlib.util.spec_from_file_location("contract_stats", SCRIPT)
cs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cs)

GATE_PENDING = "| Contract release | yes | User | User authorization | pending |\n"
GATE_APPROVED = "| Contract release | yes | User | User authorization | approved (2026-12-05) |\n"
GIT_ENV = {
    "GIT_AUTHOR_NAME": "test",
    "GIT_COMMITTER_NAME": "test",
    "GIT_AUTHOR_EMAIL": "test@example.com",
    "GIT_COMMITTER_EMAIL": "test@example.com",
}


def run_git(repo, *args, when=None):
    env = {**os.environ, **GIT_ENV}
    if when:
        env["GIT_AUTHOR_DATE"] = when
        env["GIT_COMMITTER_DATE"] = when
    subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, env=env)


def commit_file(repo, rel_path, content, when, message="update"):
    target = repo / rel_path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8", newline="\n")
    run_git(repo, "add", "-A")
    run_git(repo, "commit", "-m", message, when=when)


def init_store(store_path):
    con = sqlite3.connect(store_path)
    con.executescript(
        """
        CREATE TABLE sessions(id TEXT, cwd TEXT, summary TEXT);
        CREATE TABLE turns(session_id TEXT, timestamp TEXT);
        CREATE TABLE session_files(session_id TEXT, first_seen_at TEXT);
        CREATE TABLE assistant_usage_events(
            session_id TEXT, created_at TEXT, duration_ms INT, total_nano_aiu INT,
            request_multiplier REAL, input_tokens INT, cache_read_tokens INT,
            cache_write_tokens INT, output_tokens INT, reasoning_tokens INT,
            initiator TEXT, parent_tool_call_id TEXT, model TEXT, reasoning_effort TEXT
        );
        """
    )
    con.commit()
    con.close()


def add_session_event(store_path, sid, cwd, actor_name, when="2026-12-05T07:00:00Z", nano_aiu=2_000_000_000):
    con = sqlite3.connect(store_path)
    con.execute("INSERT INTO sessions VALUES(?, ?, ?)", (sid, str(cwd), f'You act as Actor "{actor_name}"'))
    con.execute(
        "INSERT INTO assistant_usage_events VALUES(?, ?, 1500, ?, 1, 200, 100, 20, 40, 10, 'user', NULL, 'gpt-test', 'high')",
        (sid, when, nano_aiu),
    )
    con.execute("INSERT INTO turns VALUES(?, ?)", (sid, when))
    con.execute("INSERT INTO session_files VALUES(?, ?)", (sid, when))
    con.commit()
    con.close()


class ContractStatsWorktreeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.repo = self.base / "jarvis"
        self.repo.mkdir()
        run_git(self.repo, "init", "-q")
        self.store = self.base / "session-store.db"
        init_store(self.store)

    def make_args(self, contract="pilot", **overrides):
        defaults = dict(
            contract=contract,
            repo=str(self.repo),
            start=None,
            end="2026-12-06T00:00:00Z",
            contract_file=None,
            store=str(self.store),
        )
        defaults.update(overrides)
        return type("Args", (), defaults)

    def stat_file(self, contract="pilot"):
        return self.repo / ".syspilot" / "stats" / f"{contract}-stat.md"

    def test_counts_root_crew1_crew2_lab_and_removed_worktrees_excluding_siblings(self):
        commit_file(self.repo, "docs/changes/pilot.md", GATE_APPROVED, "2026-12-05T06:00:00Z")

        crew1 = self.base / "jarvis.worktrees" / "Crew1"
        lab = self.base / "jarvis.worktrees" / "Lab"
        external_wt = self.base / "custom-wt"
        run_git(self.repo, "worktree", "add", "--detach", str(crew1))
        run_git(self.repo, "worktree", "add", "--detach", str(lab))
        run_git(self.repo, "worktree", "add", "--detach", str(external_wt))

        # Removed/decommissioned worktree directory under <repo>.worktrees/ (not in git worktree list)
        crew2_removed = self.base / "jarvis.worktrees" / "Crew2"

        add_session_event(self.store, "s_pm", self.repo, "Project Manager", "2026-12-05T06:10:00Z")
        add_session_event(self.store, "s_c1", str(crew1).lower().replace("\\", "/"), "Architect@Crew1", "2026-12-05T06:20:00Z")
        add_session_event(self.store, "s_c2", crew2_removed, "Developer@Crew2", "2026-12-05T06:30:00Z")
        add_session_event(self.store, "s_lab", lab, "Research@Lab", "2026-12-05T06:40:00Z")
        add_session_event(self.store, "s_ext", external_wt, "Tester@External", "2026-12-05T06:50:00Z")

        # Sibling / prefix traps that must NOT count
        for idx, trap in enumerate(
            (
                self.base / "jarvis-other",
                self.base / "jarvis.worktrees-other" / "Crew1",
                self.base / "jarvis.worktrees",
                self.base / "other-repo",
            )
        ):
            add_session_event(self.store, f"trap_{idx}", trap, f"Sibling{idx}", "2026-12-05T06:55:00Z")

        cs.run(self.make_args())
        text = self.stat_file().read_text(encoding="utf-8")

        for expected in ("Project Manager", "Architect@Crew1", "Developer@Crew2", "Research@Lab", "Tester@External"):
            with self.subTest(actor=expected):
                self.assertRegex(text, rf"(?m)^\| {expected} \|")
        self.assertIn("| **Total** | 5 |", text)
        self.assertNotIn("Sibling", text)

    def test_phase_split_recognizes_worktree_quality_holder(self):
        commit_file(
            self.repo,
            "docs/changes/pilot.md",
            GATE_APPROVED + "**Current responsibility:** Architect@Crew1<br>\n",
            "2026-12-05T06:00:00Z",
        )
        commit_file(
            self.repo,
            "docs/changes/pilot.md",
            GATE_APPROVED + "**Current responsibility:** Quality@Crew1<br>\n",
            "2026-12-05T07:00:00Z",
        )
        crew1 = self.base / "jarvis.worktrees" / "Crew1"
        add_session_event(self.store, "s_dev", crew1, "Developer@Crew1", "2026-12-05T06:30:00Z")
        add_session_event(self.store, "s_qa", crew1, "Quality@Crew1", "2026-12-05T07:30:00Z")

        cs.run(self.make_args())
        text = self.stat_file().read_text(encoding="utf-8")
        self.assertIn("| Before first handover to Quality | 1 |", text)
        self.assertIn("| From first handover to Quality | 1 |", text)

    def test_rejects_invalid_contract_names_and_pending_gate(self):
        commit_file(self.repo, "docs/changes/pilot.md", GATE_PENDING, "2026-12-05T06:00:00Z")
        add_session_event(self.store, "s1", self.repo, "Admin", "2026-12-05T06:30:00Z")

        for bad in ("../escape", "a/b", "a\\b", "..", ""):
            with self.assertRaises(cs.StatsError):
                cs.run(self.make_args(contract=bad, start="2026-12-05T06:00:00Z"))

        with self.assertRaises(cs.StatsError):
            cs.run(self.make_args())
        self.assertFalse(self.stat_file().exists())


if __name__ == "__main__":
    unittest.main()
