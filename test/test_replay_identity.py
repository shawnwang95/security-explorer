import unittest
from dataclasses import replace

from exercises.replay_identity import IdentityProjection, RevisionConflict, Snapshot


class IdentityReplayTests(unittest.TestCase):
    def setUp(self):
        self.projection = IdentityProjection()
        self.reader = Snapshot("orion", "sam", 10, True, frozenset({"reader"}))

    def test_redelivery_is_idempotent(self):
        self.assertEqual(self.projection.apply(self.reader), "applied")
        self.assertEqual(self.projection.apply(replace(self.reader)), "duplicate")
        self.assertTrue(self.projection.has_role("orion", "sam", "reader"))

    def test_delayed_active_snapshot_cannot_undo_deactivation(self):
        self.projection.apply(replace(self.reader, revision=12, active=False))
        self.assertEqual(self.projection.apply(self.reader), "stale")
        self.assertFalse(self.projection.has_role("orion", "sam", "reader"))

    def test_full_snapshot_replaces_roles(self):
        self.projection.apply(self.reader)
        self.projection.apply(replace(self.reader, revision=11, roles=frozenset({"auditor"})))
        self.assertFalse(self.projection.has_role("orion", "sam", "reader"))
        self.assertTrue(self.projection.has_role("orion", "sam", "auditor"))

    def test_revisions_and_roles_belong_to_one_account_in_one_tenant(self):
        self.projection.apply(self.reader)
        self.assertFalse(self.projection.has_role("lumen", "sam", "reader"))
        self.projection.apply(replace(self.reader, tenant="lumen", active=False))
        self.projection.apply(replace(self.reader, account="pat", revision=1))
        self.assertFalse(self.projection.has_role("lumen", "sam", "reader"))
        self.assertTrue(self.projection.has_role("orion", "sam", "reader"))
        self.assertTrue(self.projection.has_role("orion", "pat", "reader"))

    def test_conflicting_snapshot_preserves_current_state(self):
        self.projection.apply(replace(self.reader, active=False))
        with self.assertRaises(RevisionConflict):
            self.projection.apply(self.reader)
        self.assertFalse(self.projection.has_role("orion", "sam", "reader"))

    def test_conflicting_redelivery_of_historical_revision_is_observable(self):
        self.projection.apply(replace(self.reader, revision=20, active=False))
        self.assertEqual(self.projection.apply(self.reader), "stale")
        with self.assertRaises(RevisionConflict):
            self.projection.apply(replace(self.reader, roles=frozenset({"auditor"})))
        self.assertFalse(self.projection.has_role("orion", "sam", "auditor"))


if __name__ == "__main__":
    unittest.main()
