# Roadmap: where the starter is, and what comes next

Updated 2026-10-20. The state of each item, and every deferred item, is in
[open-items.md](open-items.md) (the register); this page is the overview and the order of work.
Test counts and coverage live in each package's README and in the
[repository map](../architecture/repo-map.html); they are not repeated here, so this page cannot go stale.

## Current state

| Area | State |
|---|---|
| **Core packages** (`packages/*`, `packages/infra/*`) | Implemented and unit-tested above the 90% gate: `domain`, `application`, `guards`, `branding` (the contract), `plugin-kit`, `config`, `testing`, `ui`, and nine providers (`infra-kit`, `observability-otel`, `db-postgres`, `auth-neon`, `billing-stripe`, `email-resend`, `jobs-inline`, `rate-limit-memory`, `errors-sentry`). Each builds a publishable `dist/`; each holds only its own code. Real-provider checks wait for configuration time. |
| **Product zone** | `branding/` (`@product/branding`: sample "Acme" values); `plugins/` is empty (the first plugin comes with the apps). |
| **Apps** | `apps/portal` and `apps/admin` are skeletons (route groups, a placeholder composition root); `apps/cli` is built (stage 2): every database and provisioning command, proven on the dev branch; the database workflow (`db.yml`) waits for its first run on GitHub. |
| **Design** | [`dev-tools/design`](../design/README.md): `component.html` (the design system) and `portal.html` / `admin.html` (every app screen, clickable, with role rules): the specification the pages are built against. Generated, not committed: `pnpm --filter design-review build`. |
| **Tooling and gate** | `dev-tools/` holds every developer helper; the starter installs, builds, tests and runs without it. `pnpm gate` = `gate:core` (themes, type-check, lint, builds, unit tests) + `gate:dev` (repo map, register, the design review's browser checks). CI runs the two. |
| **Decisions** | [0001](0001-neon-managed-better-auth.md) and [0002](0002-upgradeability.md) accepted; [0003](0003-extension-model.md) accepted. |
| **Repository** | First commit `960e4eb` on `main`; no remote yet (A-2). Later work is staged, not committed. |

## Plan

Each stage starts by reading the register, and closes the items it names. Decisions listed under a
stage are needed **before** its work starts.

| # | Stage | Decisions first | Closes |
|---|---|---|---|
| 1 | **Extension model and core hygiene** (0003 steps 1–4 and 7: runtime feature control, whose admin page comes in stage 4; audit findings H-1 to H-11 and H-13): `jairus check` G1 and G2; open registries for emails, jobs, permissions and audit actions (G4, G5); `env` and domain-event contributions (G3); port conformance suites in `@jairus/testing` | — (0003 accepted) | the gaps in 0003; `plugins-444c` (`businessTable()`) if the first plugin needs it, `plugins-4162`; the code for D-5 (labelled primary actions) and D-6 (emailed staff set-password link) |
| 2 | **`apps/cli`** (**done 2026-10-20**, [plan](plans/stage-2.md)): every database and provisioning command; the database CI workflow on a branch per run | — | `cli-9695`, `cli-5439`, `db-postgres-a21d`, `db-postgres-4538`, `auth-neon-15fb`, H-14, H-19; still open: the workflow's first run (`cli-c7aa`, after A-2), H-18 (stage 4: the management API cannot verify the first admin's email) |
| 3 | **Portal** and `@jairus/portal-pages` (0002 step 5, 0003 step 5): auth pages, onboarding, dashboard, members, billing, settings, profile, as in `portal.html`; starts by replacing the create-next-app leftovers (H-12) | — | `application-960c` (rename), `auth-neon-7885` and `ui-9388` (verify email), `guards-*`, `plugin-kit-*`, `ui-7ded`, `ui-e4e4`, `ui-102a`, `branding-f64a`, `email-resend-fe71`, `jobs-inline-2981`, `rate-limit-memory-9a47`, `errors-sentry-8f66`, `portal-1592`, `portal-a45b`, `portal-bce1`, `branding-e50b`, `plugins-e40f` |
| 4 | **Admin** and `@jairus/admin-pages`: every screen in `admin.html` | — | `application-016e` (admin read ports), `ui-4c34` (environment marker), `admin-7d89`, `auth-neon-bd4a`, `guards-fdc1` (the cross-app matrix), `admin-*` |
| 5 | **Configuration and end to end** (deferred by you to configuration time): real Neon webhooks, Stripe sandbox, Resend, Sentry, Google OAuth; source maps; real devices | D-2 (cache and shared rate-limit store) before production at scale | A-3, V-4, `auth-neon-4c4f`, `auth-neon-78d5`, `auth-neon-ad20`, `billing-stripe-*`, `email-resend-*`, `errors-sentry-*`, `ui-e3cc`, `infra-*`, `rate-limit-memory-2cb0` |
| 6 | **First release**: push, CI on GitHub, Changesets, publish (through the `jairus-plugin` release skill, D-10); pixel baselines in CI; then remove `dev-tools/` from `main` (D-8 as amended) | D-1 (registry) | A-1, A-2, V-1, V-2, V-3, `design-d7b9` |
| 7 | **`jairus-plugin`** (0002 step 9): init, extend, guard, upgrade, and the release and version-bump skill (D-10); it creates products in `jairus-sandbox` (D-11), where each upgrade is proven, and the proof gates every later release | — | 0002 phase G and step 9; 0003 step 6 |

Items not tied to a stage: `api-ingress-*` and `portal-c20f` (when the first asynchronous consumer needs the ingress app; its design is in the [register](open-items.md#planned-apps-no-folder-yet)), `admin-04ba` (an advisory with no patch yet: re-checked at every stage),
`jobs-inline-a728` (a durable queue, when a job must survive a crash), `ui-c483` (optional design
sync), D-3 (outside this repository).
