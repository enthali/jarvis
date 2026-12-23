"""Unit tests for check_contract_needs.py (SPEC_REL_NEEDSCHECK AC-4).

Run: python -m unittest discover scripts
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import check_contract_needs as check  # noqa: E402


def need(type_, status, content="text"):
    return {"type": type_, "status": status, "content": content}


def contract(validation="checked @ abc1234", named=(), executed=(), impact=""):
    user = "\n".join(f"| User | seen {n} | accepted | abc1234 |" for n in named)
    runs = "\n".join(f"| Quality | run {n} | pass | abc1234 |" for n in executed)
    return (
        "## Goals\n\n| Goal | Owner | Oracle | Checked by | Status |\n|---|---|---|---|---|\n"
        "| **Implementation** | Developer | code | Quality | open |\n"
        f"| **User Validation** | Quality | accepted | User | {validation} |\n\n"
        "## Records\n\n### Impact\n\n"
        f"{impact}\n\n"
        "### Verification\n\n| Owner | Command | Outcome | Commit |\n|---|---|---|---|\n"
        f"{runs}\n{user}\n\n"
        "### Findings & Final Approval\n\n| Round | Note |\n|---|---|\n| 1 | US_IGNORED |\n"
    )


def run_cli(base, head, contract_text):
    with tempfile.TemporaryDirectory() as tmp:
        paths = {}
        for name, needs in (("base", base), ("head", head)):
            paths[name] = Path(tmp) / f"{name}.json"
            paths[name].write_text(
                json.dumps({"current_version": "", "versions": {"": {"needs": needs}}}),
                encoding="utf-8",
            )
        contract_path = Path(tmp) / "contract.md"
        contract_path.write_text(contract_text, encoding="utf-8")
        return check.main([
            "--base-needs", str(paths["base"]),
            "--head-needs", str(paths["head"]),
            "--contract", str(contract_path),
        ])


class ChangedNeeds(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-2"""

    def test_new_status_or_content_change_counts(self):
        base = {"A": need("req", "implemented"), "B": need("req", "implemented"),
                "C": need("req", "implemented")}
        head = {"A": need("req", "draft"), "B": need("req", "implemented", "other"),
                "C": need("req", "implemented"), "D": need("req", "draft")}
        self.assertEqual(sorted(check.changed_needs(base, head)), ["A", "B", "D"])

    def test_removed_need_and_links_only_change_do_not_count(self):
        base = {"A": {**need("req", "draft"), "links": ["X"]}, "GONE": need("req", "draft")}
        head = {"A": {**need("req", "draft"), "links": ["Y"]}}
        self.assertEqual(check.changed_needs(base, head), {})


