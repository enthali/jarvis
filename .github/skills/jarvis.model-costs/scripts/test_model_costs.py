"""Unit tests for jarvis.model-costs (model_costs.py)."""
from __future__ import annotations

import importlib.util
import io
import json
import sqlite3
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "model_costs.py"
spec = importlib.util.spec_from_file_location("model_costs", SCRIPT)
assert spec is not None and spec.loader is not None
mc = importlib.util.module_from_spec(spec)
sys.modules["model_costs"] = mc
spec.loader.exec_module(mc)


def write_vscdb(path: Path, entries: list[dict]) -> None:
    con = sqlite3.connect(path)
    con.execute("CREATE TABLE ItemTable (key TEXT PRIMARY KEY, value TEXT)")
    con.execute("INSERT INTO ItemTable VALUES (?, ?)", (mc.VSCDB_KEY, json.dumps(entries)))
    con.commit()
    con.close()


def sample_vscdb_entries() -> list[dict]:
    return [
        {
            "identifier": "copilot/gemini-4-neon",
            "metadata": {
                "vendor": "copilot",
                "id": "gemini-4-neon",
                "name": "Gemini 4 Neon",
                "category": "versatile",
                "isUserSelectable": True,
                "statusIcon": None,
                "tooltip": "Google Gemini model.",
                "inputCost": 300,
                "outputCost": 1500,
                "cacheCost": 15,
                "cacheWriteCost": 0,
            },
        },
        {
            "identifier": "copilot/claude-sonnet-5.5",
            "metadata": {
                "vendor": "copilot",
                "id": "claude-sonnet-5.5",
                "name": "Claude Sonnet 5.5",
                "category": "versatile",
                "isUserSelectable": True,
                "statusIcon": None,
                "tooltip": "Balanced Claude model.",
                "inputCost": 200,
                "outputCost": 1000,
                "cacheCost": 10,
                "cacheWriteCost": 250,
            },
        },
        {
            "identifier": "copilot/gemini-4-hydrogen",
            "metadata": {
                "vendor": "copilot",
                "id": "gemini-4-hydrogen",
                "name": "Gemini 4 Hydrogen",
                "category": "versatile",
                "isUserSelectable": True,
                "statusIcon": None,
                "tooltip": "Google Gemini model.",
                "inputCost": 150,
                "outputCost": 750,
                "cacheCost": 7.5,
                "cacheWriteCost": 0,
            },
        },
        {
            "identifier": "copilot/gpt-6.1-terra",
            "metadata": {
                "vendor": "copilot",
                "id": "gpt-6.1-terra",
                "name": "GPT-6.1 Terra",
                "category": "versatile",
                "isUserSelectable": True,
                "statusIcon": None,
                "tooltip": "OpenAI GPT model.",
                "inputCost": 100,
                "outputCost": 500,
                "cacheCost": 5,
                "cacheWriteCost": 125,
                "longContextInputCost": 200,
                "longContextCacheCost": 10,
                "longContextCacheWriteCost": 250,
            },
        },
        {
            "identifier": "copilot/gemini-4-argon",
            "metadata": {
                "vendor": "copilot",
                "id": "gemini-4-argon",
                "name": "Gemini 4 Argon",
                "category": "powerful",
                "isUserSelectable": True,
                "statusIcon": {"id": "warning"},
                "tooltip": "Gemini 4 Argon has a planned deprecation date.",
                "inputCost": 400,
                "outputCost": 2000,
                "cacheCost": 20,
                "cacheWriteCost": 0,
            },
        },
        {
            "identifier": "copilot/auto",
            "metadata": {
                "vendor": "copilot",
                "id": "auto",
                "name": "Auto",
                "isUserSelectable": True,
            },
        },
        {
            "identifier": "openrouter/claude-sonnet-5.5",
            "metadata": {
                "vendor": "openrouter",
                "id": "claude-sonnet-5.5",
                "name": "Claude Sonnet 5.5",
                "isUserSelectable": True,
                "inputCost": 3,
                "outputCost": 15,
            },
        },
    ]


