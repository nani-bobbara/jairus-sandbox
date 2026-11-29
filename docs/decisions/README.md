# Architecture decisions

One file per decision: the context, what was decided, its consequences, and the evidence (a spike,
or the review that accepted it). A decision is never edited after acceptance except its status; a
change of mind is a new decision that supersedes it.

| # | Decision | Status |
|---|---|---|
| [0001](0001-neon-managed-better-auth.md) | Neon Managed Better Auth, validated by spike | Accepted (2026-10-13) |
| [0002](0002-upgradeability.md) | Upgradeable core: versioned packages, products only extend | Accepted (2026-10-15); amended by D-4, D-10, D-11; registry reopened (D-1) |
| [0003](0003-extension-model.md) | Extension model: the core declares contribution points, domains fill them | Accepted (2026-10-17); API-report and upgrade-proof references superseded by D-10 |

**[roadmap.md](roadmap.md)**: the current state of the system and the stages ahead, each naming the
register items it closes.

**[open-items.md](open-items.md)** tracks everything not yet done, each with a status:
- pending decisions
- your pending actions
- pending verifications
- each decision's implementation progress
- every deferred item from the package READMEs, generated, so it cannot drift
- a closed log
