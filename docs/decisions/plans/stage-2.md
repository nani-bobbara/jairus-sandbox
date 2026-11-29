# Stage 2 — `apps/cli`: implementation plan

> **Status:** done (2026-10-20); staged for review. One pass: plan, then build (speed over ceremony;
> strict review only where the database is written).
>
> **Deviation:** the sign-up switches are optional in `@jairus/branding` (true by default), following
> its *How to extend* recipe for a policy field, rather than required.

**Goal:** Every database and provisioning command of the `apps/cli` README, wired through the app's
own composition root, with refusal rules, unit tests over fakes, an idempotent end-to-end run on the
Neon dev branch, and the database CI workflow on a branch per run.

**Closes (roadmap stage 2):** `cli-9695`, `cli-5439`, `db-postgres-a21d`, `db-postgres-4538`,
`auth-neon-15fb` (written; first run with V-1), H-14, H-19; the `apps/cli` part of `plugin-kit-4484`.
**Stays open:** H-18 (see *H-18* below), `db-postgres-85e2`, `db-postgres-4c4d` (other stages).

## Constraints

- Stage, never commit: `git add -A -- . ':!.env.example'`. `.env.example` comment changes go to the
  controller as text.
- `apps/cli` may import only `domain`, `branding`, `config`, `plugin-kit`, `@product/*`,
  `@jairus/db-postgres/cli`, `@jairus/auth-neon/provisioning` (lint). No SQL and no provider calls in
  the app: a missing building block goes in its provider package, with a changeset and a db test.