STAT_SAMPLE_1 = """# Contract statistics: alpha

## Usage per actor

| Actor | Calls | Model time | Active time | AIU | Premium requests | Input tokens | Cached | Cache write | Output tokens | Reasoning tokens | Model (effort) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Architect@Crew1 | 20 | 2m 00s | 3m 00s | 120.0 | 20 | 2 000 000 | 90% | 0 | 20 000 | 5 000 | gemini-4-neon (medium) |
| Architect@Crew2 | 10 | 1m 00s | 1m 30s | 60.0 | 10 | 2 000 000 | 90% | 0 | 20 000 | 2 000 | gemini-4-neon (medium) |
| Quality@Crew1 | 15 | 1m 20s | 2m 00s | 85.0 | 15 | 1 000 000 | 90% | 95 000 | 10 000 | 1 000 | gpt-6.2-sol (high) |
| (unnamed 535818df) | 8 | 30s | 1m 00s | 40.0 | 8 | 1 000 000 | 80% | 190 000 | 5 000 | 0 | claude-sonnet-5.5 (medium) |
| **Total** | 53 | 4m 50s | 7m 30s | 305.0 | 53 | 6 000 000 | 88% | 285 000 | 55 000 | 8 000 | |

## Activity per actor
"""

STAT_SAMPLE_2 = """# Contract statistics: beta

## Usage per actor

| Actor | Calls | Model time | Active time | AIU | Premium requests | Input tokens | Cached | Cache write | Output tokens | Reasoning tokens | Model (effort) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Architect | 12 | 1m 10s | 2m 00s | 70.0 | 12 | 2 000 000 | 90% | 180 000 | 20 000 | 4 000 | claude-sonnet-5.5 (medium) |
| **Total** | 12 | 1m 10s | 2m 00s | 70.0 | 12 | 2 000 000 | 90% | 180 000 | 20 000 | 4 000 | |
"""


class ModelCostsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.stats_dir = self.base / "stats"
        self.stats_dir.mkdir()
        (self.stats_dir / "alpha-stat.md").write_text(STAT_SAMPLE_1, encoding="utf-8")
        (self.stats_dir / "beta-stat.md").write_text(STAT_SAMPLE_2, encoding="utf-8")
        self.vscdb = self.base / "state.vscdb"
        write_vscdb(self.vscdb, sample_vscdb_entries())

    def test_filters_copilot_selectable_non_warning_models(self) -> None:
        models = mc.load_copilot_models(self.vscdb)
        self.assertEqual(
            [m.model_id for m in models],
            ["gemini-4-neon", "claude-sonnet-5.5", "gemini-4-hydrogen", "gpt-6.1-terra"],
        )
        with_warn = mc.load_copilot_models(self.vscdb, include_warnings=True)
        self.assertIn("gemini-4-argon", [m.model_id for m in with_warn])

    def test_aggregates_crew_and_root_rows_per_contract_and_supports_alias(self) -> None:
        profiles, unmapped, count = mc.load_role_profiles(self.stats_dir)
        self.assertEqual(count, 2)
        self.assertEqual(unmapped, {"(unnamed 535818df)": 1})
        by_role = {p.role: p for p in profiles}
        arch = by_role["Architect"]
        self.assertEqual(arch.contracts, 2)
        self.assertEqual(arch.rows, 3)
        self.assertAlmostEqual(arch.avg_input, 3_000_000.0)
        self.assertAlmostEqual(arch.avg_cache_read, 2_700_000.0)
        self.assertAlmostEqual(arch.avg_non_cached_input, 300_000.0)
        self.assertAlmostEqual(arch.avg_output, 30_000.0)

        aliased, unmapped_after, _ = mc.load_role_profiles(
            self.stats_dir, aliases={"(unnamed 535818df)": "Project Manager"}
        )
        self.assertEqual(unmapped_after, {})
        self.assertIn("Project Manager", {p.role for p in aliased})

    def test_zero_cache_write_vendor_never_treats_prompt_tokens_as_free(self) -> None:
        profiles, _, _ = mc.load_role_profiles(self.stats_dir)
        qual = {p.role: p for p in profiles}["Quality"]
        models = {m.model_id: m for m in mc.load_copilot_models(self.vscdb)}
        neon = models["gemini-4-neon"]
        sonnet = models["claude-sonnet-5.5"]

        self.assertAlmostEqual(mc.estimate_credits(qual, neon, "normalized"), 58.5)
        self.assertAlmostEqual(mc.estimate_credits(qual, neon, "recorded"), 58.5)
        self.assertAlmostEqual(mc.estimate_credits(qual, sonnet, "normalized"), 44.0)
        self.assertAlmostEqual(mc.estimate_credits(qual, sonnet, "recorded"), 43.75)

    def test_positive_cache_write_recorded_vs_normalized_sensitivity(self) -> None:
        # 1,000,000 input, 0% cached, 960,000 cache_write, 40,000 uncached, 0 output.
        profile = mc.RoleProfile(
            role="Developer",
            contracts=1,
            rows=1,
            avg_calls=10.0,
            avg_observed_aiu=100.0,
            avg_input=1_000_000.0,
            avg_cache_read=0.0,
            avg_uncached_input=40_000.0,
            avg_cache_write=960_000.0,
            avg_output=0.0,
        )
        # Model A has lower inputCost (10) than Model B (100.9) and positive cacheWriteCost (100.9 vs 100.9 -> tie in normalized,
        # or 100.9 vs 98.9 -> reversed between recorded and normalized).
        model_a = mc.ModelRate(
            model_id="model-a",
            name="Model A",
            category="versatile",
            input_cost=10.0,
            output_cost=0.0,
            cache_cost=0.0,
            cache_write_cost=100.9,
            long_context_note="none",
            promo_note="",
            warning=False,
        )
        model_b = mc.ModelRate(
            model_id="model-b",
            name="Model B",
            category="versatile",
            input_cost=98.9,
            output_cost=0.0,
            cache_cost=0.0,
            cache_write_cost=98.9,
            long_context_note="none",
            promo_note="",
            warning=False,
        )
        # In recorded mode, uncached (40k) uses inputCost (10) and cache_write (960k) uses cacheWriteCost (100.9):
        # 40_000*10 + 960_000*100.9 = 400_000 + 96_864_000 = 97.264 credits (< Model B's 98.9).
        rec_a = mc.estimate_credits(profile, model_a, "recorded")
        rec_b = mc.estimate_credits(profile, model_b, "recorded")
        self.assertAlmostEqual(rec_a, 97.264)
        self.assertAlmostEqual(rec_b, 98.9)
        self.assertLess(rec_a, rec_b)

        # In normalized mode, all 1M non-cached tokens use cacheWriteCost: Model A = 100.9 > Model B = 98.9.
        norm_a = mc.estimate_credits(profile, model_a, "normalized")
        norm_b = mc.estimate_credits(profile, model_b, "normalized")
        self.assertAlmostEqual(norm_a, 100.9)
        self.assertAlmostEqual(norm_b, 98.9)
        self.assertGreater(norm_a, norm_b)

    def test_cli_reports_missing_canonical_roles_and_error_exit_codes(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            rc = mc.main(
                [
                    "--stats-dir",
                    str(self.stats_dir),
                    "--vscdb",
                    str(self.vscdb),
                    "--format",
                    "json",
                ]
            )
        self.assertEqual(rc, 0)
        data = json.loads(out.getvalue())
        self.assertIn("Project Manager", data["missing_roles"])
        self.assertNotIn("Architect", data["missing_roles"])

        out_aliased = io.StringIO()
        with redirect_stdout(out_aliased):
            rc_aliased = mc.main(
                [
                    "--stats-dir",
                    str(self.stats_dir),
                    "--vscdb",
                    str(self.vscdb),
                    "--alias",
                    "(unnamed 535818df)=Project Manager",
                    "--format",
                    "json",
                ]
            )
        self.assertEqual(rc_aliased, 0)
        data_aliased = json.loads(out_aliased.getvalue())
        self.assertNotIn("Project Manager", data_aliased["missing_roles"])

        err = io.StringIO()
        with redirect_stderr(err):
            bad_rc = mc.main(["--stats-dir", str(self.stats_dir), "--vscdb", str(self.base / "missing.vscdb")])
        self.assertEqual(bad_rc, 1)
        self.assertIn("never substitute API dollar prices", err.getvalue())


if __name__ == "__main__":
    unittest.main()
