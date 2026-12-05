"""Replay normalized full account snapshots produced after a SCIM sync.

The sync adapter assigns increasing integer revisions per (tenant, account).
The in-memory projection takes one delivery at a time. It keeps the snapshots
seen in this replay so a reused revision can be checked even after a newer one.
"""

from __future__ import annotations

from dataclasses import dataclass, replace


@dataclass(frozen=True)
class Snapshot:
    tenant: str
    account: str
    revision: int
    active: bool
    roles: frozenset[str]


class RevisionConflict(ValueError):
    """Two different snapshots claim the same account revision."""


class IdentityProjection:
    def __init__(self) -> None:
        self._accounts: dict[tuple[str, str], Snapshot] = {}
        self._seen: dict[tuple[str, str, int], Snapshot] = {}

    def apply(self, snapshot: Snapshot) -> str:
        account_key = (snapshot.tenant, snapshot.account)
        delivery_key = (*account_key, snapshot.revision)
        previous = self._seen.get(delivery_key)
        if previous is not None:
            if previous != snapshot:
                raise RevisionConflict(
                    f"{snapshot.tenant}/{snapshot.account} revision "
                    f"{snapshot.revision} has conflicting snapshots"
                )
            return "duplicate"

        self._seen[delivery_key] = snapshot
        current = self._accounts.get(account_key)
        if current is not None and snapshot.revision < current.revision:
            return "stale"
        self._accounts[account_key] = snapshot
        return "applied"

    def has_role(self, tenant: str, account: str, role: str) -> bool:
        current = self._accounts.get((tenant, account))
        return current is not None and current.active and role in current.roles


def demo() -> None:
    projection = IdentityProjection()
    initial = Snapshot("orion", "sam", 10, True, frozenset({"reader"}))
    disabled = replace(initial, revision=12, active=False)
    deliveries = [
        initial,
        disabled,
        disabled,
        replace(initial, revision=11),
        replace(initial, tenant="lumen"),
        replace(disabled, active=True),
    ]

    print(f"{'ACCOUNT':<15} {'REV':>3}  {'DELIVERY':<10}  READER ACCESS")
    for snapshot in deliveries:
        try:
            outcome = projection.apply(snapshot)
        except RevisionConflict:
            outcome = "CONFLICT"
        allowed = projection.has_role(snapshot.tenant, snapshot.account, "reader")
        name = f"{snapshot.tenant}/{snapshot.account}"
        print(f"{name:<15} {snapshot.revision:>3}  {outcome:<10}  {'allow' if allowed else 'deny'}")


if __name__ == "__main__":
    demo()