- Env is read only in `src/index.ts`, through `@jairus/config/env` (`parseEnv(group, env)`).
- Never print a secret: commands print counts, names and outcomes; connection strings never appear.
- `auth:setup` is **not** run against the dev branch (`apps/cli/.env.local` holds no Neon API key, and
  it changes the branch's auth settings): fakes here, live in the CI workflow on its throwaway branch.

## Design

### Commands (`apps/cli/src/commands/<name>.ts`, root script → `pnpm --filter cli <name>`)

| Command | Building blocks, in order | Env groups | Refusals |
|---|---|---|---|
| `db:migrate` | `pendingCoreMigrations` → `migrate({ streams })` (core, then each enabled plugin's stream) | target, dbOwner | production without `--production`; an application-first migration pending on an upgraded database without `--app-deployed` |
| `db:provision` | `provision({ tables })` | target, provision | production without `--production` |
| `db:seed` | `seedCatalog({ roles: [...product, ...plugins], permissions })` | target, dbOwner | production without `--production` |
| `db:verify-rls` | `verifyRls({ tables })`; exit 1 when a check fails | target, dbOwner, db | production without `--production` (it writes throwaway fixture rows) |
| `db:setup` | the four above, in that order, stopping at the first failure | all four | the union |
| `auth:setup` | `applyAuthSettings` → `staffExists` → (none) `createFirstAdmin` → `recordFirstStaff` | target, neonApi, authSetup, firstAdmin, dbOwner | no `--yes`; production without `--production`; production without `AUTH_WEBHOOK_URL` |
| `env:setup` | `db:setup`, then `auth:setup` | all | the union (`--yes` for the auth part, checked before anything runs) |
| `db:generate` | root script only: `pnpm --filter @jairus/db-postgres db:generate` (drizzle-kit is a vendor tool and stays in the provider); no command file | none | — |

Common rules (`src/command.ts`):
- `TARGET_ENV` (`development` \| `preview` \| `production`) is **required**: an unset target fails
  closed. `--production` is required when it is `production` and refused when it is not (a flag that
  does not match the target is a mistake).
- Unknown command or flag: usage on stderr, exit code 2. A refusal: exit code 2, nothing called.
  A failed step: exit code 1, with the error's message (never the env).
- Every command is idempotent: re-running prints "up to date", "0 inserted", "skipped".

### Upgrade order (decision 0002 and the `db-postgres` README)

`migrate → provision → seed`, then deploy; `verify-rls` proves the result. Exception: migrations
listed in `APPLICATION_FIRST_MIGRATIONS` (`0002_audit_append_scope`) must land **after** the new
application is deployed. `db:migrate` reads the pending core migrations first; when one of them is
application-first **and** the database already has core migrations (an upgrade, not a fresh branch),
it refuses without `--app-deployed`. A fresh branch has no running application, so it migrates freely.

### Composition (`src/composition.ts`, pure)

`composeProduct({ manifests, branding })` → `composePlugins(manifests, features.plugins, { roles })`
with the product's `features.defaults`, then `{ streams, tables, permissions, roles, signUp,
socialProviders, firstAdminRole, productName }`. `src/index.ts` passes `PLUGINS` (the product's
manifests, imported from `@product/plugin-*`; empty today) and `@product/branding`. Tested with a
fixture plugin (stream, table, permission, role reach the right building blocks).

### New building blocks (core; changesets)

- `@jairus/db-postgres/cli`: `pendingCoreMigrations({ ownerUrl })` → `{ applied, pending }`
  (journal entries newer than the last recorded core migration); `APPLICATION_FIRST_MIGRATIONS`;
  `staffExists({ ownerUrl })`; `recordFirstStaff({ ownerUrl, userId, role })`: the staff profile and
  its `staff.created` system audit row in one transaction, refused when the role is missing or not a
  staff role, or when another staff member exists. Db tests in `src/cli/*.db.test.ts`.
- `@jairus/config/env`: `neonApi` gains `NEON_BRANCH_ID`; new groups `target` (`TARGET_ENV`) and
  `authSetup` (`NEON_AUTH_BASE_URL`, `PORTAL_URL`, `ADMIN_URL`, optional `AUTH_WEBHOOK_URL`, https).
- `@jairus/branding`: `policies.signUp` gains `enabled` and `requireEmailVerification` (optional,
  true by default): the product decides, `auth:setup` passes them to `applyAuthSettings` (H-19).

### `auth:setup` settings

`trustedDomains`: the origins of `PORTAL_URL` and `ADMIN_URL`; `allowLocalhost`: not in production;
`webhook`: `AUTH_WEBHOOK_URL` (10 s) or off; `signUp`: `policies.signUp` (H-19); `oauthProviders`:
`policies.signIn.socialProviders` on Neon's shared app outside production; in production the
branch's providers are left as they are and a warning names the product's own client (A-3). First
admin: `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD`, name `<brand name> admin`, origin `ADMIN_URL`, role
`firstAdminRole`; only when no staff exists. If the profile step fails after sign-up, the message
says to delete the auth user (Neon console) and re-run.

**Review fixes (2026-10-20).** A failure after sign-up deletes the auth user (`deleteAuthUser`,
`DELETE …/auth/users/{id}`; `createFirstAdmin` does the same when the role or the link fails); the
console step is printed only when that delete fails. Production refuses `ADMIN_INITIAL_PASSWORD`:
the admin signs up with a random password nobody knows and the auth service emails the reset-flow
link (`POST <NEON_AUTH_BASE_URL>/request-password-reset`, redirect `ADMIN_URL/reset-password`;
`passwordSetup: "emailed-link"`). `db:migrate` refuses application-first and migration-first
migrations pending together on an upgrade, even with `--app-deployed` (two releases). `db.yml` reads
the connection strings from the Neon API inside the masking step.

### H-18 (first admin's email unverified)

Neon API v2 (`/api/v2` OpenAPI, read 2026-10-20): `POST …/auth/users` takes only `email` and `name`;
there is no update-user endpoint; `…/auth/users/{id}` has only `DELETE`, `…/role` only `PUT`. The
only other ways are writing `neon_auth` (forbidden: the core never touches it) or the admin plugin on
a staff session (none exists before the first admin signs in). H-18 stays open for stage 4 (an
email-verification route in the admin app).

### CI workflow (`.github/workflows/db.yml`)

On pull requests and pushes to `main` touching the database, auth, CLI, branding, plugins or the
lockfile, and on demand: create a Neon branch (`ci-<run id>-<attempt>`) → derive `DATABASE_URL`,
`DATABASE_URL_ADMIN` from the branch's pooled host and the role passwords (masked) → `pnpm db:setup`
twice (idempotence) → `pnpm --filter cli test:db` → `pnpm --filter @jairus/db-postgres test:db` →
`pnpm --filter @jairus/auth-neon test:neon` → `pnpm auth:setup --yes` twice (throwaway branch) →
delete the branch (`if: always()`). Repository secrets named after the variables: `NEON_API_KEY`,
`NEON_PROJECT_ID`, `APP_USER_PASSWORD`, `APP_ADMIN_PASSWORD`. `TARGET_ENV=preview`.

## Files

| File | Change |
|---|---|
| `apps/cli/src/index.ts` | composition root: env, plugins, building blocks, dispatch; runs when executed |
| `apps/cli/src/command.ts` | `Command`, `Context`, argument parsing, target and flag refusals |
| `apps/cli/src/composition.ts` | `composeProduct` |
| `apps/cli/src/commands/{migrate,provision,seed,verify-rls,setup,auth-setup,env-setup}.ts` (+ `.test.ts`) | one command each |
| `apps/cli/src/setup.db.test.ts`, `vitest.config.ts`, `vitest.db.config.ts` | unit config (coverage 90%); `test:db` end to end |
| `apps/cli/package.json`, root `package.json`, `turbo.json` | scripts, `tsx`, `@jairus/plugin-kit`, `globalEnv` |
| `packages/infra/db-postgres/src/cli/{migrate,first-staff,index}.ts`, `*.db.test.ts`, `migrate.test.ts` | building blocks |
| `packages/config/src/env.ts`, `env.test.ts`, README | env groups, matrix |
| `packages/branding/src/{policies,validate}.ts`, tests, `branding/src/policies.ts` | sign-up policy |
| `.github/workflows/db.yml` | the database workflow |
| READMEs (cli, db-postgres, auth-neon, config, branding, plugin-kit, admin, root), `CONTRIBUTING.md`, `neon.ts`, `branding/src/roles.ts` | true now |
| `.changeset/*.md` | db-postgres, config, branding |
| register, roadmap | closed items, then `docs:open-items`, `docs:map` |

## Tasks (TDD: each test red first)

1. Branding `signUp` policy fields (contract, validation, sample, product values).
2. Config env groups (`target`, `authSetup`, `NEON_BRANCH_ID`).
3. db-postgres: `pendingCoreMigrations` (pure diff unit-tested), `APPLICATION_FIRST_MIGRATIONS`,
   `staffExists`, `recordFirstStaff` (db tests on the dev branch).
4. `apps/cli`: `command.ts` (parse, refusals), `composition.ts` (fixture plugin), each command with
   fakes (order of calls, refusals, output without secrets), `index.ts` wiring.
5. Scripts: cli and root; run the e2e (`pnpm --filter cli test:db`) and `pnpm db:setup` twice.
6. `db.yml`; lint the YAML.
7. Docs, changesets, register (closed with proof, 2026-10-20), roadmap; `docs:open-items`, `docs:map`.
8. Verify: `pnpm turbo run test lint type-check --force --filter=cli... --filter=@jairus/db-postgres...
   --filter=@jairus/config... --filter=@jairus/branding... --filter=@product/branding...`, `test:db`,
   then `UI_BROWSER_CHANNEL=msedge pnpm gate`.

## Acceptance tests

- Unit: every command's argument parsing; refusals call nothing (production, `--production`
  mismatch, missing `--yes`, application-first without `--app-deployed`, production without a
  webhook); building blocks called in order with the composed streams, tables, permissions, roles
  and `signUp`; output never contains a planted secret.
- Composition: a fixture plugin's stream, table, permission and role reach `migrate`, `provision`,
  `verifyRls` and `seedCatalog`; an enabled plugin without a manifest is refused.
- Db: `recordFirstStaff` writes the profile and one `staff.created` row; refuses a second staff
  member and an unknown role; `pendingCoreMigrations` reports none on the migrated dev branch.
- End to end (dev branch, `apps/cli/.env.local`): `db:setup` twice through the real commands; the
  second run applies nothing, inserts nothing, and `verify-rls` passes both times.

## Commands

```bash
pnpm --filter cli test
TARGET_ENV=development pnpm --filter cli test:db          # e2e, dev branch
TARGET_ENV=development pnpm db:setup                     # twice
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db
pnpm docs:open-items && pnpm docs:map
UI_BROWSER_CHANNEL=msedge pnpm gate
```
