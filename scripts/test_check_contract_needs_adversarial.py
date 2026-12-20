"""Black-box tests for check_contract_needs.py from REQ_REL_NEEDSCHECK AC-3..AC-10 (Tester).

Run: python -m unittest discover scripts
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import check_contract_needs as check  # noqa: E402

GOALS = (
    "## Goals\n\n| Goal | Owner | Oracle | Checked by | Status |\n|---|---|---|---|---|\n"
    "| **User Validation** | Quality | x | User | {status} |\n\n"
)
RECORDS = (
    "## Records\n\n### Impact\n\n{impact}\n\n### Verification\n\n"
    "| Owner | Command | Outcome | Commit |\n|---|---|---|---|\n{rows}\n"
)


def contract(status="checked @ abc", rows="| User | AC_X | accepted | abc |", impact=""):
    return GOALS.format(status=status) + RECORDS.format(rows=rows, impact=impact)


def violations(contract_text, head=None):
    head = head or {"AC_X": {"type": "ac", "status": "verified", "content": "c"}}
    return check.evaluate({}, head, contract_text)


class UserValidationGoal(unittest.TestCase):
    """AC-6: only a status that opens with `checked` satisfies the User Validation goal."""

    def test_checked_with_a_commit_passes(self):
        self.assertEqual(violations(contract("checked @ 1a2b3c4")), [])

    def test_other_statuses_are_reported(self):
        for status in ("open", "done @ abc", "reopened", "not checked", "checked-later", "checked", "n/a later", "open / n/a", "n/a ())", "n/a (()", "n/a ( ))", "n/a (x))"):
            with self.subTest(status=status):
                self.assertEqual(len(violations(contract(status))), 1, status)

    def test_explicit_na_waives_goal_check(self):
        self.assertEqual(violations(contract("n/a (reason)")), [])


class UserOutcome(unittest.TestCase):
    """AC-6: the User-owned row names the Need with an Outcome that opens with `accepted`."""

    def test_rejected_or_other_outcomes_fail_even_with_a_checked_goal(self):
        for outcome in ("rejected", "not accepted", "pending"):
            with self.subTest(outcome=outcome):
                out = violations(contract(rows=f"| User | AC_X | {outcome} | abc |"))
                self.assertEqual(len(out), 1, outcome)
                self.assertIn("AC-6", out[0])

    def test_accepted_with_a_note_passes(self):
        self.assertEqual(violations(contract(rows="| User | AC_X | accepted by the User | abc |")), [])


class NamedInVerification(unittest.TestCase):
    def test_a_prefix_of_a_named_id_does_not_name_the_need(self):
        rows = "| User | AC_X_LONGER | accepted | abc |"
        self.assertEqual(len(violations(contract(rows=rows))), 1)

    def test_every_story_and_ac_is_reported_without_verification_rows(self):
        head = {
            "AC_X": {"type": "ac", "status": "verified", "content": "c"},
            "US_Y": {"type": "story", "status": "verified", "content": "c"},
        }
        out = check.evaluate({}, head, contract(rows=""))
        self.assertEqual([line.split(":")[0] for line in out], ["AC_X", "US_Y"])

    def test_every_violation_names_the_need_and_the_criterion(self):
        head = {"US_Y": {"type": "story", "status": "draft", "content": "c"}}
        out = check.evaluate({}, head, contract(rows=""))
        self.assertTrue(all(line.startswith("US_Y: REQ_REL_NEEDSCHECK AC-") for line in out))
        self.assertEqual(
            {line.split(": ")[1][:24] for line in out},
            {"REQ_REL_NEEDSCHECK AC-3", "REQ_REL_NEEDSCHECK AC-4"},
        )


if __name__ == "__main__":
    unittest.main()