class StatusRules(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-3"""

    def test_req_spec_story_need_implemented_or_verified(self):
        head = {"R": need("req", "approved"), "S": need("spec", "draft"),
                "R2": need("req", "implemented"), "S2": need("spec", "verified")}
        lines = check.evaluate({}, head, contract())
        self.assertEqual([l.split(":")[0] for l in lines], ["R", "S"])
        self.assertTrue(all("AC-3" in l for l in lines))

    def test_ac_needs_approved_or_verified(self):
        head = {"AC_X": need("ac", "implemented"), "AC_Y": need("ac", "verified"),
                "AC_Z": need("ac", "approved")}
        lines = check.evaluate({}, head, contract(executed=["AC_Y"]))
        self.assertEqual([l.split(":")[0] for l in lines], ["AC_X"])
        self.assertIn("AC-3", lines[0])

    def test_deprecated_is_no_longer_a_status(self):
        head = {"R": need("req", "deprecated"), "AC_D": need("ac", "deprecated")}
        lines = check.evaluate({}, head, contract())
        self.assertEqual([l.split(":")[0] for l in lines], ["AC_D", "R"])
        self.assertTrue(all("AC-3" in l and "deprecated" in l for l in lines))

    def test_other_types_are_not_checked(self):
        head = {"MOD_X": need("mod", "draft"), "ROOT_X": need("root", "draft")}
        self.assertEqual(check.evaluate({}, head, contract()), [])


class StoryNamedRule(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-4"""

    def test_story_must_be_named_in_a_user_owned_row(self):
        head = {"US_A": need("story", "implemented"), "US_B": need("story", "verified")}
        lines = check.evaluate({}, head, contract(named=["US_A"], executed=["US_B"]))
        self.assertEqual([l.split(":")[0] for l in lines], ["US_B"])
        self.assertIn("AC-4", lines[0])


class AcStatusRule(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-5"""

    def test_unnamed_ac_is_approved_and_named_ac_is_verified(self):
        head = {"AC_A": need("ac", "approved"), "AC_B": need("ac", "verified"),
                "AC_C": need("ac", "approved"), "AC_D": need("ac", "verified")}
        lines = check.evaluate({}, head, contract(named=["AC_C"], executed=["AC_D"]))
        self.assertEqual([l.split(":")[0] for l in lines], ["AC_B", "AC_C"])
        self.assertTrue(all("AC-5" in l for l in lines))

    def test_a_non_user_row_names_an_ac_without_user_validation(self):
        head = {"AC_T": need("ac", "verified")}
        self.assertEqual(check.evaluate({}, head, contract(validation="open", executed=["AC_T"])), [])

    def test_ids_outside_the_verification_record_do_not_count(self):
        head = {"US_IGNORED": need("story", "implemented")}
        lines = check.evaluate({}, head, contract())
        self.assertEqual(len(lines), 1)
        self.assertIn("AC-4", lines[0])


class UserValidationStatusRule(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-6"""

    head = {"US_A": need("story", "verified"), "AC_A": need("ac", "verified")}

    def test_named_and_checked_passes(self):
        self.assertEqual(check.evaluate({}, self.head, contract(named=["US_A", "AC_A"])), [])

    def test_open_or_missing_goal_is_not_checked(self):
        for status in ("open", "done @ abc1234", ""):
            lines = check.evaluate({}, self.head, contract(validation=status, named=["US_A", "AC_A"]))
            self.assertEqual([l.split(":")[0] for l in lines], ["AC_A", "US_A"], status)
            self.assertTrue(all("AC-6" in l for l in lines))
        no_goal = contract(named=["US_A", "AC_A"]).replace("| **User Validation** |", "| **Other** |")
        self.assertEqual(len(check.evaluate({}, self.head, no_goal)), 2)

    def test_checked_must_be_exactly_checked_at_a_sha(self):
        for status in ("checked-later", "checked", "checked @ later"):
            lines = check.evaluate({}, self.head, contract(validation=status, named=["US_A", "AC_A"]))
            self.assertEqual(len(lines), 2, status)

    def test_rejected_user_row_fails(self):
        text = contract(named=["US_A", "AC_A"]).replace("| accepted |", "| rejected |")
        self.assertEqual(len(check.evaluate({}, self.head, text)), 2)

    def test_unchecked_status_matters_only_when_a_changed_need_is_named(self):
        head = {"AC_A": need("ac", "verified")}
        self.assertEqual(check.evaluate({}, head, contract(validation="open", executed=["AC_A"])), [])
        self.assertEqual(
            check.evaluate({}, {"AC_B": need("ac", "approved")},
                           contract(validation="open", named=["AC_NOT_CHANGED"])), [])


class ImpactIdRule(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-9"""

    base = {"REQ_OLD": need("req", "implemented")}
    head = {"REQ_NEW": need("req", "implemented")}

    def test_unknown_id_is_reported_known_ids_and_families_are_not(self):
        impact = "REQ_OLD (removed), REQ_NEW, `REQ_TYPO`, REQ_FAM_*, SPEC_NEVER, check_contract_needs.py"
        lines = check.evaluate(self.base, self.head, contract(impact=impact))
        self.assertEqual([l.split(":")[0] for l in lines], ["REQ_TYPO", "SPEC_NEVER"])
        self.assertTrue(all("AC-9" in l and "not a Need" in l for l in lines))

    def test_prefix_comes_from_the_ontology_not_from_the_data(self):
        lines = check.evaluate(self.base, self.head, contract(impact="TEST_NOT_REAL"))
        self.assertEqual(len(lines), 1)
        self.assertIn("not a Need", lines[0])

    def test_token_with_an_unknown_prefix_is_a_violation(self):
        lines = check.evaluate(self.base, self.head, contract(impact="FOO_BAR and REQ_NEW"))
        self.assertEqual([l.split(":")[0] for l in lines], ["FOO_BAR"])
        self.assertIn("no type of the ontology", lines[0])

    def test_only_the_impact_record_is_read(self):
        text = contract(impact="REQ_NEW").replace("| 1 | US_IGNORED |", "| 1 | REQ_ELSEWHERE |")
        self.assertEqual(check.evaluate(self.base, self.head, text), [])


class NoGoalsTable(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-10"""

    def test_evaluate_refuses_an_earlier_format_contract(self):
        with self.assertRaises(check.CheckError):
            check.evaluate({}, {}, "## User Validation\n\n**Status:** accepted\n")


class ExitCode(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-7, AC-10"""

    def test_zero_when_rules_hold_and_nonzero_naming_ids_otherwise(self):
        head = {"US_A": need("story", "verified")}
        self.assertEqual(run_cli({}, head, contract(named=["US_A"])), 0)
        self.assertEqual(run_cli({}, head, contract(named=[])), 1)

    def test_two_without_a_goals_table(self):
        self.assertEqual(run_cli({}, {}, "## User Validation\n"), 2)


class UserValidationWaiver(unittest.TestCase):
    """REQ_REL_NEEDSCHECK AC-11 / SPEC_REL_NEEDSCHECK AC-5"""

    def test_explicit_na_waives_ac4_and_ac6_even_with_rejected_user_row(self):
        head = {"US_A": need("story", "implemented")}
        for status in ("n/a", "N/A", "n/a (not requested; validated before Release)"):
            with self.subTest(status=status):
                self.assertEqual(check.evaluate({}, head, contract(validation=status)), [])
                rejected = contract(validation=status, named=["US_A"]).replace("| accepted |", "| rejected |")
                self.assertEqual(check.evaluate({}, head, rejected), [])
        self.assertEqual(run_cli({}, head, contract(validation="n/a (not requested)")), 0)

    def test_non_waiver_statuses_keep_ac4_in_force(self):
        head = {"US_A": need("story", "implemented")}
        for status in ("open", "rejected", "checked-later", "", "n/a-ish", "n/a later", "open / n/a", "n/a ()"):
            with self.subTest(status=status):
                lines = check.evaluate({}, head, contract(validation=status))
                self.assertTrue(any("AC-4" in l for l in lines), f"{status!r}: {lines}")
        missing = "## Goals\n\n| Goal | Owner | Status |\n|---|---|---|\n| **Implementation** | Developer | done @ abc |\n\n### Verification\n"
        self.assertTrue(any("AC-4" in l for l in check.evaluate({}, head, missing)))
        self.assertEqual(run_cli({}, head, contract(validation="n/a later")), 1)

    def test_waiver_does_not_suppress_ac3_ac5_or_ac9(self):
        head = {
            "US_A": need("story", "approved"),
            "AC_B": need("ac", "verified"),
        }
        lines = check.evaluate({}, head, contract(validation="n/a (local trial)", impact="REQ_MISSING"))
        rules = {l.split(": ")[1] for l in lines}
        self.assertTrue(any("AC-3" in r for r in rules))
        self.assertTrue(any("AC-5" in r for r in rules))
        self.assertTrue(any("AC-9" in r for r in rules))
        self.assertFalse(any("AC-4" in r or "AC-6" in r for r in rules))


if __name__ == "__main__":
    unittest.main()
