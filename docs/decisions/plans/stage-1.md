# Stage 1 — Extension model and core hygiene: implementation plan

> **Status:** Stage 1 complete (2026-10-18): sub-plans 1a–1f done; staged for review.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every open item that does not need the portal or admin app, so the apps are built on a core that is fully extensible and clean: decision 0003 (extension model, including runtime feature control), the architecture audit findings H-1 to H-11 and H-13, and decisions D-5 and D-6.

**Architecture:** Six sub-plans, each producing working, tested, gate-green software on its own. Only sub-plan 1a is written in full here; each later sub-plan is written (in this file) just before it runs, because it builds on what the earlier ones change.

**Tech Stack:** pnpm 10 workspace, Turbo, TypeScript 6, Vitest 5, ESLint 9 (flat config), tsdown, Node 23.

## Global Constraints

- **Stage, never commit.** Every task ends with `git add` of its files. Commits happen only after the user reviews (overrides the skill's commit steps). Never stage `.env.example` (`git add -A -- . ':!.env.example'`).
- **Definition of done** (`CONTRIBUTING.md`): `pnpm gate` passes; coverage ≥ 90% in every touched package; every new boundary proven by a planted violation; the READMEs of touched folders stay true (README standard); public-API changes of a core package carry a changeset.
- **Core packages hold only their own code;** developer helpers stay in `dev-tools/` and nothing outside it imports it; the starter must build, test and run without `dev-tools/`.
- **Comments:** short, say why, describe the code as it is (no history narration).
- **Windows:** run tests from a normal path (long `AppData\Local\Temp` paths break `drizzle-orm` loading under vitest).
- **IDs used below:** D-n decision, G-n extension gap (decision 0003), H-n audit finding (register `dev-tools/decisions/open-items.md`).

## Sub-plans and order

| # | Sub-plan | Closes | Depends on |
|---|---|---|---|
| 1a | Release guards beside the core, `jairus check` holes (**done 2026-10-18**) | H-11, G1, G2 | — |
| 1b | Core hygiene without API design: duplicated helpers, abort signals, tests reading outside their package, vendor types in public APIs, internal exports, vendor names (**done 2026-10-18**) | H-7, H-8, H-13, H-6, H-10, H-1 | 1a |
| 1c | Use-case corrections (**done 2026-10-18**) | H-3 (guard writes), H-4 (audit gaps), H-5 (policy in adapters), D-6 (staff set-password link) | 1b |
| 1d | Extension registries (**done 2026-10-18**) | G4 (emails), G5 (jobs), open permissions and audit actions, G3 (env), domain-event hooks, H-2 (plugin repositories, plan tiers, organization roles) | 1c |
| 1e | Runtime feature control (**done 2026-10-18**) | G6 (switches, `FeaturesPort`, table, enforcement, permissions) | 1d |
| 1f | Test doubles, conformance suites, labelled actions (**done 2026-10-18**) | H-9, 0003 step 4, D-5 | 1e |

Each sub-plan ends by updating the register (close the items it fixed, with date and proof) and running `pnpm gate`.

---

## Sub-plan 1a — Release guards beside the core; `jairus check` holes

**Status:** Done (2026-10-18). H-11, G1 and G2 are closed in the register.

**Why:** The architecture check, the API-report check, the publish-settings check and the upgrade proof guard every core release, but they live in `dev-tools/` (H-11), so a release without `dev-tools/` ships unguarded. And `jairus check` misses two ways a product can modify the core: a local package named `@jairus/*` (G1) and an override or resolution redirecting one (G2).

**Design:**
- New private workspace package **`release-tools`** in a top-level folder **`release-tools/`**: the architecture check (`architecture.mjs`, `bin/check-architecture.mjs`), the publish-settings check (`bin/packages-publish.mjs`), the API-report check (`bin/api-report.mjs`), the upgrade proof (`bin/upgrade-proof.mjs`), and their tests. Never published, never part of a product, needed by the core's gate and release.
- `packages/package-build.mjs` stays where it is (the core's own build); its tests move to `release-tools/test/`.
- `dev-tools/tools` (`repo-tools`) keeps only developer material: the repo map (`docs-map`), the layer diagram (`docs-boundaries`) and the register (`open-items`). `docs-map` reads the allowed graph from `../../release-tools/architecture.mjs` (dev-tools may read the core; never the reverse).
- `gate:core` runs the release guards; `gate:dev` keeps the repo map, register and design review.

### File map

| Action | Path | Responsibility |
|---|---|---|
| Modify | `packages/config/product-check.mjs` | rules 6 (no product package named `@jairus/*`) and 7 (no override or resolution of `@jairus/*`) |
| Modify | `packages/config/src/product-check.test.ts` | tests for rules 6 and 7 |
| Create | `release-tools/package.json`, `tsconfig.json`, `vitest.config.ts`, `README.md` | the private release-tools package |
| Move | `dev-tools/tools/architecture.mjs` → `release-tools/architecture.mjs` | the allowed dependency graph and its check |
| Move | `dev-tools/tools/bin/{check-architecture,api-report,packages-publish,upgrade-proof}.mjs` → `release-tools/bin/` | the release guards |
| Move | `dev-tools/tools/test/{architecture,package-build}.test.ts` → `release-tools/test/` | their tests |
| Modify | `dev-tools/tools/docs-map.mjs`, `dev-tools/tools/package.json`, `dev-tools/tools/vitest.config.ts`, `dev-tools/tools/README.md` | read the graph from release-tools; keep only developer scripts |
| Modify | `package.json` (root), `pnpm-workspace.yaml`, `eslint.config.mjs`, `.github/workflows/ci.yml` | scripts, gate, workspace, lint layer, CI |
| Modify | `README.md`, `CONTRIBUTING.md`, `packages/config/README.md`, `dev-tools/README.md` | docs |

### Task 1: `jairus check` refuses a product package named `@jairus/*` (G1)

**Files:**
- Modify: `packages/config/product-check.mjs` (header comment; `checkProduct`, after rule 5)
- Test: `packages/config/src/product-check.test.ts`

**Interfaces:**
- Consumes: `checkProduct(root, { tokens })` → `{ problems: string[], notes: string[] }` (existing).
- Produces: a new problem line `"<path>/package.json: a product package may not be named @jairus/<x>; the core is installed from the registry, never copied or forked"`.

- [ ] **Step 1: Write the failing test** (append inside `describe("jairus check", …)`)

```ts
  it("refuses a product package named @jairus/* (a copied or forked core package)", () => {
    const files = { ...clean(), "vendor/ui/package.json": { name: "@jairus/ui", version: "1.4.0" } }
    expect(check(files).problems).toEqual([
      "vendor/ui/package.json: a product package may not be named @jairus/ui; the core is installed from the registry, never copied or forked",
    ])
  })
```

- [ ] **Step 2: Run it and see it fail**

Run: `pnpm --filter @jairus/config exec vitest run src/product-check.test.ts`
Expected: FAIL — `expected [] to deeply equal [ 'vendor/ui/package.json: a product package …' ]`.

- [ ] **Step 3: Implement** — in `checkProduct`, before `return { problems, notes }`:

```js
  // 6. no product package named @jairus/* (a copied or forked core package shadows the published one)
  for (const file of walk(root, (name) => name === "package.json")) {
    const name = readJson(file).name
    if (typeof name === "string" && name.startsWith("@jairus/")) {
      problems.push(`${rel(root, file)}: a product package may not be named ${name}; the core is installed from the registry, never copied or forked`)
    }
  }
```

and add to the header comment list: `//   6. no product package is named @jairus/* (a local copy would shadow the published core)`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `pnpm --filter @jairus/config test`
Expected: PASS, coverage ≥ 90%.

- [ ] **Step 5: Stage**

```bash
git add packages/config/product-check.mjs packages/config/src/product-check.test.ts
```

### Task 2: `jairus check` refuses overrides and resolutions of `@jairus/*` (G2)

**Files:**
- Modify: `packages/config/product-check.mjs`
- Test: `packages/config/src/product-check.test.ts`

**Interfaces:**
- Produces: problem line `"<where>: overrides <key>; the core is never redirected (no overrides or resolutions of @jairus/*)"`, where `<where>` is `package.json pnpm.overrides`, `package.json overrides`, `package.json resolutions` or `pnpm-workspace.yaml overrides`.

- [ ] **Step 1: Write the failing tests**

```ts
  it.each<[string, Record<string, unknown>, string]>([
    ["pnpm.overrides", { "package.json": { name: "acme", pnpm: { overrides: { "@jairus/ui": "file:../ui" } } } }, "package.json pnpm.overrides"],
    ["npm overrides", { "package.json": { name: "acme", overrides: { "@jairus/domain": "1.3.0" } } }, "package.json overrides"],
    ["yarn resolutions", { "package.json": { name: "acme", resolutions: { "**/@jairus/guards": "1.3.0" } } }, "package.json resolutions"],
    ["pnpm-workspace.yaml overrides", { "pnpm-workspace.yaml": 'packages:\n  - "apps/*"\noverrides:\n  "@jairus/ui": link:../ui\n' }, "pnpm-workspace.yaml overrides"],
  ])("refuses redirecting a core package (%s)", (_name, extra, where) => {
    expect(check({ ...clean(), ...extra }).problems).toEqual([expect.stringMatching(new RegExp(`^${where.replace(/\./g, "\\.")}: overrides .*@jairus/`))])
  })

  it("allows overrides of other packages", () => {
    const files = { ...clean(), "package.json": { name: "acme", pnpm: { overrides: { "left-pad": "1.0.0" } } } }
    expect(check(files).problems).toEqual([])
  })
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/config exec vitest run src/product-check.test.ts`
Expected: the four `refuses redirecting a core package` cases FAIL (no problem reported).

- [ ] **Step 3: Implement** — add a helper next to `patchedInWorkspace`:

```js
/** Keys of a top-level YAML block (e.g. `overrides:`) in pnpm-workspace.yaml. */
function yamlBlockKeys(yaml, block) {
  const lines = yaml.split(/\r?\n/)
  const start = lines.findIndex((l) => new RegExp(`^${block}:\\s*$`).test(l))
  if (start < 0) return []
  const keys = []
  for (const line of lines.slice(start + 1)) {
    if (!/^\s+\S/.test(line)) break
    const m = line.match(/^\s+["']?([^"':]+?)["']?\s*:/)
    if (m) keys.push(m[1])
  }
  return keys
}
```

and in `checkProduct`, after rule 6 (reuse `rootPkg` and `workspaceYaml` already read for rule 3):

```js
  // 7. no override or resolution redirecting a core package
  const redirects = [
    ["package.json pnpm.overrides", Object.keys(rootPkg.pnpm?.overrides ?? {})],
    ["package.json overrides", Object.keys(rootPkg.overrides ?? {})],
    ["package.json resolutions", Object.keys(rootPkg.resolutions ?? {})],
    ["pnpm-workspace.yaml overrides", yamlBlockKeys(workspaceYaml, "overrides")],
  ]
  for (const [where, keys] of redirects) {
    for (const key of keys.filter((k) => k.includes("@jairus/"))) {
      problems.push(`${where}: overrides ${key}; the core is never redirected (no overrides or resolutions of @jairus/*)`)
    }
  }
```

and add to the header: `//   7. no override or resolution redirects an @jairus/* package (pnpm, npm or yarn)`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `pnpm --filter @jairus/config test`
Expected: PASS, coverage ≥ 90%.

- [ ] **Step 5: Document and stage** — in `packages/config/README.md`, the `jairus check` entry of *Public API* lists rules 6 and 7; add a changeset `.changeset/jairus-check-closed.md`:

```md
---
"@jairus/config": minor
---

`jairus check` also refuses a product package named `@jairus/*` (a copied or forked core package would shadow the published one) and any override or resolution redirecting an `@jairus/*` package (pnpm, npm, yarn).
```

```bash
git add packages/config .changeset/jairus-check-closed.md
```

### Task 3: The release guards move beside the core (`release-tools`)

**Files:** see the file map (create `release-tools/`, move four bins, `architecture.mjs` and two tests; modify scripts, workspace, lint, `docs-map`).

**Interfaces:**
- Produces: workspace package `release-tools` (private) with scripts `check:architecture`, `packages:publish`, `api:check`, `upgrade:proof`, `test`, `type-check`, `lint`; `release-tools/architecture.mjs` exporting `ALLOWED_DEPENDENCIES`, `PROVIDERS`, `checkArchitecture`, `isPlugin` (unchanged API).
- Root scripts keep their names (`pnpm check:architecture`, `pnpm packages:publish`, `pnpm api:check`, `pnpm upgrade:proof`) and now call `pnpm --filter release-tools <script>`.

- [ ] **Step 1: Move the files with history**

```bash
mkdir -p release-tools/bin release-tools/test
git mv dev-tools/tools/architecture.mjs release-tools/architecture.mjs
for f in check-architecture api-report packages-publish upgrade-proof; do git mv dev-tools/tools/bin/$f.mjs release-tools/bin/$f.mjs; done
git mv dev-tools/tools/test/architecture.test.ts release-tools/test/architecture.test.ts
git mv dev-tools/tools/test/package-build.test.ts release-tools/test/package-build.test.ts
```

- [ ] **Step 2: Fix the moved files' paths** (the folder is one level shallower than `dev-tools/tools`):
  - every `bin/*.mjs`: repository root `new URL("../../..", import.meta.url)` → `new URL("../..", import.meta.url)`; `check-architecture.mjs`: `resolve(fileURLToPath(import.meta.url), "../../../..")` → `"../../.."`.
  - `bin/packages-publish.mjs`: `import { distPath } from "../../../packages/package-build.mjs"` → `"../../packages/package-build.mjs"`; its error message `node dev-tools/tools/bin/packages-publish.mjs` → `pnpm packages:publish`.
  - `architecture.mjs`: `import { VENDOR_SDKS } from "../../packages/config/eslint-boundaries.mjs"` → `"../packages/config/eslint-boundaries.mjs"`; the `ALLOWED_DEPENDENCIES` entry `"repo-tools": []` stays and a new entry `"release-tools": []` is added beside it.
  - `test/package-build.test.ts`: `from "../../../packages/package-build.mjs"` → `from "../../packages/package-build.mjs"`.

- [ ] **Step 3: Create `release-tools/package.json`**

```json
{
  "name": "release-tools",
  "version": "0.0.0",
  "private": true,
  "description": "The core's release guards: the architecture check, publish settings, API reports and the upgrade proof. Never published; never part of a product.",
  "type": "module",
  "exports": { "./architecture": "./architecture.mjs" },
  "scripts": {
    "type-check": "tsc --noEmit",
    "lint": "eslint .",
    "test": "vitest run --coverage",
    "check:architecture": "node bin/check-architecture.mjs",
    "packages:publish": "node bin/packages-publish.mjs",
    "api:check": "node bin/api-report.mjs",
    "upgrade:proof": "node bin/upgrade-proof.mjs"
  },
  "devDependencies": {
    "@types/node": "^24.19.2",
    "@vitest/coverage-v8": "^5.0.4",
    "typescript": "~6.0.3",
    "vitest": "^5.0.4"
  }
}
```

Copy `dev-tools/tools/tsconfig.json` to `release-tools/tsconfig.json` unchanged (`include: ["test", "vitest.config.ts"]`). Create `release-tools/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"

// The release guards are tested like any package (coverage gate 90% on the allowed graph and its
// check); the bin/ scripts are thin command-line wrappers the gate runs.
export default defineConfig({
  test: {
    fsModuleCachePath: fileURLToPath(new URL("./node_modules/.vitest-cache", import.meta.url)),
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    coverage: { provider: "v8", include: ["architecture.mjs"], thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 } },
  },
})
```

- [ ] **Step 4: Keep `repo-tools` to developer material** — `dev-tools/tools/package.json`: remove the `exports` entry and the scripts `check:architecture`, `packages:publish`, `api:check`, `upgrade:proof`; its `gate` becomes `node bin/docs-map.mjs --check && node bin/open-items.mjs --check`. `dev-tools/tools/docs-map.mjs`: `import { ALLOWED_DEPENDENCIES, PROVIDERS } from "./architecture.mjs"` → `from "../../release-tools/architecture.mjs"`. `dev-tools/tools/vitest.config.ts`: coverage include `["docs-map.mjs"]`.

- [ ] **Step 5: Wire the workspace, scripts and lint**
  - `pnpm-workspace.yaml`: add `  - "release-tools"` (comment: the core's release guards; private, never part of a product).
  - root `package.json` scripts: `check:architecture`, `packages:publish`, `api:check`, `upgrade:proof` → `pnpm --filter release-tools <same name>`; `gate:core` becomes
    `pnpm check:architecture && pnpm packages:publish --check && pnpm --filter @jairus/ui themes --check && pnpm type-check:root && turbo run type-check lint --force --concurrency=4 && turbo run build --force --concurrency=4 --filter=./packages/** && pnpm api:check && turbo run build --force --concurrency=1 --filter=./apps/* && turbo run test --force --concurrency=2`;
    `gate:dev` stays `pnpm --filter repo-tools gate && pnpm --filter design-review test:ui`.
  - `eslint.config.mjs`: add after the design-review layer
    `layer(["release-tools/**/*.{ts,mjs}"], [vendorBan, pluginBan])` (the helper adds `testingBan` and `devToolsBan`).

- [ ] **Step 6: Verify, including without `dev-tools/`**

```bash
pnpm install
pnpm --filter release-tools test        # architecture and package-build tests pass, coverage >= 90%
pnpm --filter repo-tools test           # docs-map tests pass
pnpm check:architecture && pnpm packages:publish --check && pnpm build:packages && pnpm api:check
```

Then the isolation proof at a short path: `git checkout-index -a --prefix=C:/Sandbox/jx-nodev/`, delete `C:/Sandbox/jx-nodev/dev-tools`, `pnpm install`, `pnpm gate:core` → passes **and runs the architecture, publish and API checks** (look for "Architecture check passed" and "Public API reports match" in the output). Delete the folder afterwards.

Planted violations: a core package with a runtime dependency on `release-tools` fails `pnpm check:architecture`; an import of `../dev-tools/...` from `release-tools/bin/x.mjs` fails lint.

- [ ] **Step 7: Stage**

```bash
git add -A -- . ':!.env.example'
```

### Task 4: CI runs the gate; documentation; register

**Files:** `.github/workflows/ci.yml`, `release-tools/README.md` (new, README standard), `dev-tools/tools/README.md`, `dev-tools/README.md`, `README.md`, `CONTRIBUTING.md`, `dev-tools/decisions/open-items.md`, `dev-tools/decisions/roadmap.md`.

- [ ] **Step 1: CI** — replace the separate check steps (architecture, repo map, register, publish settings, themes, type-check, lint, build, API report, test, design review) with two steps after install: `pnpm gate:core` and (after `pnpm --filter design-review exec playwright install --with-deps chromium`) `pnpm gate:dev`. Keep the report upload on failure.
- [ ] **Step 2: `release-tools/README.md`** in the README standard: header `> **Layer:** tooling (private, never published) · **Imported by:** nothing (root scripts and the gate run it) · **Status:** implemented — <n> tests, coverage <x> (gate: 90%)`; Purpose; Where things go; Boundaries (no `@jairus/*` dependency; reads `packages/config/eslint-boundaries.mjs` and `packages/package-build.mjs` by path; never imports `dev-tools/`); Public API (`./architecture`); Rules; How to extend (register a new package in `ALLOWED_DEPENDENCIES`); Testing; Deferred (None.); Maintenance. Move the *Architecture test* section from `dev-tools/tools/README.md` into it.
- [ ] **Step 3: Other docs** — `dev-tools/tools/README.md` describes only the repo map, layer diagram and register; `dev-tools/README.md` table updated; root `README.md` tree adds `release-tools/` and the gate description moves the architecture, publish and API checks into `gate:core`; `CONTRIBUTING.md` *Zones* adds a row "Release tooling | `release-tools/` | guards the core's releases; never published, never part of a product".
- [ ] **Step 4: Register** — `dev-tools/decisions/open-items.md`: H-11 status **Done (date)**; 0003 progress row notes G1 and G2 done; Closed log row with the proof (tests, planted violations, the `dev-tools`-less `gate:core` run). Then `pnpm docs:open-items && pnpm docs:map`.
- [ ] **Step 5: Gate and stage**

```bash
git add -A -- . ':!.env.example'
UI_BROWSER_CHANNEL=msedge pnpm gate
```

Expected: `gate:core` and `gate:dev` pass.

---

## Sub-plan 1b — Core hygiene without API design

**Status:** Done (2026-10-18). H-1, H-6, H-7, H-8, H-10 and H-13 are closed in the register.

**Why:** The audit (register, 2026-10-17) found six kinds of debt that need no new API design, only
consolidation and narrowing: helpers copied between packages that have already drifted (H-7),
deadlines that abandon requests instead of cancelling them (H-8), tests that pass only inside this
repository (H-13), vendor SDK types in providers' public APIs (H-6), public exports that are internal
or unused (H-10), and vendor names in the vendor-neutral core (H-1). Each later sub-plan edits these
packages, so they are cleaned first.

**What the code shows (verified 2026-10-18, before planning):**
- H-7 holds. The outage predicate `TimeoutError || UnavailableError` is written in six providers
  (`auth-neon` `isOutage`, `billing-stripe` twice, `db-postgres` `isDatabaseFailure`, `email-resend`,
  `jobs-inline` `isOutage`) and `errors-sentry`'s `isReportable` is `countsAsFailure` under another
  name. The two `SENSITIVE_KEY` patterns differ (`errors-sentry` anchors every word and has
  `session`; `observability-otel` matches inside keys and has `display_name`, `payload`, `reason`).
  `Outcome<T>` is in `auth-neon`'s `auth.ts` and `admin.ts`; `requireReason` in `suspend-user.ts` and
  `staff-billing.ts`. The day constant is three times in `application` (`staff-billing.ts`,
  `lifecycle.ts`, `members.ts`) and once in `domain` (`purgeAt`). Inline email normalisation is in
  `application` `rbac/staff.ts` and `tenancy/members.ts`, and in `guards` `authLimit`.
- H-8 is partly fixable as worded. `resend` 6.32.1 takes `signal` in its request options. `stripe`
  23.0.0's `RequestOptions` has **no** `signal`, so the deadline reaches the request through the
  client's HTTP layer instead (an `AsyncLocalStorage` read by a fetch-based `httpClient`).
  `@neondatabase/auth` 0.6.0-beta types accept `fetchOptions: { signal }`, but its server client
  drops `fetchOptions` before calling `fetch`: the signal is passed (and tested) and the gap is a
  Deferred item until the SDK forwards it.
- H-6 is partly stale for `db-postgres`: no drizzle type is in any signature; the report only carries
  a bare `import "drizzle-orm/postgres-js"` because `ConnectionOptions` sits in `connection.ts`.
  `auth-neon` (`Auth.neon: () => NeonAuth`, `sessionMiddleware` on `NextRequest`), `billing-stripe`
  (`StripeClient`) and `email-resend` (`ResendClient` through `ResendEmailOptions.client`) hold.
- H-10: `@jairus/application/shared` is documented as public on purpose (plugin use cases call
  `requireStaffPermission` and `recordStaffAudit`), so it is narrowed, not removed; the root barrel
  stops re-exporting it. Unused `domain` values: `AUTH_APPS`, `isAuthApp`, `ORG_ACTIONS`,
  `isInvitationExpired`, `userMessage`, `userStatus`. The last two are kept: they are documented for
  the apps' error pages and the admin console, which are not built yet.
- H-13 holds; the two opt-in live suites (`vitest.neon.config.ts`, `vitest.db.config.ts`) also read
  `apps/cli/.env.local`, but only to load credentials, not to assert anything, so they stay.
- H-1 holds. `stripeCustomerId` is persisted: columns `app.subscription.stripe_customer_id` and
  `app.billing_customer.stripe_customer_id` (primary key), created by `0000_tables.sql`.
- The apps (`apps/portal`, `apps/admin`, `apps/cli`) import nothing from the core yet (their
  composition roots are `export {}`), and `plugins/` holds only a README, so no rename reaches them.

**Design:**
- **Provider helpers live in `infra-kit`** (the providers' shared toolkit; it imports only
  `@jairus/domain`): `isOutage` beside `countsAsFailure`, and a new `isSensitiveKey` (one pattern, the
  union of both, tested key by key). `errors-sentry` and `observability-otel` start importing
  `infra-kit`, which their boundary already allows.
- **Core helpers live in `domain` or in `application/src/shared`:** `addDays` in `domain`
  (`shared/value-objects.ts`, beside `normalizeEmail`); `requireReason` and `MAX_REASON_LENGTH` in
  `application/src/shared/reason.ts`, not exported from `/shared`.
- **Deadlines cancel:** `withTimeout`'s signal reaches the request in every provider that has an SDK.
- **No vendor type in a provider's API:** test seams become internal functions (`billingOn`,
  `emailOn`) that the entry point does not export; `auth-neon` keeps its SDK instance and call runner
  in a registry keyed by the `Auth` object (`src/internal.ts`), so `Auth` is `{ authPort,
  routeHandler }`; `sessionMiddleware` is typed on the web `Request` and `Response`.
- **Public APIs shrink to what products use;** tests import internals from their modules.
- **Vendor-neutral core names:** `billingCustomerId`, `setAdminAccess(userId, granted)`, a `priceEnv`
  rule that asks only for an environment-variable name. **The database columns keep their name**
  (`stripe_customer_id`): `migrate.test.ts` refuses a rename in a core migration until a major release
  (`CONTRACT_MIGRATIONS`), and committed migrations are never edited. Drizzle maps the new property
  to the old column; the column rename is a Deferred item in `db-postgres`.
- **Changesets** use the fixed `@jairus/*` group; a breaking change is a `minor` with "**breaking**"
  in the text (pre-1.0, as in `lean-core-packages.md`).
- **API reports** have no write mode: `pnpm build:packages` regenerates every `api/*.d.ts`;
  `pnpm api:check` passes once the regenerated reports are staged.

### File map

| Action | Path | Responsibility | Task |
|---|---|---|---|
| Modify | `packages/infra/infra-kit/src/circuit-breaker.ts` | `isOutage`; `countsAsFailure` built on it | 5 |
| Create | `packages/infra/infra-kit/src/redaction.ts` | `isSensitiveKey` | 5 |
| Modify | `packages/infra/{auth-neon,billing-stripe,db-postgres,email-resend,jobs-inline,errors-sentry,observability-otel}/src/*` | use the shared helpers; one `Outcome<T>` | 5 |
| Modify | `packages/domain/src/shared/value-objects.ts`, `tenancy/entities.ts` | `addDays` | 6 |
| Create | `packages/application/src/shared/reason.ts` (+ test) | `requireReason`, `MAX_REASON_LENGTH` | 6 |
| Modify | `packages/application/src/{billing,identity,rbac,tenancy}/*`, `packages/guards/src/guards.ts` | shared helpers, `normalizeEmail` | 6 |
| Modify | `packages/infra/{billing-stripe,email-resend,auth-neon}/src/*` | the deadline's signal reaches the request | 7 |
| Modify | `packages/config/src/product-check.test.ts`, `branding/src/branding.test.ts` | no reads outside the package | 8 |
| Create | `dev-tools/tools/test/product-env.test.ts` | the sample product's price variables in `.env.example` and `turbo.json` | 8 |
| Create | `packages/infra/auth-neon/src/internal.ts`, `packages/infra/db-postgres/src/connection-options.ts` | internals off the public types | 9 |
| Modify | `packages/infra/{auth-neon,billing-stripe,email-resend,db-postgres}/src/*` | no vendor type in the API | 9 |
| Create | `packages/infra/auth-neon/src/webhook-translate.ts`, `packages/{application,domain}/src/public-api.test.ts` | narrowed entries, proven at runtime | 10 |
| Modify | entry points of `application`, `domain`, `branding`, `billing-stripe`, `errors-sentry`, `observability-otel`, `auth-neon` | narrowed public API | 10 |
| Modify | `domain`, `application`, `branding`, `testing`, `db-postgres`, `billing-stripe`, `auth-neon` | vendor-neutral names | 11 |
| Modify | every touched README; `.changeset/*.md` (new, one per task 5, 6, 7, 9, 10, 11) | docs and versioning | 5–11 |
| Modify | `dev-tools/decisions/open-items.md` | register | 7, 11, 12 |

Every task runs from the repository root and ends staged, never committed.

### Task 5: One copy of each provider helper, in `infra-kit` (H-7, providers)

**Files:**
- Modify: `packages/infra/infra-kit/src/circuit-breaker.ts`, `src/index.ts`, `src/infra-kit.test.ts`, `README.md`
- Create: `packages/infra/infra-kit/src/redaction.ts`
- Modify: `packages/infra/auth-neon/src/{errors,auth,admin}.ts`, `README.md`
- Modify: `packages/infra/billing-stripe/src/billing.ts`, `README.md`
- Modify: `packages/infra/db-postgres/src/{errors,unit-of-work,errors.test,unit-of-work.test}.ts`, `README.md`
- Modify: `packages/infra/email-resend/src/email.ts`, `README.md`
- Modify: `packages/infra/jobs-inline/src/jobs.ts`, `README.md`
- Modify: `packages/infra/errors-sentry/src/{errors,scrub,index,errors.test}.ts`, `package.json`, `README.md`
- Modify: `packages/infra/observability-otel/src/observability.ts`, `package.json`, `README.md`
- Modify: `packages/infra/README.md`, `pnpm-lock.yaml` (by `pnpm install`)
- Create: `.changeset/provider-shared-helpers.md`

**Interfaces:**
- Produces (`@jairus/infra-kit`): `isOutage(error: unknown): boolean` (true for `TimeoutError` and
  `UnavailableError` only); `isSensitiveKey(key: string): boolean`. `countsAsFailure` keeps its
  behaviour.
- Removes: `@jairus/errors-sentry` export `isReportable` (use `countsAsFailure`); the module-level
  copies `isOutage` (auth-neon, jobs-inline), `isDatabaseFailure` (db-postgres), both `SENSITIVE_KEY`
  constants, the second `Outcome<T>`.
- Produces (internal to `auth-neon`): `export type Outcome<T>` in `src/errors.ts`.

- [ ] **Step 1: Write the failing tests** — in `packages/infra/infra-kit/src/infra-kit.test.ts`,
  change the import to `import { circuitBreaker, countsAsFailure, isOutage, isSensitiveKey, lazy, retry, withTimeout } from "."`
  and append:

```ts
describe("isOutage", () => {
  it("is true only for timeouts and unavailability; never for bugs or expected domain errors", () => {
    expect(isOutage(new TimeoutError())).toBe(true)
    expect(isOutage(new UnavailableError())).toBe(true)
    expect(isOutage(new Error("bug"))).toBe(false)
    expect(isOutage(new ValidationError("x"))).toBe(false)
    expect(isOutage("thrown string")).toBe(false)
  })
})

describe("isSensitiveKey", () => {
  it.each([
    "email", "userEmail", "e-mail", "token", "sessionToken", "secret", "clientSecret", "password", "newPassword",
    "passwd", "authorization", "cookie", "payload", "reason", "banReason", "address", "ipAddress", "phone", "otp",
    "url", "resetUrl", "name", "username", "userName", "full_name", "displayName", "session", "sessionId", "code",
  ])("drops %s", (key) => {
    expect(isSensitiveKey(key)).toBe(true)
  })

  it.each(["orgId", "userId", "errorCode", "jobName", "job", "route", "method", "template", "idempotencyKey", "count", "status"])(
    "keeps %s",
    (key) => {
      expect(isSensitiveKey(key)).toBe(false)
    },
  )
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/infra-kit exec vitest run src/infra-kit.test.ts`
Expected: FAIL — `isOutage is not a function` / `isSensitiveKey is not a function`.

- [ ] **Step 3: Implement in `infra-kit`**
  - `src/circuit-breaker.ts`: replace the `countsAsFailure` declaration with

```ts
/** A provider outage: the call timed out, or the provider was unreachable or failing. Providers whose
 *  breaker must not count their own bugs pass this as `isFailure`. */
export const isOutage = (error: unknown): boolean => error instanceof TimeoutError || error instanceof UnavailableError

export const countsAsFailure = (error: unknown): boolean => isOutage(error) || !(error instanceof DomainError)
```

  - Create `src/redaction.ts`:

```ts
/**
 * Keys whose values are personal data or secrets: dropped from logs and error reports. Unanchored
 * words match inside a key (`userEmail`, `resetToken`, `ipAddress`); anchored ones only the whole
 * key, so harmless keys such as `errorCode` and `jobName` survive.
 */
const SENSITIVE_KEY =
  /e-?mail|token|secret|passw(or)?d|authorization|cookie|payload|reason|address|phone|otp|url$|^(user_?|full_?|display_?)?name$|^session(_?id)?$|^code$/i

export const isSensitiveKey = (key: string): boolean => SENSITIVE_KEY.test(key)
```

  - `src/index.ts`:

```ts
// Runtime resilience for every provider (lazy clients, deadlines, circuit breaking, retries) and the
// rules providers share (what an outage is, which keys are sensitive).
export * from "./circuit-breaker"
export * from "./lazy"
export * from "./redaction"
export * from "./retry"
export * from "./timeout"
```

- [ ] **Step 4: Run the `infra-kit` tests and see them pass**

Run: `pnpm --filter @jairus/infra-kit test`
Expected: PASS, coverage 100%.

- [ ] **Step 5: Replace the provider copies**
  - `auth-neon/src/errors.ts`: after `interface ProviderError`, add

```ts
/** What every SDK call resolves to: data, or the SDK's error as a value. */
export type Outcome<T> = { data: T | null; error: ProviderError | null }
```

  - `auth-neon/src/auth.ts`: delete `type Outcome<T> = …` and the line
    `const isOutage = (error: unknown) => error instanceof TimeoutError || error instanceof UnavailableError`;
    remove `TimeoutError` from the `@jairus/domain` import; the imports become
    `import { circuitBreaker, isOutage, lazy, withTimeout } from "@jairus/infra-kit"` and
    `import { isUnavailable, toAuthError, type Outcome } from "./errors"`.
  - `auth-neon/src/admin.ts`: delete `type Outcome<T> = …`; the import becomes
    `import { toAuthError, type Outcome } from "./errors"`.
  - `billing-stripe/src/billing.ts`: import `isOutage` from `@jairus/infra-kit`; remove `TimeoutError`
    from the `@jairus/domain` import; in `translate` the first line becomes
    `if (isOutage(error)) return error`; the breaker becomes
    `const breaker = circuitBreaker({ name: "stripe", isFailure: isOutage })`.
  - `db-postgres/src/errors.ts`: delete `isDatabaseFailure` and its comment.
    `src/unit-of-work.ts`: `import { circuitBreaker, isOutage, type CircuitBreaker } from "@jairus/infra-kit"`,
    `import { toDomainError } from "./errors"`, and
    `const breaker = options.breaker ?? circuitBreaker({ name: options.name, isFailure: isOutage })`.
    `src/errors.test.ts`: remove `isDatabaseFailure` from the import and delete the
    `describe("isDatabaseFailure", …)` block (the predicate is tested in `infra-kit`).
    `src/unit-of-work.test.ts`: replace `import { isDatabaseFailure } from "./errors"` with nothing and
    `import { circuitBreaker } from "@jairus/infra-kit"` with `import { circuitBreaker, isOutage } from "@jairus/infra-kit"`;
    `isFailure: isDatabaseFailure` becomes `isFailure: isOutage`.
  - `email-resend/src/email.ts`: `import { circuitBreaker, isOutage, lazy, withTimeout } from "@jairus/infra-kit"`;
    `const breaker = circuitBreaker({ name: "resend", isFailure: isOutage })`.
  - `jobs-inline/src/jobs.ts`: delete the local `isOutage`; the imports become
    `import type { ErrorReporterPort, JobName, JobPayloads, JobsPort, LoggerPort } from "@jairus/domain"` and
    `import { isOutage, retry, type RetryOptions } from "@jairus/infra-kit"`.
  - `errors-sentry/package.json` and `observability-otel/package.json`: add
    `"@jairus/infra-kit": "workspace:*"` to `dependencies` (alphabetical, after `@jairus/domain`), then run `pnpm install`.
  - `errors-sentry/src/errors.ts`: delete `isReportable` and its comment; the imports become
    `import type { ErrorReporterPort, LoggerPort } from "@jairus/domain"` and
    `import { countsAsFailure } from "@jairus/infra-kit"`; in `capture`,
    `if (!isReportable(error)) return` becomes `if (!countsAsFailure(error)) return`.
    `src/index.ts`: remove `isReportable,` from the export list.
  - `errors-sentry/src/scrub.ts`: delete the `SENSITIVE_KEY` constant and its comment; add
    `import { isSensitiveKey } from "@jairus/infra-kit"` under the header comment; in `scrubRecord`,
    `if (SENSITIVE_KEY.test(key)) continue` becomes `if (isSensitiveKey(key)) continue`.
  - `errors-sentry/src/errors.test.ts`: the import becomes
    `import { createErrorReporter, createRequestErrorHandler, registerErrors, resetErrors } from "./errors"`;
    delete the `describe("isReportable", …)` block and add, after the `const logger = …` helper:

```ts
describe("what is reported", () => {
  it("skips expected domain failures; reports outages, bugs and thrown non-errors", () => {
    const log = logger()
    const reporter = createErrorReporter({ logger: log })
    reporter.capture(new ValidationError("x"))
    reporter.capture(new ForbiddenError())
    expect(log.error).not.toHaveBeenCalled()
    for (const error of [new TimeoutError(), new UnavailableError(), new TypeError("bug"), "thrown string"]) reporter.capture(error)
    expect(log.error).toHaveBeenCalledTimes(4)
  })
})
```

  - `observability-otel/src/observability.ts`: delete the `SENSITIVE_KEY` constant; add
    `import { isSensitiveKey } from "@jairus/infra-kit"` after the `@jairus/domain` import; in
    `redact`, `SENSITIVE_KEY.test(key)` becomes `isSensitiveKey(key)`.

- [ ] **Step 6: Prove no copy is left**

```bash
grep -rnE "instanceof TimeoutError [|][|] (e|error) instanceof UnavailableError" packages/infra --include=*.ts --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=infra-kit
grep -rnE "SENSITIVE_KEY|isReportable|isDatabaseFailure|type Outcome<" packages --include=*.ts --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=api
```

Expected: the first prints nothing; the second prints only `infra-kit/src/redaction.ts` (`SENSITIVE_KEY`)
and `auth-neon/src/errors.ts` (`Outcome`).

- [ ] **Step 7: Test, lint, type-check every touched package**

```bash
pnpm --filter @jairus/infra-kit --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/db-postgres --filter @jairus/email-resend --filter @jairus/jobs-inline --filter @jairus/errors-sentry --filter @jairus/observability-otel test
pnpm --filter @jairus/infra-kit --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/db-postgres --filter @jairus/email-resend --filter @jairus/jobs-inline --filter @jairus/errors-sentry --filter @jairus/observability-otel lint
pnpm --filter @jairus/infra-kit --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/db-postgres --filter @jairus/email-resend --filter @jairus/jobs-inline --filter @jairus/errors-sentry --filter @jairus/observability-otel type-check
pnpm check:architecture
```

Expected: all pass, coverage ≥ 90% in each package.

- [ ] **Step 8: READMEs**
  - `infra-kit/README.md`: header test count from Step 4's output. *Purpose*, first sentence:
    "The runtime-resilience primitives every provider uses, so a slow or failing vendor fails **fast
    and contained** instead of stalling requests (lazy construction, deadlines, circuit breaking,
    retries), and the rules every provider shares: what an outage is (`isOutage`) and which log or
    report keys are sensitive (`isSensitiveKey`)." *Where things go*: `index.ts` "re-exports the five
    modules below"; `circuit-breaker.ts` "circuitBreaker(), isOutage and countsAsFailure (the shared
    outage tests)"; new line `redaction.ts  isSensitiveKey (the shared sensitive-key rule)`.
    *Boundaries*, **Imported by**: "providers: `auth-neon`, `billing-stripe`, `db-postgres`,
    `email-resend`, `errors-sentry`, `jobs-inline`, `observability-otel`. Also allowed: …" (the
    rest unchanged; `rate-limit-memory` neither declares nor imports it). *Public API* table: add
    `| isOutage | (error) => boolean | TimeoutError or UnavailableError only: a provider whose breaker must not count its own bugs passes it as isFailure, and jobs retry only these. |`
    and `| isSensitiveKey | (key) => boolean | The keys dropped from logs (observability-otel) and error reports (errors-sentry): personal data and secrets, matched inside keys, with name, session and code matched whole so errorCode and jobName survive. |`.
    *Maintenance*: add `| A key that must never be logged or reported | SENSITIVE_KEY in src/redaction.ts and the isSensitiveKey test table; both packages follow |`.
  - `packages/infra/README.md` rule "Do not reimplement `infra-kit`": "Use `isOutage`,
    `countsAsFailure`, `isSensitiveKey` and the primitives instead of local copies."
  - `auth-neon/README.md`: "Uses from `@jairus/infra-kit`: `lazy`, `withTimeout`, `circuitBreaker`,
    `isOutage`."; delete the pitfall "`Outcome<T>` is declared twice …"; header test count.
  - `billing-stripe/README.md`, `email-resend/README.md`: add `isOutage` to "Uses from
    `@jairus/infra-kit`".
  - `db-postgres/README.md`: *Where things go* `errors.ts` "SQLSTATE → domain error (the breaker
    counts `isOutage` from infra-kit)"; "Uses from `@jairus/infra-kit`: `lazy`, `circuitBreaker`,
    `isOutage`."
  - `jobs-inline/README.md`: "Uses from `@jairus/infra-kit`: `retry`, `isOutage`."; delete the
    pitfall "The outage test (`isOutage` in `jobs.ts`) duplicates …".
  - `errors-sentry/README.md`: delete the paragraph "`isReportable` repeats `infra-kit`'s
    `countsAsFailure` …"; add under *Boundaries* "Uses from `@jairus/infra-kit`: `countsAsFailure`,
    `isSensitiveKey`."; *Where things go*: `errors.ts` "registerErrors (SDK init),
    createErrorReporter, createRequestErrorHandler", `scrub.ts` "the scrubber: SECRETS, scrubText,
    scrubRecord (keys through isSensitiveKey), scrubEvent"; *Public API* row becomes
    `| scrubEvent, scrubText | the rules below, exported for tests |`; *Behaviour* "**What is
    reported** (`countsAsFailure` from `@jairus/infra-kit`)"; *Rules* "(`countsAsFailure`)"; *How to
    extend*: "**A new sensitive field or token shape:** a key goes in `isSensitiveKey`
    (`@jairus/infra-kit`, both packages follow); a token shape in `SECRETS` in `src/scrub.ts`; each
    with a test case."; "report only what `countsAsFailure` accepts"; *Testing* "`isReportable`" →
    "what is reported"; *Maintenance* rows: `| A new sensitive field or token shape | isSensitiveKey in @jairus/infra-kit (keys) or SECRETS in src/scrub.ts (token shapes), with a test case |`
    and `| A new domain error class | nothing here if it extends DomainError; an outage class goes in isOutage (@jairus/infra-kit) |`.
  - `observability-otel/README.md`: *Where things go* "A new data rule goes in `observability.ts`
    next to `ID_KEYS`; sensitive keys are `isSensitiveKey` in `@jairus/infra-kit`"; *Boundaries*
    "declared: `@jairus/domain`, `@jairus/infra-kit`"; "Not public: `ID_KEYS`, `SENSITIVE_VALUE`";
    *How to extend* "**A new sensitive key:** `isSensitiveKey` in `@jairus/infra-kit` (errors-sentry
    follows); **a new sensitive value shape:** `SENSITIVE_VALUE`, with a `redact` test";
    *Maintenance* row `| A sensitive-key pattern | isSensitiveKey in @jairus/infra-kit (one copy for both packages); a token pattern: SENSITIVE_VALUE here and SECRETS in errors-sentry |`.

- [ ] **Step 9: Changeset** — `.changeset/provider-shared-helpers.md`:

```md
---
"@jairus/infra-kit": minor
"@jairus/errors-sentry": minor
"@jairus/auth-neon": patch
"@jairus/billing-stripe": patch
"@jairus/db-postgres": patch
"@jairus/email-resend": patch
"@jairus/jobs-inline": patch
"@jairus/observability-otel": patch
---

One copy of each provider rule, in `@jairus/infra-kit`.

- `@jairus/infra-kit`: new `isOutage(error)` (a timeout or an unavailable provider) and `isSensitiveKey(key)` (the keys dropped from logs and error reports).
- `@jairus/errors-sentry`: **breaking** — `isReportable` is removed; it was `countsAsFailure` from `@jairus/infra-kit`. Error-report tags and extras now drop the same keys as the logs, including `payload`, `reason`, `displayName` and keys containing `email` or `address`.
- `@jairus/observability-otel`: log context also drops `session` and `sessionId`.
- The other providers use `isOutage` instead of their own copies; behaviour unchanged.
```

- [ ] **Step 10: Reports, repo map, stage**

```bash
pnpm build:packages
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (`infra-kit`, `errors-sentry` and `auth-neon` reports changed and are staged).

### Task 6: One copy of each core helper, in `domain` and `application` (H-7, core)

**Files:**
- Modify: `packages/domain/src/shared/value-objects.ts`, `src/shared/shared.test.ts`, `src/tenancy/entities.ts`, `README.md`
- Create: `packages/application/src/shared/reason.ts`, `src/shared/reason.test.ts`
- Modify: `packages/application/src/identity/{suspend-user,index}.ts`, `src/billing/staff-billing.ts`, `src/tenancy/{lifecycle,members}.ts`, `src/rbac/staff.ts`, `README.md`
- Modify: `packages/guards/src/guards.ts`
- Create: `.changeset/core-shared-helpers.md`

**Interfaces:**
- Produces (`@jairus/domain`): `addDays(date: Date, days: number): Date` (fixed 24-hour days;
  negative goes back).
- Produces (internal to `@jairus/application`): `src/shared/reason.ts` → `MAX_REASON_LENGTH = 200`,
  `requireReason(raw: string): string`. `MAX_REASON_LENGTH` stays public through
  `@jairus/application/identity`.

- [ ] **Step 1: Write the failing tests**
  - `packages/domain/src/shared/shared.test.ts`: add `addDays` to the import from `"."` and append

```ts
describe("addDays", () => {
  it("adds whole 24-hour days, and goes back with a negative count", () => {
    const at = new Date("2030-01-01T12:00:00Z")
    expect(addDays(at, 7).toISOString()).toBe("2030-01-08T12:00:00.000Z")
    expect(addDays(at, -1).toISOString()).toBe("2029-12-31T12:00:00.000Z")
  })
})
```

  - Create `packages/application/src/shared/reason.test.ts`:

```ts
import { ValidationError } from "@jairus/domain"
import { describe, expect, it } from "vitest"
import { MAX_REASON_LENGTH, requireReason } from "./reason"

describe("requireReason", () => {
  it("trims, and refuses blank or over-long reasons", () => {
    expect(requireReason("  spam  ")).toBe("spam")
    expect(() => requireReason("   ")).toThrow(ValidationError)
    expect(() => requireReason("x".repeat(MAX_REASON_LENGTH + 1))).toThrow(/up to 200 characters/)
    expect(requireReason("x".repeat(MAX_REASON_LENGTH))).toHaveLength(MAX_REASON_LENGTH)
  })
})
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/domain exec vitest run src/shared/shared.test.ts
pnpm --filter @jairus/application exec vitest run src/shared/reason.test.ts
```

Expected: FAIL — `addDays is not a function`; `Failed to load url ./reason`.

- [ ] **Step 3: Implement**
  - `packages/domain/src/shared/value-objects.ts`, append:

```ts
const DAY_MS = 86_400_000

/** `days` whole days after `date` (negative: before). A day is a fixed 24 hours, which is what every
 *  policy counted in days means (invitations, grace periods, retention, overrides). */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}
```

  - `packages/domain/src/tenancy/entities.ts`: the first line becomes `import { addDays, type Id } from "../shared"`;
    `purgeAt` returns `addDays(deletedAt, graceDays)`.
  - Create `packages/application/src/shared/reason.ts`:

```ts
import { ValidationError } from "@jairus/domain"

/** The longest reason staff may give for a suspension or a plan override. */
export const MAX_REASON_LENGTH = 200

/** A staff action's reason, trimmed; refused when blank or too long. */
export function requireReason(raw: string): string {
  const reason = raw.trim()
  if (!reason || reason.length > MAX_REASON_LENGTH) throw new ValidationError(`Give a reason (up to ${MAX_REASON_LENGTH} characters)`)
  return reason
}
```

  - `src/identity/suspend-user.ts`: delete `export const MAX_REASON_LENGTH = 200` and the local
    `requireReason`; add `import { requireReason } from "../shared/reason"`.
  - `src/identity/index.ts`: append `export { MAX_REASON_LENGTH } from "../shared/reason"`.
  - `src/billing/staff-billing.ts`: delete `const DAY = 86_400_000` and the local `requireReason`;
    add `addDays` to the `@jairus/domain` import and `import { requireReason } from "../shared/reason"`;
    `const expiresAt = input.days === null ? null : addDays(deps.clock.now(), input.days)`.
  - `src/tenancy/lifecycle.ts`: delete `const DAY = 86_400_000`; add `addDays` to the
    `@jairus/domain` import; in `makeRunMaintenance`:

```ts
    const now = deps.clock.now()
    const ids = await deps.admin.transaction((tx) => tx.orgs.listPurgeable(addDays(now, -deps.policy.deleteGraceDays)))
```

    and `tx.audit.purgeBefore(addDays(now, -opts.auditRetentionDays))`.
  - `src/tenancy/members.ts`: add `addDays` to the `@jairus/domain` import;
    `const expiresAt = addDays(deps.clock.now(), deps.policy.invitationTtlDays)`; the member check becomes
    `if ((await repos.orgs.listMembers(orgId)).some((m) => normalizeEmail(m.email ?? "") === email)) {`.
  - `src/rbac/staff.ts`: add `normalizeEmail` to the `@jairus/domain` import;
    `const email = normalizeEmail(input.email)`.
  - `packages/guards/src/guards.ts`: add `normalizeEmail` to the `@jairus/domain` import; in
    `authLimit`, `hash(input.email.trim().toLowerCase())` becomes `hash(normalizeEmail(input.email))`.

- [ ] **Step 4: Prove no copy is left**

```bash
grep -rnE "86_400_000|function requireReason|email\??\.(trim\(\)\.)?toLowerCase\(\)" packages/domain/src packages/application/src packages/guards/src --include=*.ts --exclude=*.test.ts
```

Expected: only `packages/domain/src/shared/value-objects.ts` (`DAY_MS`, and `normalizeEmail`'s own
body) and `packages/application/src/shared/reason.ts` (`requireReason`).

- [ ] **Step 5: Test, lint, type-check**

```bash
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/guards test
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/guards lint
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/guards type-check
```

Expected: PASS, coverage ≥ 90%.

- [ ] **Step 6: READMEs** — `packages/domain/README.md`: *Public API* row `@jairus/domain/shared`
  adds `addDays` after `normalizeEmail`; *Testing* list adds `addDays`; header test count.
  `packages/application/README.md`: *Where things go*, under `shared/`, add
  `│   │   ├── reason.ts                 requireReason(), MAX_REASON_LENGTH: staff reasons (+ reason.test.ts); not exported from /shared`;
  header test count.

- [ ] **Step 7: Changeset** — `.changeset/core-shared-helpers.md`:

```md
---
"@jairus/domain": minor
"@jairus/application": patch
"@jairus/guards": patch
---

`@jairus/domain` adds `addDays(date, days)`, the one day arithmetic of every policy counted in days. `@jairus/application` and `@jairus/guards` use it, one `requireReason`, and `normalizeEmail` instead of their own copies; behaviour unchanged.
```

- [ ] **Step 8: Reports, repo map, stage**

```bash
pnpm build:packages
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.`

### Task 7: Deadlines cancel the request (H-8)

**Files:**
- Modify: `packages/infra/email-resend/src/email.ts`, `src/email.test.ts`, `README.md`
- Modify: `packages/infra/billing-stripe/src/billing.ts`, `src/billing.test.ts`, `README.md`
- Modify: `packages/infra/auth-neon/src/{auth,admin,auth.test}.ts`, `README.md`
- Modify: `dev-tools/decisions/open-items.md` (generated by `pnpm docs:open-items`)
- Create: `.changeset/deadlines-cancel-requests.md`

**Interfaces:**
- Consumes: `withTimeout(fn: (signal: AbortSignal) => Promise<T>, ms, label)` (`infra-kit`, unchanged).
- Produces: `auth-neon` internal `export type SdkCall<T> = (signal: AbortSignal) => Promise<Outcome<T>>`
  in `src/auth.ts`; `Auth.call` takes an `SdkCall<T>`.

- [ ] **Step 1: Write the failing tests**
  - `email-resend/src/email.test.ts`: in "sends subject, HTML and text …", the expected request
    options become `{ idempotencyKey: "evt_1", signal: expect.any(AbortSignal) }`. Append inside
    `describe("createResendEmail", …)`:

```ts
  it("passes the deadline's signal to the SDK, and aborts it when the deadline passes", async () => {
    const { port, client } = setup((() => new Promise(() => {})) as never, 10)
    await expect(port.send(messages[0]!)).rejects.toBeInstanceOf(TimeoutError)
    const [, requestOptions] = client.emails.send.mock.calls[0]! as unknown as [unknown, { idempotencyKey: string; signal: AbortSignal }]
    expect(requestOptions).toEqual({ idempotencyKey: "evt_1", signal: expect.any(AbortSignal) })
    expect(requestOptions.signal.aborted).toBe(true)
  })
```

    In "the real Resend SDK sends the key as the Idempotency-Key header", record the signal: the
    array type gains `signal: AbortSignal | null | undefined`, the stub pushes `signal: init.signal`,
    and add `expect(requests[0]!.signal).toBeInstanceOf(AbortSignal)`.
  - `billing-stripe/src/billing.test.ts`, inside `describe("resilience", …)`:

```ts
  it("aborts the HTTP request when the deadline passes (the request receives the deadline's signal)", async () => {
    const signals: AbortSignal[] = []
    vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
      const signal = init.signal!
      signals.push(signal)
      return new Promise<Response>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))
    })
    try {
      const billing = createStripeBilling({ secretKey: "sk_test_unused", prices, timeoutMs: 50 })
      await expect(billing.createCustomer({ orgId: "o", email: "e@x.test", idempotencyKey: "k" })).rejects.toBeInstanceOf(TimeoutError)
      expect(signals.length).toBeGreaterThan(0)
      expect(signals[0]!.aborted).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })
```

  - `auth-neon/src/auth.test.ts`, inside `describe("createAuth", …)`:

```ts
  it("passes the deadline's signal to the SDK call, and aborts it when the deadline passes", async () => {
    const { authPort } = createAuth({ ...options, timeoutMs: 10 })
    sdk.instance.updateUser.mockReturnValueOnce(new Promise(() => {}) as never)
    expect(await authPort.updateName("x")).toEqual({ ok: false, error: "unavailable" })
    const [args] = sdk.instance.updateUser.mock.calls[0] as unknown as [{ name: string; fetchOptions: { signal: AbortSignal } }]
    expect(args).toEqual({ name: "x", fetchOptions: { signal: expect.any(AbortSignal) } })
    expect(args.fetchOptions.signal.aborted).toBe(true)
  })
```

    and add `fetchOptions: { signal: expect.any(AbortSignal) }` to the four exact expectations:
    `signIn.social` (social sign-in test), `changePassword`, `admin.createUser` and `admin.banUser`;
    in the admin test add
    `expect(sdk.instance.admin.setRole).toHaveBeenCalledWith({ userId: "u9", role: "admin", fetchOptions: { signal: expect.any(AbortSignal) } })`.

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/email-resend --filter @jairus/billing-stripe --filter @jairus/auth-neon exec vitest run
```

Expected: FAIL — email: request options lack `signal`; Stripe: `signals.length` is 0 (the SDK's Node
HTTP client never calls `fetch`); auth-neon: the SDK received no `fetchOptions`.

- [ ] **Step 3: Implement `email-resend`** — in `send`, the call becomes

```ts
          result = await withTimeout(
            (signal) =>
              client().emails.send(
                { from: options.from, to: message.to, subject, html, text },
                { idempotencyKey: message.idempotencyKey, signal },
              ),
            timeoutMs,
            `resend ${message.template}`,
          )
```

- [ ] **Step 4: Implement `billing-stripe`** — Stripe's request options take no signal, so the
  deadline reaches the request through the client's HTTP layer. In `src/billing.ts`:
  - first import: `import { AsyncLocalStorage } from "node:async_hooks"`.
  - after `const isMissing = …`:

```ts
/** The deadline signal of the Stripe call in progress. Stripe's request options take no signal, so
 *  the client's HTTP layer reads it here and aborts the request with it. */
const deadline = new AsyncLocalStorage<AbortSignal>()

const fetchWithDeadline: typeof fetch = (input, init) => {
  const signals = [init?.signal, deadline.getStore()].filter((s): s is AbortSignal => s instanceof AbortSignal)
  return globalThis.fetch(input, { ...init, signal: signals.length > 1 ? AbortSignal.any(signals) : signals[0] })
}
```

  - the client options gain `httpClient: Stripe.createFetchHttpClient(fetchWithDeadline),` after `appInfo`.
  - in `call`: `return await withTimeout((signal) => deadline.run(signal, fn), timeoutMs, \`stripe ${label}\`)`.

- [ ] **Step 5: Implement `auth-neon`** — `src/auth.ts` becomes (only the header comment, the
  `SdkCall` type, `Auth.call`, `call`, `run`, `signedIn` and the SDK calls change):

```ts
// AuthPort over Neon Managed Better Auth (`createNeonAuth`). One instance per app, built lazily on
// first use, so importing this package never validates config or touches the network.
//
// Every SDK call runs with a deadline and behind a circuit breaker. The SDK returns errors as values;
// only transport failures (unreachable, 5xx, timeouts) count toward the breaker. A wrong password is
// a healthy answer, and an unexpected exception (a bug) is rethrown, never reported as an outage.
// Each call passes the deadline's signal in `fetchOptions`, so the SDK can cancel the request.
import {
  err,
  ok,
  UnavailableError,
  type AuthError,
  type AuthIdentity,
  type AuthPort,
  type LoggerPort,
  type Result,
} from "@jairus/domain"
import { circuitBreaker, isOutage, lazy, withTimeout } from "@jairus/infra-kit"
import { createNeonAuth, type NeonAuth } from "@neondatabase/auth/next/server"
import { isUnavailable, toAuthError, type Outcome } from "./errors"
import { toNeonLogger } from "./logger"

export interface AuthOptions {
  /** NEON_AUTH_BASE_URL: the branch's auth service. */
  baseUrl: string
  /** NEON_AUTH_COOKIE_SECRET: 32+ characters, a different value per app. */
  cookieSecret: string
  /** Portal "lax" (OAuth callbacks are cross-site navigations); admin "strict". */
  sameSite: "lax" | "strict"
  /** Seconds the SDK trusts its signed session cookie. Portal 300, admin 60. */
  sessionDataTtl: number
  logger: LoggerPort
  /** Per-call deadline in ms. Default 10 000. */
  timeoutMs?: number
}

/** An SDK call, given the deadline's abort signal. */
export type SdkCall<T> = (signal: AbortSignal) => Promise<Outcome<T>>

export interface Auth {
  authPort: AuthPort
  /** The app's `/api/auth/[...path]` handlers, limited to the paths `allow` accepts (else 404). */
  routeHandler(allow: (path: string) => boolean): Record<"GET" | "POST" | "PUT" | "DELETE" | "PATCH", RouteHandler>
  /** @internal the SDK instance, for /admin and /proxy of this package only. */
  readonly neon: () => NeonAuth
  /** @internal the guarded call runner, shared with /admin. */
  readonly call: <T>(label: string, fn: SdkCall<T>) => Promise<Outcome<T>>
}

type RouteHandler = (request: Request, context: { params: Promise<{ path: string[] }> }) => Promise<Response>

/** Portal: everything except the organization and admin plugins (off; tenancy and staff are ours). */
export const PORTAL_AUTH_ROUTES = (path: string) => !/^(organization|admin)(\/|$)/.test(path)

/** Admin: email sign-in, sign-out, session, password reset. No sign-up: staff come from createStaff. */
export const ADMIN_AUTH_ROUTES = (path: string) =>
  ["sign-in/email", "sign-out", "get-session", "request-password-reset", "reset-password"].includes(path) ||
  path.startsWith("reset-password/")

interface NeonUser {
  id: string
  email: string
  name: string
  emailVerified: boolean
  banned?: boolean | null
}

const toIdentity = (user: NeonUser): AuthIdentity => ({
  userId: user.id,
  email: user.email,
  name: user.name,
  emailVerified: user.emailVerified,
  banned: user.banned === true,
})

export function createAuth(options: AuthOptions): Auth {
  const neon = lazy(() =>
    createNeonAuth({
      baseUrl: options.baseUrl,
      cookies: { secret: options.cookieSecret, sameSite: options.sameSite, sessionDataTtl: options.sessionDataTtl },
      logger: toNeonLogger(options.logger),
      logLevel: "warn",
    }),
  )
  const breaker = circuitBreaker({ name: "neon-auth", isFailure: isOutage })
  const timeoutMs = options.timeoutMs ?? 10_000

  async function call<T>(label: string, fn: SdkCall<T>): Promise<Outcome<T>> {
    try {
      return await breaker.run(async () => {
        const outcome = await withTimeout(fn, timeoutMs, `neon-auth ${label}`)
        if (isUnavailable(outcome.error)) throw new UnavailableError()
        return outcome
      })
    } catch (error) {
      if (!isOutage(error)) throw error
      return { data: null, error: { status: 503, code: "NETWORK_ERROR", message: "unavailable" } }
    }
  }

  /** A call whose result is just success or an AuthError. */
  const run = async (label: string, fn: SdkCall<unknown>): Promise<Result<void, AuthError>> => {
    const { error } = await call(label, fn)
    return error ? err(toAuthError(error)) : ok(undefined)
  }

  const signedIn = async (label: string, fn: SdkCall<{ user: NeonUser }>): Promise<Result<AuthIdentity, AuthError>> => {
    const { data, error } = await call(label, fn)
    if (error || !data?.user) return err(toAuthError(error))
    return ok(toIdentity(data.user))
  }

  const authPort: AuthPort = {
    async getIdentity() {
      const { data, error } = await call("getSession", (signal) =>
        neon().getSession({ fetchOptions: { signal } }) as Promise<Outcome<{ user: NeonUser | null }>>,
      )
      // Unreachable is not "signed out": the guard must show an error, not a sign-in page.
      if (error && isUnavailable(error)) throw new UnavailableError("Sign-in is temporarily unavailable — try again shortly")
      return data?.user ? toIdentity(data.user) : null
    },
    signInWithEmail: ({ email, password }) =>
      signedIn("signIn", (signal) => neon().signIn.email({ email, password, fetchOptions: { signal } }) as Promise<Outcome<{ user: NeonUser }>>),
    signUpWithEmail: ({ name, email, password }) =>
      signedIn("signUp", (signal) => neon().signUp.email({ name, email, password, fetchOptions: { signal } }) as Promise<Outcome<{ user: NeonUser }>>),
    async startSocialSignIn({ provider, callbackUrl, errorCallbackUrl }) {
      const { data, error } = await call("signInSocial", (signal) =>
        neon().signIn.social({
          provider,
          callbackURL: callbackUrl,
          errorCallbackURL: errorCallbackUrl,
          disableRedirect: true,
          fetchOptions: { signal },
        }) as Promise<Outcome<{ url?: string }>>,
      )
      if (error || !data?.url) return err(toAuthError(error))
      return ok({ url: data.url })
    },
    async signOut() {
      await call("signOut", (signal) => neon().signOut({ fetchOptions: { signal } }) as Promise<Outcome<unknown>>)
    },
    async requestPasswordReset({ email, redirectTo }) {
      const result = await run("requestPasswordReset", (signal) =>
        neon().requestPasswordReset({ email, redirectTo, fetchOptions: { signal } }) as Promise<Outcome<unknown>>,
      )
      // Same answer for known and unknown emails; only a refused redirect or an outage is reported.
      if (!result.ok && !["invalid-redirect", "unavailable", "rate-limited"].includes(result.error)) return ok(undefined)
      return result
    },
    resetPassword: ({ token, newPassword }) =>
      run("resetPassword", (signal) => neon().resetPassword({ token, newPassword, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
    changePassword: ({ currentPassword, newPassword, revokeOtherSessions }) =>
      run("changePassword", (signal) =>
        neon().changePassword({ currentPassword, newPassword, revokeOtherSessions, fetchOptions: { signal } }) as Promise<Outcome<unknown>>,
      ),
    updateName: (name) => run("updateUser", (signal) => neon().updateUser({ name, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
    deleteOwnAccount: () => run("deleteUser", (signal) => neon().deleteUser({ fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
  }

  function routeHandler(allow: (path: string) => boolean) {
    const guard =
      (method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH"): RouteHandler =>
      async (request, context) => {
        const { path } = await context.params
        if (!allow(path.join("/"))) return new Response(null, { status: 404 })
        return neon().handler()[method](request, context)
      }
    return { GET: guard("GET"), POST: guard("POST"), PUT: guard("PUT"), DELETE: guard("DELETE"), PATCH: guard("PATCH") }
  }

  return { authPort, routeHandler, neon, call }
}
```

  `src/admin.ts` becomes:

```ts
// @jairus/auth-neon/admin — AuthAdminPort: Neon's admin API on the SIGNED-IN STAFF MEMBER's session
// (Neon role "admin"; anyone else gets 403, decision 0001 F11). Admin app only (lint).
import { err, ok, type AuthAdminPort, type AuthError, type Result } from "@jairus/domain"
import type { Auth, SdkCall } from "./auth"
import { toAuthError, type Outcome } from "./errors"

export function createAuthAdmin(auth: Auth): AuthAdminPort {
  const admin = () => auth.neon().admin
  const run = async (label: string, fn: SdkCall<unknown>): Promise<Result<void, AuthError>> => {
    const { error } = await auth.call(label, fn)
    return error ? err(toAuthError(error)) : ok(undefined)
  }
  return {
    async createUser({ email, name, password }) {
      const { data, error } = await auth.call("admin.createUser", (signal) =>
        admin().createUser({ email, name, password, role: "user", fetchOptions: { signal } }) as Promise<Outcome<{ user: { id: string } }>>,
      )
      if (error || !data?.user) return err(toAuthError(error))
      return ok({ userId: data.user.id })
    },
    deleteUser: (userId) => run("admin.removeUser", (signal) => admin().removeUser({ userId, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
    setProviderRole: (userId, role) =>
      run("admin.setRole", (signal) => admin().setRole({ userId, role, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
    ban: (userId, reason) =>
      run("admin.banUser", (signal) => admin().banUser({ userId, banReason: reason, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
    unban: (userId) => run("admin.unbanUser", (signal) => admin().unbanUser({ userId, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
    revokeSessions: (userId) =>
      run("admin.revokeUserSessions", (signal) => admin().revokeUserSessions({ userId, fetchOptions: { signal } }) as Promise<Outcome<unknown>>),
  }
}
```

- [ ] **Step 6: Run the tests and see them pass; lint; type-check**

```bash
pnpm --filter @jairus/email-resend --filter @jairus/billing-stripe --filter @jairus/auth-neon test
pnpm --filter @jairus/email-resend --filter @jairus/billing-stripe --filter @jairus/auth-neon lint
pnpm --filter @jairus/email-resend --filter @jairus/billing-stripe --filter @jairus/auth-neon type-check
```

Expected: PASS, coverage ≥ 90%.

- [ ] **Step 7: READMEs**
  - `email-resend/README.md` *Rules*: add "[test] **The deadline cancels the send:** `withTimeout`'s
    signal is passed in the SDK's request options (`signal`), so a send that misses its deadline is
    aborted, not abandoned."
  - `billing-stripe/README.md` *Rules*, the resilience bullet gains: "Stripe's request options take
    no signal, so the client uses a fetch-based HTTP layer (`Stripe.createFetchHttpClient`) that
    reads the call's deadline signal from an `AsyncLocalStorage`: when `withTimeout` fires, the
    request (and any SDK retry of it) is aborted." *Maintenance* row "Upgrade `stripe`" adds "check
    whether `RequestOptions` gained `signal` (then pass it directly and drop the `AsyncLocalStorage`)".
  - `auth-neon/README.md` *Behaviour*, Resilience: add "Every SDK call passes the deadline's signal
    as `fetchOptions: { signal }`." *Deferred*, new row:
    `| The SDK drops fetchOptions.signal on server calls | @neondatabase/auth 0.6.0-beta's server client removes fetchOptions before calling fetch, so a deadline abandons the request instead of cancelling it (the signal is passed and tested at the SDK boundary) | On each SDK upgrade: check whether the server client forwards fetchOptions.signal; once it does, add a test with a stubbed fetch whose request signal aborts at the deadline |`.
    *Maintenance* row "Upgrade `@neondatabase/auth`" adds "whether `fetchOptions.signal` now reaches `fetch` (Deferred)". Header test counts in all three.

- [ ] **Step 8: Changeset** — `.changeset/deadlines-cancel-requests.md`:

```md
---
"@jairus/billing-stripe": patch
"@jairus/email-resend": patch
"@jairus/auth-neon": patch
---

A missed deadline cancels the provider request instead of abandoning it: `email-resend` passes the deadline's signal to Resend, `billing-stripe` aborts Stripe's HTTP request (and its retries) through a fetch-based client, and `auth-neon` passes it to every Neon Auth call in `fetchOptions` (the current SDK does not yet forward it; see the package's Deferred items).
```

- [ ] **Step 9: Reports, register, repo map, stage**

```bash
pnpm build:packages
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (`auth-neon`'s report shows `SdkCall` on `Auth.call`); the
register gains the new `auth-neon` Deferred row.

### Task 8: Tests read only their own package (H-13)

**Files:**
- Modify: `packages/config/src/product-check.test.ts`, `packages/config/README.md`
- Modify: `branding/src/branding.test.ts`, `branding/README.md`
- Create: `dev-tools/tools/test/product-env.test.ts`
- Modify: `dev-tools/tools/README.md`

**Interfaces:** none (tests only; no package's shipped code changes, so no changeset).

- [ ] **Step 1: `jairus check` reads the token names from a fixture** — in
  `packages/config/src/product-check.test.ts`, delete `const repoRoot = …` and the
  `fileURLToPath` import, and replace the test "reads the token names from the installed @jairus/ui" with:

```ts
  it("reads the token names from the @jairus/ui installed in the product (palettes and scale)", () => {
    const root = product({
      "package.json": { name: "acme" },
      "node_modules/@jairus/ui/package.json": { name: "@jairus/ui", exports: { "./styles.css": "./src/styles.css" } },
      "node_modules/@jairus/ui/src/styles.css": '@import "./themes/scale.css";\n',
      "node_modules/@jairus/ui/src/themes/palettes/neutral-zinc.css":
        ":root { --primary: oklch(0.2 0 0); --sidebar-primary: oklch(0.2 0 0); }\n.dark { --background: oklch(0.1 0 0); }\n",
      "node_modules/@jairus/ui/src/themes/scale.css": ":root { --radius: 0.5rem; --spacing-control-md: 2.5rem; }\n",
    })
    expect([...(tokenNames(root) as Set<string>)].sort()).toEqual(["--background", "--primary", "--radius", "--sidebar-primary", "--spacing-control-md"])
  })
```

- [ ] **Step 2: Run it**

Run: `pnpm --filter @jairus/config test`
Expected: PASS; `grep -n "repoRoot" packages/config/src/product-check.test.ts` prints nothing.

- [ ] **Step 3: Write the repository check for the price variables (it must pass before the branding test is removed)** — create `dev-tools/tools/test/product-env.test.ts`:

```ts
// The sample product's plans name their price variables. .env.example must declare each one, and
// turbo.json must pass each one to the tasks (Turbo filters out variables it does not list).
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { planCatalog } from "../../../branding/src/plans"

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8")
const covers = (entries: readonly string[], name: string) =>
  entries.some((entry) => (entry.endsWith("*") ? name.startsWith(entry.slice(0, -1)) : entry === name))
const names = planCatalog.flatMap((plan) => (plan.priceEnv ? [plan.priceEnv] : []))

describe("the sample product's price variables", () => {
  it("exist (the checks below are not vacuous)", () => {
    expect(names.length).toBeGreaterThan(0)
  })

  it("are declared in .env.example", () => {
    const example = read(".env.example")
    for (const name of names) expect(example, name).toMatch(new RegExp(`^${name}=`, "m"))
  })

  it("are passed to Turbo's tasks (turbo.json globalEnv)", () => {
    const { globalEnv } = JSON.parse(read("turbo.json")) as { globalEnv: string[] }
    for (const name of names) expect(covers(globalEnv, name), name).toBe(true)
  })
})
```

Run: `pnpm --filter repo-tools test`
Expected: PASS. Then prove it can fail: change `"STRIPE_PRICE_*"` in `turbo.json` to
`"STRIPE_PRIC_*"`, run again → FAIL on "are passed to Turbo's tasks"; restore `turbo.json`.

- [ ] **Step 4: The branding test stops reading the root** — in `branding/src/branding.test.ts`,
  delete the imports `readFileSync` and `join`, the `repoRoot` constant and the test "declares every
  plan's price variable in .env.example …".

Run: `pnpm --filter @product/branding test`
Expected: PASS, coverage ≥ 90%; `grep -rn "readFileSync\|repoRoot" branding/src` prints nothing.

- [ ] **Step 5: Lint and type-check**

```bash
pnpm --filter @jairus/config --filter @product/branding --filter repo-tools lint
pnpm --filter @jairus/config --filter @product/branding --filter repo-tools type-check
```

- [ ] **Step 6: READMEs**
  - `packages/config/README.md` *Testing*: "`product-check.test.ts` proves each `jairus check` rule
    passes a clean product and fails a broken one, on product folders built in a temporary
    directory, including a fixture `@jairus/ui` for the token names." *Not proven here* adds "the
    real `@jairus/ui` layout that `tokenNames` reads (the upgrade proof runs `jairus check` against
    an installed core)".
  - `branding/README.md` *Rules*: the price-variable rule becomes "[review] **Every paid plan's price
    variable is declared in `.env.example` and passed by `turbo.json`** (`globalEnv`); the
    starter's repository checks test it." *How to extend*, "To add a plan" step 4: "Run
    `pnpm --filter @product/branding test`. In the starter, the repository checks fail until the
    variable is in `.env.example` and covered by `turbo.json`." *Testing*: delete "and that each paid
    plan's `priceEnv` is declared" and replace "It reads the repository root's `.env.example` and
    `turbo.json`, so it runs only inside the repository." with "It reads nothing outside this
    folder."; header test count.
  - `dev-tools/tools/README.md`: *Responsibility* adds "and one repository check: the sample
    product's price variables are declared in `.env.example` and passed by `turbo.json`
    (`test/product-env.test.ts`)"; *Boundaries* **May import** adds "`branding/src/plans.ts` by path
    (the sample product's plans)"; *Testing* adds the new test; header test count.

- [ ] **Step 7: Repo map, stage**

```bash
pnpm docs:map
git add -A -- . ':!.env.example'
```

### Task 9: No vendor type in a provider's public API (H-6)

**Files:**
- Create: `packages/infra/auth-neon/src/internal.ts`
- Modify: `packages/infra/auth-neon/src/{auth,admin,proxy,auth.test}.ts`, `README.md`
- Modify: `packages/infra/billing-stripe/src/{billing,index,billing.test}.ts`, `README.md`
- Modify: `packages/infra/email-resend/src/{email,email.test}.ts`, `README.md`
- Create: `packages/infra/db-postgres/src/connection-options.ts`
- Modify: `packages/infra/db-postgres/src/{connection,index}.ts`, `README.md`
- Create: `.changeset/vendor-types-out-of-provider-apis.md`

**Interfaces:**
- `@jairus/auth-neon`: `Auth` = `{ authPort; routeHandler(allow) }`. `sessionMiddleware(auth, { loginUrl })`
  → `(request: Request) => Promise<Response>`. Internal: `src/internal.ts` → `attach(auth, internals)`,
  `internalsOf(auth)` (throws `"Not an Auth built by createAuth"`), `SdkCall<T>`, `AuthInternals`.
- `@jairus/billing-stripe`: `StripeBillingOptions` without `client`; `StripeClient` not exported.
  Internal: `billingOn(options, client: () => StripeClient): BillingPort` in `src/billing.ts`.
- `@jairus/email-resend`: `ResendEmailOptions` without `client`. Internal: `emailOn(options, client: () => ResendClient): EmailPort`.
- `@jairus/db-postgres`: unchanged API; `ConnectionOptions` moves to `src/connection-options.ts`.

- [ ] **Step 1: Write the failing tests**
  - `auth-neon/src/auth.test.ts`, inside `describe("createAuth", …)`:

```ts
  it("exposes only the port and the route handlers; the SDK stays internal", () => {
    expect(Object.keys(createAuth(options)).sort()).toEqual(["authPort", "routeHandler"])
    expect(() => createAuthAdmin({} as never)).toThrow("Not an Auth built by createAuth")
  })
```

  - `billing-stripe/src/billing.test.ts`: the import becomes
    `import { billingOn, createStripeBilling, STRIPE_API_VERSION, type StripeClient } from "./billing"`;
    every `createStripeBilling({ …, client: () => X })` becomes `billingOn({ … }, () => X)`
    (in `setup`, "times out a hung call" and the missing-secret case of "refuses a bad signature").
  - `email-resend/src/email.test.ts`: the import becomes
    `import { createResendEmail, emailOn, renderEmail, type ResendClient } from "./email"`; `setup` builds
    `emailOn({ apiKey: "re_test", from: "Acme <hello@acme.test>", brand, logger, now: () => NOW, timeoutMs }, () => client)`;
    the devLogOnly test becomes:

```ts
  it("devLogOnly renders and logs the template id only — no recipient, code or link — and never calls Resend", async () => {
    const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)
    try {
      await createResendEmail({ from: "x", brand, logger, devLogOnly: true }).send(messages[0]!)
    } finally {
      vi.unstubAllGlobals()
    }
    expect(fetch).not.toHaveBeenCalled()
    expect(logger.info).toHaveBeenCalledWith("email not sent (devLogOnly)", { template: "auth.verification-code", idempotencyKey: "evt_1" })
    expect(JSON.stringify(logger.info.mock.calls)).not.toMatch(/a@b\.co|482913/)
  })
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/email-resend exec vitest run
```

Expected: FAIL — `Auth` has keys `call` and `neon`; `billingOn` / `emailOn` are not exported.

- [ ] **Step 3: `auth-neon` internals off the public type**
  - Create `src/internal.ts`:

```ts
// What /admin and /proxy need from an Auth beyond its public face: the SDK instance and the guarded
// call runner. Kept off the Auth type, so the SDK's types never reach the public API.
import type { NeonAuth } from "@neondatabase/auth/next/server"
import type { Outcome } from "./errors"

/** An SDK call, given the deadline's abort signal. */
export type SdkCall<T> = (signal: AbortSignal) => Promise<Outcome<T>>

export interface AuthInternals {
  neon: () => NeonAuth
  call: <T>(label: string, fn: SdkCall<T>) => Promise<Outcome<T>>
}

const registry = new WeakMap<object, AuthInternals>()

export function attach<A extends object>(auth: A, internals: AuthInternals): A {
  registry.set(auth, internals)
  return auth
}

export function internalsOf(auth: object): AuthInternals {
  const internals = registry.get(auth)
  if (!internals) throw new Error("Not an Auth built by createAuth")
  return internals
}
```

  - `src/auth.ts`: delete `export type SdkCall<T> = …`; the SDK import becomes
    `import { createNeonAuth } from "@neondatabase/auth/next/server"`; add
    `import { attach, type SdkCall } from "./internal"`; `Auth` becomes

```ts
/** What an app holds: the port and its auth route handlers. /admin and /proxy reach the SDK through
 *  src/internal.ts, so no SDK type is part of this API. */
export interface Auth {
  authPort: AuthPort
  /** The app's `/api/auth/[...path]` handlers, limited to the paths `allow` accepts (else 404). */
  routeHandler(allow: (path: string) => boolean): Record<"GET" | "POST" | "PUT" | "DELETE" | "PATCH", RouteHandler>
}
```

    and the last line of `createAuth` becomes `return attach({ authPort, routeHandler }, { neon, call })`.
  - `src/admin.ts`: the imports become
    `import type { Auth } from "./auth"`, `import { toAuthError, type Outcome } from "./errors"`,
    `import { internalsOf, type SdkCall } from "./internal"`; the body starts

```ts
export function createAuthAdmin(auth: Auth): AuthAdminPort {
  const { neon, call } = internalsOf(auth)
  const admin = () => neon().admin
  const run = async (label: string, fn: SdkCall<unknown>): Promise<Result<void, AuthError>> => {
    const { error } = await call(label, fn)
    return error ? err(toAuthError(error)) : ok(undefined)
  }
```

    and `auth.call("admin.createUser", …)` becomes `call("admin.createUser", …)`.
  - `src/proxy.ts` becomes:

```ts
// @jairus/auth-neon/proxy — Neon's session middleware for the app's src/proxy.ts. MANDATORY: session
// refresh and stale-cookie cleanup happen only here (cookies are writable in the proxy), so Server
// Components only ever read (decision 0001 F6). Built on the first request, not on import.
import { lazy } from "@jairus/infra-kit"
import type { NextRequest } from "next/server"
import type { Auth } from "./auth"
import { internalsOf } from "./internal"

/** Typed on the web Request and Response, so the API carries no Next.js type; Next passes its
 *  NextRequest, which the SDK's middleware reads. */
export function sessionMiddleware(auth: Auth, options: { loginUrl: string }): (request: Request) => Promise<Response> {
  const middleware = lazy(() => internalsOf(auth).neon().middleware({ loginUrl: options.loginUrl }))
  return (request) => middleware()(request as NextRequest)
}
```

- [ ] **Step 4: `billing-stripe` test seam off the options** — in `src/billing.ts`:
  - delete the `client?: () => StripeClient` option and its comment from `StripeBillingOptions`;
    `StripeClient`'s comment becomes `/** The slice of the Stripe client this package uses (internal: tests pass a stand-in to billingOn). */`.
  - `createStripeBilling` and its client become:

```ts
export function createStripeBilling(options: StripeBillingOptions): BillingPort {
  return billingOn(
    options,
    lazy(
      (): StripeClient =>
        new Stripe(options.secretKey, {
          apiVersion: STRIPE_API_VERSION,
          maxNetworkRetries: 2,
          timeout: options.timeoutMs ?? 15_000,
          appInfo: { name: "jairus-starter" },
          httpClient: Stripe.createFetchHttpClient(fetchWithDeadline),
        }),
    ),
  )
}

/** The port over a given client. Not exported from the package: tests pass a stand-in client. */
export function billingOn(options: StripeBillingOptions, stripe: () => StripeClient): BillingPort {
  const breaker = circuitBreaker({ name: "stripe", isFailure: isOutage })
```

    followed by the rest of the former body unchanged (from `const timeoutMs = …` to the returned port).
  - `src/index.ts`: `export { createStripeBilling, STRIPE_API_VERSION, type StripeBillingOptions } from "./billing"`
    (the normaliser line stays until Task 10).

- [ ] **Step 5: `email-resend` test seam off the options** — in `src/email.ts`:
  - delete `client?: () => ResendClient` and its comment from `ResendEmailOptions`; `ResendClient`
    gains `/** The slice of the Resend client this package uses (internal: tests pass a stand-in to emailOn). */`.
  - `createResendEmail` keeps the `devLogOnly` branch as is; after it:

```ts
  const apiKey = options.apiKey
  if (!apiKey) throw new Error("createResendEmail needs apiKey (RESEND_API_KEY) unless devLogOnly")
  return emailOn(options, lazy((): ResendClient => new Resend(apiKey)))
}

/** The port over a given client. Not exported from the package: tests pass a stand-in client. */
export function emailOn(options: ResendEmailOptions, client: () => ResendClient): EmailPort {
  const now = options.now ?? (() => new Date())
  const timeoutMs = options.timeoutMs ?? 4_000
  const breaker = circuitBreaker({ name: "resend", isFailure: isOutage })

  return {
```

    followed by the former `send` method unchanged.

- [ ] **Step 6: `db-postgres` options apart from the driver** — create `src/connection-options.ts`:

```ts
// Pool options of a connection, apart from connection.ts so the public types never import the
// database driver's.
export interface ConnectionOptions {
  /** postgres:// URL. Runtime: the pooled URL of app_user or app_admin. */
  url: string
  /** Connections per instance. Small: serverless instances are many. Default 5. */
  max?: number
  /** Seconds before an idle connection is closed. Default 20. */
  idleTimeoutSec?: number
  /** Seconds to establish a connection. Default 10. */
  connectTimeoutSec?: number
}
```

  `src/connection.ts`: delete `ConnectionOptions`; add `import type { ConnectionOptions } from "./connection-options"`.
  `src/index.ts`: `import { connect } from "./connection"` and `import type { ConnectionOptions } from "./connection-options"`.

- [ ] **Step 7: Run the tests and see them pass; lint; type-check**

```bash
pnpm --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/email-resend --filter @jairus/db-postgres test
pnpm --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/email-resend --filter @jairus/db-postgres lint
pnpm --filter @jairus/auth-neon --filter @jairus/billing-stripe --filter @jairus/email-resend --filter @jairus/db-postgres type-check
```

- [ ] **Step 8: Prove the reports are vendor-free**

```bash
pnpm build:packages
grep -nE "@neondatabase|next/server|from \"stripe\"|from \"resend\"|drizzle-orm" packages/infra/*/api/*.d.ts
node --input-type=module -e "const { createAuth } = await import('./packages/infra/auth-neon/dist/index.js'); const { createAuthAdmin } = await import('./packages/infra/auth-neon/dist/admin.js'); createAuthAdmin(createAuth({ baseUrl: 'https://auth.test', cookieSecret: 'x'.repeat(32), sameSite: 'lax', sessionDataTtl: 60, logger: { info() {}, warn() {}, error() {} } })); console.log('shared registry ok')"
```

Expected: the `grep` prints nothing; the `node` check prints `shared registry ok` (the built `.` and
`/admin` entries share one `internal.ts` chunk, so `/admin` finds what `createAuth` registered).

- [ ] **Step 9: READMEs**
  - `auth-neon/README.md`: *Where things go* adds
    `│   ├── internal.ts                 the SDK instance and call runner behind an Auth (a WeakMap keyed by it), for /admin and /proxy`;
    *Public API*: `.` row "`createAuth(options)` → `Auth` (`{ authPort, routeHandler(allow) }`)",
    `/proxy` row "`sessionMiddleware(auth, { loginUrl })` → `(request: Request) => Promise<Response>`";
    replace the paragraph "`Auth` also carries two `@internal` members …" with "`/admin` and `/proxy`
    reach the SDK instance and the call runner through `src/internal.ts`, so no SDK or Next.js type
    is public. Not public: `internal.ts`, `errors.ts`' `isUnavailable`, `ProviderError` and
    `Outcome`, `logger.ts`."; *Maintenance* row "Upgrade `@neondatabase/auth`": delete "the `api/`
    report (`Auth.neon` is typed from the SDK)".
  - `billing-stripe/README.md` *Public API*: the types row becomes `| type StripeBillingOptions | |`;
    "Not public:" adds `billingOn`, `StripeClient` (the test seam); *How to extend* "add the Stripe
    resource to `StripeClient`" stays (internal type); *Where things go* `billing.ts` adds "billingOn
    (the port over a given client)".
  - `email-resend/README.md` *Public API*: replace "`ResendEmailOptions.client` is an `@internal`
    test seam; its `ResendClient` type is built from the Resend SDK's types." with "Not public:
    `emailOn` and `ResendClient` (the test seam: tests pass a stand-in client)."
  - `db-postgres/README.md` *Where things go*: add `│   ├── connection-options.ts  ConnectionOptions (no driver import, so the public types carry none)`.
  - Header test counts.

- [ ] **Step 10: Changeset** — `.changeset/vendor-types-out-of-provider-apis.md`:

```md
---
"@jairus/auth-neon": minor
"@jairus/billing-stripe": minor
"@jairus/email-resend": minor
"@jairus/db-postgres": patch
---

No vendor SDK type in a provider's public API.

- `@jairus/auth-neon`: **breaking** — `Auth` is `{ authPort, routeHandler }`; the `@internal` `neon` and `call` members are gone (`/admin` and `/proxy` reach them internally). `sessionMiddleware` returns `(request: Request) => Promise<Response>`; `src/proxy.ts` uses it unchanged.
- `@jairus/billing-stripe`: **breaking** — the `StripeClient` type and the `@internal` `client` option are removed.
- `@jairus/email-resend`: **breaking** — the `@internal` `client` option is removed.
- `@jairus/db-postgres`: the API report no longer imports `drizzle-orm`; no API change.
```

- [ ] **Step 11: Repo map, stage, check**

```bash
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.`

### Task 10: Public APIs hold only what products use (H-10)

**Files:**
- Modify: `packages/application/src/{index,shared/index,identity/index,rbac/index}.ts`, `src/rbac/staff.ts`, `src/identity/update-own-name.ts`, `src/identity/identity.test.ts`, `src/rbac/rbac.test.ts`, `README.md`
- Create: `packages/application/src/public-api.test.ts`
- Modify: `packages/domain/src/identity/entities.ts`, `src/tenancy/entities.ts`, `src/identity/identity.test.ts`, `src/tenancy/tenancy.test.ts`, `README.md`
- Create: `packages/domain/src/public-api.test.ts`
- Modify: `packages/branding/src/{validate,index,branding.test}.ts`, `README.md`
- Modify: `packages/infra/billing-stripe/src/{index,billing.test}.ts`, `README.md`
- Modify: `packages/infra/errors-sentry/src/{index,errors.test}.ts`, `README.md`
- Modify: `packages/infra/observability-otel/src/{index,observability.test}.ts`, `README.md`
- Create: `packages/infra/auth-neon/src/webhook-translate.ts`
- Modify: `packages/infra/auth-neon/src/{index,webhook,webhook.test,auth.test}.ts`, `README.md`
- Create: `.changeset/narrow-public-api.md`

**Interfaces (removed from the public API; still used internally where noted):**
- `@jairus/application` root: no longer re-exports `./shared`. `@jairus/application/shared`: exactly
  `requireStaffPermission`, `recordStaffAudit`, type `StaffAuditEvent` (plugins' staff use cases).
  Internal: `authFailure`, `signUpAllowed`, `slugPermissionKey`.
- `@jairus/domain`: `isAuthApp`, `isInvitationExpired` deleted (unused; the database enforces
  invitation expiry in `app.accept_invitation`); `AUTH_APPS`, `ORG_ACTIONS` module-private (their
  types `AuthApp`, `OrgAction` stay).
- `@jairus/branding`: `validateBranding` removed; `defineBranding` is the one entry.
- `@jairus/billing-stripe`: `toStatus`, `currentSubscription`, `tierOf`, `periodEnd`.
- `@jairus/errors-sentry`: `scrubEvent`, `scrubText`.
- `@jairus/observability-otel`: `redact`, `isControlFlow`, `outcomeOf`.
- `@jairus/auth-neon`: `toAuthError`; `/webhook`'s `translate` (moves to `src/webhook-translate.ts`).

- [ ] **Step 1: Write the failing tests** (each asserts the runtime surface of an entry point)
  - Create `packages/application/src/public-api.test.ts`:

```ts
// The entry points' runtime surface. The api/ reports show the types; this proves the narrowing.
import { describe, expect, it } from "vitest"
import * as root from "."
import * as identity from "./identity"
import * as rbac from "./rbac"
import * as shared from "./shared"

describe("public entry points", () => {
  it("the root barrel carries use cases and limits, no helpers", () => {
    for (const name of ["requireStaffPermission", "authFailure", "recordStaffAudit", "requireReason", "signUpAllowed", "slugPermissionKey"]) {
      expect(Object.keys(root)).not.toContain(name)
    }
  })

  it("/shared carries exactly the helpers plugin use cases need", () => {
    expect(Object.keys(shared).sort()).toEqual(["recordStaffAudit", "requireStaffPermission"])
  })

  it("feature entries keep their helpers internal", () => {
    expect(Object.keys(identity)).not.toContain("signUpAllowed")
    expect(Object.keys(rbac)).not.toContain("slugPermissionKey")
  })
})
```

  - Create `packages/domain/src/public-api.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import * as domain from "."

describe("the domain's public entry", () => {
  it("holds no unused helpers or internal tables", () => {
    for (const name of ["AUTH_APPS", "isAuthApp", "ORG_ACTIONS", "isInvitationExpired"]) expect(Object.keys(domain)).not.toContain(name)
  })
})
```

  - `packages/branding/src/branding.test.ts`, in `describe("defineBranding", …)`:

```ts
  it("is the one entry: there is no second name for the same check", async () => {
    expect(Object.keys(await import("."))).not.toContain("validateBranding")
  })
```

  - `billing-stripe/src/billing.test.ts`, in `describe("resilience", …)`:

```ts
  it("exports the provider and its API version only", async () => {
    expect(Object.keys(await import(".")).sort()).toEqual(["STRIPE_API_VERSION", "createStripeBilling"])
  })
```

  - `errors-sentry/src/errors.test.ts`, at the end:

```ts
describe("the public entry", () => {
  it("exports the three wiring functions only", async () => {
    expect(Object.keys(await import(".")).sort()).toEqual(["createErrorReporter", "createRequestErrorHandler", "registerErrors"])
  })
})
```

  - `observability-otel/src/observability.test.ts`: the import becomes
    `import { createObservability, isControlFlow, outcomeOf, redact, registerObservability } from "./observability"`; append:

```ts
describe("the public entry", () => {
  it("exports the two factories only", async () => {
    expect(Object.keys(await import(".")).sort()).toEqual(["createObservability", "registerObservability"])
  })
})
```

  - `auth-neon/src/auth.test.ts` (the SDK is mocked there), append:

```ts
describe("public entry points", () => {
  it("export the factory, the route allowlists and the webhook verifier only", async () => {
    expect(Object.keys(await import(".")).sort()).toEqual(["ADMIN_AUTH_ROUTES", "PORTAL_AUTH_ROUTES", "createAuth"])
    expect(Object.keys(await import("./webhook")).sort()).toEqual(["beforeCreateResponse", "createWebhookVerifier"])
  })
})
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/application --filter @jairus/domain --filter @jairus/branding --filter @jairus/billing-stripe --filter @jairus/errors-sentry --filter @jairus/observability-otel --filter @jairus/auth-neon exec vitest run
```

Expected: the seven new tests FAIL, each listing the extra exports.

- [ ] **Step 3: Narrow `application`**
  - `src/index.ts`:

```ts
// Use-cases and their inbound ports; each feature is also a subpath export (@jairus/application/<feature>).
// Shared helpers are not re-exported: plugins import the two they need from @jairus/application/shared.
export * from "./identity"
export * from "./tenancy"
export * from "./rbac"
export * from "./billing"
```

  - `src/shared/index.ts`:

```ts
// The helpers a plugin's staff use case needs to follow the core's rules. Test doubles for the ports
// are in @jairus/testing (tests only).
export { requireStaffPermission } from "./authorization"
export { recordStaffAudit, type StaffAuditEvent } from "./staff-audit"
```

  - `src/identity/index.ts`:

```ts
export { makeHandleAuthEvent } from "./handle-auth-event"
export * from "./ports"
export * from "./suspend-user"
export * from "./update-own-name"
export { MAX_REASON_LENGTH } from "../shared/reason"
```

  - `src/rbac/index.ts`:

```ts
export { makeCreatePermission, makeCreateRole, makeDeletePermission, makeSavePermission, makeSaveRole } from "./catalog"
export * from "./ports"
export * from "./staff"
```

  - `src/rbac/staff.ts`: `import { recordStaffAudit, requireStaffPermission } from "../shared"` and
    `import { authFailure } from "../shared/authorization"`. `src/identity/update-own-name.ts`:
    `import { authFailure } from "../shared/authorization"`.
  - Tests: `src/identity/identity.test.ts` drops `signUpAllowed` from the `"."` import and adds
    `import { signUpAllowed } from "./handle-auth-event"`; `src/rbac/rbac.test.ts` drops
    `slugPermissionKey` from the `"."` import and adds `import { slugPermissionKey } from "./catalog"`.

- [ ] **Step 4: Narrow `domain`**
  - `src/identity/entities.ts`: `export const AUTH_APPS` → `const AUTH_APPS`; delete `isAuthApp`.
  - `src/tenancy/entities.ts`: `export const ORG_ACTIONS` → `const ORG_ACTIONS`; delete `isInvitationExpired`.
  - `src/identity/identity.test.ts`: drop `isAuthApp` from the import; delete `describe("isAuthApp", …)`.
  - `src/tenancy/tenancy.test.ts`: drop `isInvitationExpired` and `ORG_ACTIONS` from the import;
    delete the test "every action names only known roles" (the `satisfies Record<string, readonly
    OrgRole[]>` on the table is the type check) and the test "an invitation expires at its expiry
    instant"; `describe("canInOrg / ORG_ACTIONS", …)` becomes `describe("canInOrg", …)`.

- [ ] **Step 5: One branding entry** — `packages/branding/src/validate.ts`: delete `validateBranding`;
  `defineBranding` becomes

```ts
/** A product declares its configuration with this: validated against the starter's rules and
 *  deeply frozen. Throws BrandingError listing every problem. */
export function defineBranding(config: Branding): Readonly<Branding> {
  const result = schema.safeParse(config)
  if (!result.success) throw new BrandingError(result.error.issues)
  return deepFreeze(config)
}
```

  `src/index.ts`: `export { BrandingError, defineBranding, type Branding } from "./validate"`.
  `src/branding.test.ts`: the import becomes `import { BrandingError, defineBranding, type Branding } from "."`;
  `errorOf` calls `defineBranding(config)`; `describe("validateBranding rejects", …)` becomes
  `describe("defineBranding rejects", …)`.

- [ ] **Step 6: Narrow the providers**
  - `billing-stripe/src/index.ts`: delete the line `export { currentSubscription, periodEnd, tierOf, toStatus } from "./normalise"`.
  - `errors-sentry/src/index.ts`: delete `export { scrubEvent, scrubText } from "./scrub"`.
  - `observability-otel/src/index.ts`:

```ts
// TracerPort and LoggerPort over OpenTelemetry, instrumentPort, traced, and @vercel/otel registration.
export { createObservability, registerObservability, type LogLevel, type Observability, type ObservabilityOptions } from "./observability"
```

  - `auth-neon/src/index.ts`: delete `export { toAuthError } from "./errors"`; the comment line
    stays.
  - Create `auth-neon/src/webhook-translate.ts` holding, moved unchanged from `webhook.ts`: the
    `PURPOSES` table, `interface NeonWebhook` (now `export interface`) and `export function translate`,
    with the imports they need and this header:

```ts
// Neon's webhook envelope → AuthProviderEvent. Internal to /webhook: the core never sees Neon's payload.
import type { AuthEmailPurpose, AuthProviderEvent } from "@jairus/domain"
```

    `webhook.ts`: delete what moved; add `import { translate, type NeonWebhook } from "./webhook-translate"`;
    its `@jairus/domain` import becomes `import { UnavailableError, ValidationError, type AuthProviderEvent } from "@jairus/domain"`.
    `webhook.test.ts`: `import { beforeCreateResponse, createWebhookVerifier } from "./webhook"` and
    `import { translate } from "./webhook-translate"`.

- [ ] **Step 7: Run the tests and see them pass; lint; type-check**

```bash
pnpm --filter @jairus/application --filter @jairus/domain --filter @jairus/branding --filter @jairus/billing-stripe --filter @jairus/errors-sentry --filter @jairus/observability-otel --filter @jairus/auth-neon --filter @product/branding --filter @jairus/guards --filter @jairus/testing test
pnpm --filter @jairus/application --filter @jairus/domain --filter @jairus/branding --filter @jairus/billing-stripe --filter @jairus/errors-sentry --filter @jairus/observability-otel --filter @jairus/auth-neon lint
pnpm --filter "./packages/**" --filter @product/branding type-check
```

Expected: PASS, coverage ≥ 90% (the deleted domain functions take their tests with them).

- [ ] **Step 8: READMEs**
  - `packages/application/README.md` *Public API*: `@jairus/application` row "every feature below
    (barrel); not `/shared`"; `/shared` row "`requireStaffPermission`, `recordStaffAudit`,
    `StaffAuditEvent`: public so plugin use cases follow the same checks"; `/identity` row drops
    `signUpAllowed`; `/rbac` row drops `slugPermissionKey`; "Not public:" adds "`authFailure`,
    `requireReason` (`shared/`), `signUpAllowed`, `slugPermissionKey`". *Where things go*
    `index.ts` "the barrel: re-exports every feature (not `shared/`). Nothing else goes here."
  - `packages/domain/README.md`: `/identity` row drops `AUTH_APPS`, `isAuthApp`; `/tenancy` row drops
    `ORG_ACTIONS`, `isInvitationExpired`; *tenancy* paragraph: "`ORG_ACTIONS` with
    `canInOrg(role, action)`" → "`canInOrg(role, action)` (over the module's `ORG_ACTIONS` table)",
    delete "`isInvitationExpired(inv, now)`, "; *Testing* list: "`canInOrg`", delete `isAuthApp` and
    `isInvitationExpired`. The *Maintenance* row "A new org action in `ORG_ACTIONS`" stays (the table
    is still where an action is added).
  - `packages/branding/README.md`: *Where things go* `validate.ts` "… deep freeze, defineBranding";
    *Public API* code `import { defineBranding, BrandingError, type Branding } from "@jairus/branding"`;
    delete the `validateBranding(config)` row; *How to extend* "the `validateBranding rejects`
    table" → "the `defineBranding rejects` table" (two places).
  - `billing-stripe/README.md` *Public API*: delete the normalisers row; "Not public:" becomes
    "`toStatus`, `currentSubscription`, `tierOf`, `periodEnd`, `customerId`,
    `StripeSubscriptionLike` (tested in `normalise.test.ts`), `translate`, `OUTAGE_TYPES`,
    `billingOn`, `StripeClient`".
  - `errors-sentry/README.md` *Public API*: delete the `scrubEvent, scrubText` row; "Not public:"
    adds "`scrubEvent`, `scrubText` (tested in `errors.test.ts`)".
  - `observability-otel/README.md` *Public API*: delete the `redact, outcomeOf, isControlFlow` row;
    "Not public:" adds "`redact`, `outcomeOf`, `isControlFlow` (tested in `observability.test.ts`)".
  - `auth-neon/README.md`: *Where things go* `index.ts` "entry point `.`: createAuth, the route
    allowlists"; add `│   ├── webhook-translate.ts        Neon's envelope → AuthProviderEvent (translate), used by /webhook`;
    `webhook.ts` line "signature verification (JWKS, Ed25519), beforeCreateResponse"; *Public API*
    `.` row drops `toAuthError`, `/webhook` row drops `translate`; "Not public:" adds `toAuthError`,
    `translate`. *Webhooks* step 6 "Translation (`translate`, `src/webhook-translate.ts`)".
  - Header test counts of every touched package.

- [ ] **Step 9: Changeset** — `.changeset/narrow-public-api.md`:

```md
---
"@jairus/application": minor
"@jairus/domain": minor
"@jairus/branding": minor
"@jairus/billing-stripe": minor
"@jairus/errors-sentry": minor
"@jairus/observability-otel": minor
"@jairus/auth-neon": minor
---

**Breaking** — public APIs hold only what products use.

- `@jairus/application`: the root entry no longer re-exports the shared helpers; `@jairus/application/shared` exports `requireStaffPermission`, `recordStaffAudit` and `StaffAuditEvent` (for plugin use cases). `authFailure`, `signUpAllowed` and `slugPermissionKey` are internal.
- `@jairus/domain`: `isAuthApp` and `isInvitationExpired` are removed (unused); `AUTH_APPS` and `ORG_ACTIONS` are internal (`AuthApp`, `OrgAction` and `canInOrg` stay).
- `@jairus/branding`: `validateBranding` is removed; use `defineBranding`.
- `@jairus/billing-stripe`: the normalisers (`toStatus`, `currentSubscription`, `tierOf`, `periodEnd`) are internal.
- `@jairus/errors-sentry`: `scrubEvent` and `scrubText` are internal.
- `@jairus/observability-otel`: `redact`, `isControlFlow` and `outcomeOf` are internal.
- `@jairus/auth-neon`: `toAuthError` and `/webhook`'s `translate` are internal.
```

- [ ] **Step 10: Reports, repo map, stage**

```bash
pnpm build:packages
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.`

### Task 11: Vendor-neutral names in the core (H-1)

**Files:**
- Modify: `packages/domain/src/billing/{entities,ports}.ts`, `src/identity/{entities,ports}.ts`, `src/persistence/ports.ts`, `src/shared/value-objects.ts`, `README.md`
- Modify: `packages/application/src/billing/{checkout,handle-billing-event,ports,staff-billing,billing.test}.ts`, `src/identity/{handle-auth-event,ports}.ts`, `src/tenancy/lifecycle.ts`, `src/rbac/{staff,rbac.test}.ts`
- Modify: `packages/branding/src/{validate,policies,branding.test}.ts`, `README.md`
- Modify: `packages/testing/src/{fakes,repos.test}.ts`
- Modify: `packages/infra/db-postgres/src/schema/billing.ts`, `src/repos/billing.ts`, `src/ports.db.test.ts`, `README.md`
- Modify: `packages/infra/billing-stripe/src/{billing,billing.test}.ts`
- Modify: `packages/infra/auth-neon/src/{admin,auth.test}.ts`, `README.md`
- Modify: `dev-tools/decisions/open-items.md` (generated)
- Create: `.changeset/vendor-neutral-core-names.md`

**Interfaces:**
- `Subscription.stripeCustomerId`, `BillingEvent.stripeCustomerId` (both variants) and
  `SubscriptionRepo.applyProviderState(orgId, state).stripeCustomerId` → **`billingCustomerId`**.
- `AuthAdminPort.setProviderRole(userId: Id, role: "admin" | "user")` →
  **`setAdminAccess(userId: Id, granted: boolean)`**: grants or revokes the auth service's
  administrator access (`auth-neon` maps it to Neon's `setRole` `admin` / `user`).
- `@jairus/branding` `plans[].priceEnv`: any environment-variable name (`/^[A-Z][A-Z0-9_]*$/`,
  message "must be an environment variable name in UPPER_SNAKE_CASE"), unique.
- Audit metadata of `org.deleted` (soft): `stripeCustomersDeleted` → `billingCustomersDeleted`.
  Rows already written keep the old key.
- Database: **unchanged.** The drizzle property `billingCustomerId` maps to the existing column
  `stripe_customer_id` in `app.subscription` and `app.billing_customer`.

- [ ] **Step 1: Write the failing tests**
  - `packages/branding/src/branding.test.ts`: in the rejects table, the price row becomes
    `["a price variable that is not an environment variable name", (c) => (c.plans[1]!.priceEnv = "pro-price"), /UPPER_SNAKE_CASE/],`;
    in `describe("defineBranding", …)` add:

```ts
  it("accepts any environment variable name for a price (no vendor prefix)", () => {
    const config = shipped()
    config.plans[1]!.priceEnv = "PRICE_BASIC"
    expect(defineBranding(config).plans[1]!.priceEnv).toBe("PRICE_BASIC")
  })
```

  - `packages/infra/auth-neon/src/auth.test.ts`, in the admin test: `await admin.setProviderRole("u9", "admin")`
    becomes `await admin.setAdminAccess("u9", true)`; the `setRole` expectation stays (`role: "admin"`), and add:

```ts
    expect((await admin.setAdminAccess("u9", false)).ok).toBe(true)
    expect(sdk.instance.admin.setRole).toHaveBeenLastCalledWith({ userId: "u9", role: "user", fetchOptions: { signal: expect.any(AbortSignal) } })
```

  - `packages/application/src/rbac/rbac.test.ts`: the expected calls become
    `["createUser:new@x.test", \`setAdminAccess:${userId}:true\`]`; both `failing` ports use
    `setAdminAccess:` instead of `setProviderRole:`; the test names "grants the provider admin role"
    → "grants admin access at the auth service", "when the provider role or our commit fails" →
    "when the admin grant or our commit fails", "when the provider role grant fails" → "when the
    admin grant fails".
  - `packages/application/src/billing/billing.test.ts`: `/no Stripe subscription/` → `/no paid subscription/`;
    `/No live Stripe subscription/` → `/No live subscription/`.

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/branding --filter @jairus/auth-neon --filter @jairus/application exec vitest run
```

Expected: FAIL — `PRICE_BASIC` refused ("must be named STRIPE_PRICE_<PLAN>"); `setAdminAccess is not a function`; the old messages.

- [ ] **Step 3: Rename the persisted customer id (property only)**

```bash
sed -i 's/stripeCustomerId/billingCustomerId/g' \
  packages/domain/src/billing/entities.ts packages/domain/src/billing/ports.ts \
  packages/application/src/billing/handle-billing-event.ts packages/application/src/billing/staff-billing.ts packages/application/src/billing/billing.test.ts \
  packages/testing/src/fakes.ts packages/testing/src/repos.test.ts \
  packages/infra/db-postgres/src/schema/billing.ts packages/infra/db-postgres/src/repos/billing.ts packages/infra/db-postgres/src/ports.db.test.ts \
  packages/infra/billing-stripe/src/billing.ts packages/infra/billing-stripe/src/billing.test.ts
sed -i 's/stripeCustomersDeleted/billingCustomersDeleted/g' packages/application/src/tenancy/lifecycle.ts
grep -rn "stripeCustomerId\|stripeCustomersDeleted" packages --include=*.ts --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=api
```

Expected: the last command prints nothing. In `packages/infra/db-postgres/src/schema/billing.ts`, put
above each of the two `billingCustomerId: text("stripe_customer_id")` lines:
`/** The column keeps the name it shipped with: a rename is a contract migration (next major). */`,
and the `billingCustomer` doc comment starts "Billing customer → organization".

- [ ] **Step 4: `setAdminAccess`**
  - `packages/domain/src/identity/ports.ts`: `setProviderRole(userId: Id, role: "admin" | "user"): …` becomes

```ts
  /** Grants or revokes the auth service's administrator access, which staff need to call this port. */
  setAdminAccess(userId: Id, granted: boolean): Promise<Result<void, AuthError>>
```

  - `packages/application/src/rbac/staff.ts`: `const promoted = await deps.authAdmin.setAdminAccess(userId, true)`;
    header comment lines 3–6 become:

```ts
// createStaff spans two systems that cannot share a transaction: the auth service (the account and
// its admin access) and our database (the staff role and audit row). Order:
//   1. validate the role (exists, grants admin:access) — read-only
//   2. auth service: create the account, then grant it admin access
```

  - `packages/testing/src/fakes.ts`:
    `setAdminAccess: async (userId, granted) => (outsideTransaction(fake, "setAdminAccess"), calls.push(\`setAdminAccess:${userId}:${granted}\`), failNext ? err(take()) : ok(undefined)),`
  - `packages/testing/src/repos.test.ts`: `auth.port.setProviderRole("u1", "admin")` →
    `auth.port.setAdminAccess("u1", true)`; `auth.port.setProviderRole("u1", "user")` → `auth.port.setAdminAccess("u1", false)`.
  - `packages/infra/auth-neon/src/admin.ts`: the `setProviderRole` member becomes

```ts
    setAdminAccess: (userId, granted) =>
      run("admin.setRole", (signal) =>
        admin().setRole({ userId, role: granted ? "admin" : "user", fetchOptions: { signal } }) as Promise<Outcome<unknown>>,
      ),
```

- [ ] **Step 5: A vendor-free `priceEnv` rule** — `packages/branding/src/validate.ts`:

```ts
          priceEnv: z.string().regex(/^[A-Z][A-Z0-9_]*$/, "must be an environment variable name in UPPER_SNAKE_CASE").nullable(),
```

- [ ] **Step 6: Vendor names out of the core's comments and messages** (exact replacements)

| File | Before | After |
|---|---|---|
| `domain/src/billing/entities.ts` | `The env var holding this plan's Stripe price id; null for free plans.` | `The env var holding this plan's price id at the billing provider; null for free plans.` |
| `domain/src/billing/ports.ts` | `(implemented by @jairus/billing-stripe)` | `(implemented by a billing provider package)` |
| `domain/src/billing/ports.ts` | `/** Stripe customer → organization. */` | `/** Billing customer → organization. */` |
| `domain/src/identity/entities.ts` | `the auth service (Neon Managed Better Auth); everything` | `the auth service; everything` |
| `domain/src/identity/entities.ts` | `so app_user never reads neon_auth.` | `so app_user never reads the auth service's tables.` |
| `domain/src/identity/ports.ts` | `Expected auth failures. Neon reuses some codes, so providers map by status and message.` | `Expected auth failures. Providers map their vendor's answers to these (by status and message where codes are reused).` |
| `domain/src/identity/ports.ts` | `Authentication, implemented by @jairus/auth-neon.` | `Authentication, implemented by an auth provider package.` |
| `domain/src/persistence/ports.ts` | `(Stripe webhook)` | `(billing webhook)` |
| `domain/src/persistence/ports.ts` | `(Neon Auth webhook: profile creation, ledger)` | `(auth webhook: profile creation, ledger)` |
| `domain/src/shared/value-objects.ts` | `ours and Neon Auth's (neon_auth."user".id is uuid).` | `ours and the auth service's.` |
| `application/src/billing/checkout.ts` | `One Stripe customer per` / `call Stripe, then record.` | `One billing customer per` / `call the provider, then record.` |
| `application/src/billing/handle-billing-event.ts` | `so Stripe redelivers.` / `converges on Stripe's state.` | `so the provider redelivers.` / `converges on the provider's state.` |
| `application/src/billing/ports.ts` | `(the Stripe price id behind each paid plan)` / `Plan id → Stripe price id` | `(the provider's price id behind each paid plan)` / `Plan id → the provider's price id` |
| `application/src/billing/ports.ts` | `Owner opens Stripe's customer portal` / `/** Stripe webhook (verified and normalised by @jairus/billing-stripe).` | `Owner opens the billing provider's customer portal` / `/** Billing webhook (verified and normalised by the billing provider package).` |
| `application/src/billing/staff-billing.ts` | `except the Stripe change,` / `or resume, through Stripe.` | `except the provider change,` / `or resume, through the billing provider.` |
| `application/src/billing/staff-billing.ts` | `"This organization has no Stripe subscription"` / `"No live Stripe subscription to change"` | `"This organization has no paid subscription"` / `"No live subscription to change"` |
| `application/src/identity/handle-auth-event.ts` | `// Neon Auth webhook, after @jairus/auth-neon verified` | `// Auth webhook, after the auth provider package verified` |
| `application/src/identity/handle-auth-event.ts` | `(Neon fails closed if we error or time out)` / `Neon fails the auth flow if the` | `(the auth service fails closed if we error or time out)` / `the auth service fails the flow if the` |
| `application/src/identity/handle-auth-event.ts` | `the purpose only changes Neon's flow.` | `the purpose only changes the auth service's flow.` |
| `application/src/identity/ports.ts` | `/** Neon Auth webhook (verified and normalised by @jairus/auth-neon). */` | `/** Auth webhook (verified and normalised by the auth provider package). */` |
| `application/src/tenancy/lifecycle.ts` | `deletes every Stripe customer it ever had` / `A failed Stripe call leaves the` | `deletes every billing customer it ever had` / `A failed provider call leaves the` |
| `application/src/tenancy/lifecycle.ts` | `(Stripe customers, then rows).` | `(billing customers, then rows).` |
| `branding/src/policies.ts` | `(dev: Neon's shared credentials; production: the product's own OAuth client)` | `(dev: the auth service's shared credentials; production: the product's own OAuth client)` |

Then prove it:

```bash
grep -rniE "stripe|neon|resend|better auth|sentry" packages/domain/src packages/application/src packages/branding/src --include=*.ts --exclude=*.test.ts --exclude=*.test-support.ts
```

Expected: no output.

- [ ] **Step 7: The database is untouched** — `pnpm --filter @jairus/db-postgres db:generate`.
Expected: "No schema changes, nothing to migrate" (the column names are unchanged).

- [ ] **Step 8: Run every touched package's tests; lint; type-check**

```bash
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/branding --filter @product/branding --filter @jairus/testing --filter @jairus/db-postgres --filter @jairus/billing-stripe --filter @jairus/auth-neon --filter @jairus/guards test
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/branding --filter @jairus/testing --filter @jairus/db-postgres --filter @jairus/billing-stripe --filter @jairus/auth-neon lint
pnpm --filter "./packages/**" --filter @product/branding type-check
```

Expected: PASS, coverage ≥ 90%. (`db-postgres`' `ports.db.test.ts` runs only under `test:db`, on a
dev branch: run `pnpm --filter @jairus/db-postgres test:db` when `apps/cli/.env.local` is present;
the column is unchanged, so it reads and writes as before.)

- [ ] **Step 9: READMEs**
  - `packages/domain/README.md` *identity* table: `AuthAdminPort` row "`createUser`, `deleteUser`,
    `setAdminAccess(userId, granted)`, `ban(userId, reason)`, `unban`, `revokeSessions`. Admin app
    only, on a staff session".
  - `packages/branding/README.md` *What validation guarantees*: `| Paid plans name their price variable with an environment variable name (UPPER_SNAKE_CASE), unique; free plans have null | "pro-price" |`;
    *Rules* "maps plan ids to the billing provider's price ids (`priceIds()` …)".
  - `packages/infra/auth-neon/README.md` *Behaviour*, Admin API: "`createUser` (Neon role `user`),
    `removeUser`, `setAdminAccess` (Neon `setRole`: `admin` when granted, `user` when revoked),
    `banUser` / `unbanUser`, `revokeUserSessions`."
  - `packages/infra/db-postgres/README.md` *Deferred*, new row:
    `| Rename the stripe_customer_id columns (app.subscription, app.billing_customer) to billing_customer_id | the domain calls it billingCustomerId, but renaming a column is a contract migration, which core migrations may only do in a major release (CONTRACT_MIGRATIONS in migrate.test.ts) | The first major release: a migration renaming both columns (and the primary key of billing_customer), listed in CONTRACT_MIGRATIONS, and the schema's column names |`.
  - Header test counts of every touched package.

- [ ] **Step 10: Changeset** — `.changeset/vendor-neutral-core-names.md`:

```md
---
"@jairus/domain": minor
"@jairus/application": minor
"@jairus/branding": minor
"@jairus/testing": minor
"@jairus/db-postgres": patch
"@jairus/billing-stripe": patch
"@jairus/auth-neon": patch
---

**Breaking** — the core names no vendor.

- `@jairus/domain`: `Subscription.stripeCustomerId`, `BillingEvent.stripeCustomerId` and the `applyProviderState` field are now `billingCustomerId`; `AuthAdminPort.setProviderRole(userId, role)` is now `setAdminAccess(userId, granted)`.
- `@jairus/branding`: a plan's `priceEnv` may be any environment variable name in UPPER_SNAKE_CASE (it no longer has to start with `STRIPE_PRICE_`).
- `@jairus/application`: staff billing messages say "paid subscription"; the soft-delete audit metadata key is `billingCustomersDeleted`.
- `@jairus/testing`: `fakeAuthAdmin` records `setAdminAccess:<userId>:<true|false>`.
- `@jairus/db-postgres`, `@jairus/billing-stripe`, `@jairus/auth-neon` follow the renames. The database columns are unchanged (`stripe_customer_id`); no migration.
```

- [ ] **Step 11: Reports, register, repo map, stage**

```bash
pnpm build:packages
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.`; the register gains the `db-postgres` Deferred row.

### Task 12: Register and gate

**Files:** `dev-tools/decisions/open-items.md`, and whatever `pnpm docs:open-items` / `pnpm docs:map` regenerate.

- [ ] **Step 1: Close the findings** — in *Architecture audit findings*, set the *Status* of H-1, H-6,
  H-7, H-8, H-10 and H-13 to **Done (2026-10-18)**.
- [ ] **Step 2: Closed log** — append one row per finding (date `2026-10-18`):

| Item | How it was proven |
|---|---|
| H-7: one copy of each helper. `infra-kit` holds `isOutage` (with `countsAsFailure` built on it) and `isSensitiveKey`; `errors-sentry`'s `isReportable` is gone; `auth-neon` has one `Outcome<T>`; `domain` holds `addDays`; `application` one `requireReason`; `normalizeEmail` replaces the inline copies (application, guards) | `infra-kit` tests for `isOutage` and the `isSensitiveKey` key table; `reason.test.ts`; `addDays` test; the Task 5 and Task 6 `git grep` proofs print no copy |
| H-8: deadlines cancel requests. `email-resend` passes the signal to Resend; `billing-stripe` aborts Stripe's request through a fetch-based client reading the deadline from an `AsyncLocalStorage` (Stripe's options take no signal); `auth-neon` passes it in every call's `fetchOptions` | tests: the Resend SDK and the request receive the signal and it aborts at the deadline (stubbed and real SDK); Stripe's HTTP request is aborted at the deadline (real SDK, stubbed `fetch`); every Neon SDK call receives an aborting signal. Neon's server SDK does not forward it yet: Deferred in `auth-neon` |
| H-13: tests read only their package. `product-check.test.ts` reads a fixture `@jairus/ui`; the price-variable check moved from `branding.test.ts` to `repo-tools` (`test/product-env.test.ts`) | `git grep` finds no `repoRoot` or root reads in `packages/config/src` and `branding/src`; the repository check fails on a planted `turbo.json` change |
| H-6: no vendor type in a provider's API. `auth-neon` `Auth` is `{ authPort, routeHandler }` (internals in a registry), `sessionMiddleware` on `Request`/`Response`; `StripeClient` and the `client` options are internal; `db-postgres`' options no longer import the driver | `git grep` for `@neondatabase`, `next/server`, `stripe`, `resend`, `drizzle-orm` in `packages/infra/*/api/*.d.ts` prints nothing; the `Auth` keys test |
| H-10: public APIs narrowed (application root and `/shared`, domain, `defineBranding` only, billing-stripe, errors-sentry, observability-otel, auth-neon) | runtime entry-point tests in each package; reviewed `api/` reports; changeset `narrow-public-api` |
| H-1: vendor-neutral core: `billingCustomerId`, `setAdminAccess`, a vendor-free `priceEnv` rule, comments and messages. The `stripe_customer_id` columns keep their name until a major (Deferred in `db-postgres`) | `git grep -i "stripe\|neon\|resend\|better auth\|sentry"` over `domain`, `application` and `branding` sources prints nothing; `db:generate` reports no schema change; branding accepts `PRICE_BASIC` |

- [ ] **Step 3: Regenerate, stage, gate**

```bash
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
UI_BROWSER_CHANNEL=msedge pnpm gate
```

Expected: `gate:core` and `gate:dev` pass (architecture, publish settings, API reports, builds, every
package's tests at ≥ 90% coverage, the repo map and register up to date, the design review).

---

## Sub-plan 1c — Use-case corrections

**Status:** Done (2026-10-18). H-3, H-4 and H-5 are closed in the register, and D-6 is implemented.

**Why:** The audit (register, 2026-10-17) found use cases that break the core's own rules. A guard
writes data without an audit row (H-3). Some writes have no audit row, or have it in another
transaction, and one factory is not `async` (H-4). Policy sits inside adapters, so another vendor
would have to copy it (H-5). Decision D-6 also needs work: staff accounts get an emailed
set-password link, so no admin ever chooses or knows a staff password. Sub-plan 1d opens registries
over these use cases, so they are corrected first.

**What the code shows (verified 2026-10-18, after 1b):**
- **H-3 holds.** `packages/guards/src/guards.ts` `admitSignedIn` (lines 145–153) calls
  `r.profiles.ensureMember` inside `deps.db.withUser` and records no audit row. The webhook path
  (`application/src/identity/handle-auth-event.ts`, `user.created`) does audit
  `IDENTITY_EVENTS.PROFILE_CREATED`. `guards` may depend only on `@jairus/domain`
  (`ALLOWED_DEPENDENCIES`), so the guard cannot import a use case: the use case is injected.
- **H-4 holds, in all four parts.**
  - `makeStartCheckout` (`billing/checkout.ts`) records the billing customer with no audit row.
  - `BILLING_EVENTS.CHECKOUT_STARTED` is used nowhere: `git grep` finds it only in
    `domain/src/billing/events.ts` and the domain API report.
  - `makeSetCancelAtPeriodEnd` (`billing/staff-billing.ts`) and `makeUpdateOwnName`
    (`identity/update-own-name.ts`) write their audit row after the provider call, in a separate
    transaction.
  - `makeHandleBillingEvent` returns `((event) => tracer.withSpan(…))`, which is not `async`.

  The application README lists these as "exceptions as the code stands" (catalogue rows and
  *Rules*). One part cannot be fixed as worded. `makeUpdateOwnName` and `makeSetCancelAtPeriodEnd`
  change state only at a provider, so there is no local write to share a transaction with. The
  core's tested rule is that no provider call runs inside a transaction: the `@jairus/testing`
  provider fakes throw if one does. These two use cases therefore use `makeCreateStaff`'s pattern
  instead. The provider changes first, then the audit row is written. If the row fails, the
  provider change is undone. A failed undo is reported.
- **H-5 holds, item by item:**
  - *Auth route allowlists:* `PORTAL_AUTH_ROUTES` and `ADMIN_AUTH_ROUTES` in
    `infra/auth-neon/src/auth.ts:49-54` decide which app may sign up. That is policy.
  - *Password-reset hiding:* `auth.ts:142-143` turns every error except `invalid-redirect`,
    `unavailable` and `rate-limited` into success. That is the no-enumeration policy.
  - *Sign-up and verification settings:* `provisioning.ts:63-70` hard-codes
    `require_email_verification`, `send_verification_email_on_*` and `disable_sign_up: false`.
  - *Status-to-entitlement mapping:* `billing-stripe/src/normalise.ts` `STATUS` decides that
    `unpaid` and `incomplete` keep the plan, and `paused` and `incomplete_expired` grant nothing.
  - *The `applyProviderState` merge rule* is in `db-postgres/src/repos/billing.ts:42-60`: no row
    and no tier means no write, and an unknown tier or customer keeps the stored one. A second copy
    is in `testing/src/fakes.ts:288-301`.
  - *The rate-limit key rule* is `rate-limit-memory/src/rate-limit.ts:27-30`. It refuses keys
    containing `@` and unsound rules. This item is only **partly** policy: it checks the port's
    contract. The rule moves to the domain (`assertRateLimitRequest`), and the provider keeps
    calling it, so every `RateLimitPort` enforces the same contract. The guards' key formats
    (`user:`, `ip:`, `account:`) are already in the policy point (`@jairus/guards`) and stay
    there.
- **D-6: the current flow.** `CreateStaffInput` has a `password`, chosen by the admin.
  `makeCreateStaff` passes it to `AuthAdminPort.createUser`, and nothing forces a change at first
  sign-in. The admin mock's Staff dialog (`dev-tools/design/src/mockups/admin.tsx:467-470`) shows
  the same thing as a "Temporary password" field and a `Gap` note. Facts found in the code:
  - `AuthPort.requestPasswordReset({ email, redirectTo })` exists. Neon delivers its link through
    the `send.magic_link` webhook as `link.requested` (purpose `password-reset`), and
    `makeHandleAuthEvent` sends it as the `auth.password-reset` email.
  - `ADMIN_AUTH_ROUTES` already serves `request-password-reset` and `reset-password[/*]`.
  - Better Auth 1.7.6, behind the SDK, makes `admin.createUser`'s `password` optional: "If not
    provided, the user will be created without a credential account".
  - Its `resetPassword` creates the credential account when none exists (`password.mjs`:
    `findCredentialAccount` → `createAccount`).
  - The reset token lives `resetPasswordTokenExpiresIn`, which defaults to 3600 s, and is
    consumed on use.
  - The token is the auth service's own, so **no new token store is needed**.
  - The emailed address must also count as verified. Sign-in requires verification
    (`applyAuthSettings`), and the admin app serves no `email-otp/*` path, while `AuthPort` has
    no verify call (Deferred in `auth-neon`). An unverified staff account could never sign in.
- **The 1c carries hold:**
  - `guards.ts:4` and `:134-136` say "Neon".
  - `testing/src/fakes.ts:56` says `neon_auth."user"`.
  - `testing/src/fakes.ts:161` and `:242` compare emails with `toLowerCase()` and no trim.
  - `testing/src/repos.test.ts:7` has `const DAY = 86_400_000`.
  - "Stripe" is in the titles at `application/src/billing/billing.test.ts:48,120,140,183` and
    `tenancy/tenancy.test.ts:215`.
  - **The carry list is partly incomplete.** These were found too:
    - `guards.test.ts:84` ("BEFORE Neon is called");
    - `tenancy.test.ts:243` (`15 * 86_400_000`);
    - test data `STRIPE_PRICE_PRO` in `application/src/billing/billing.test.ts:21`;
    - test data `STRIPE_PRICE_*` in `domain/src/billing/billing.test.ts:45,53`.

    All of these are included. The `STRIPE_PRICE_*` values in `branding/src/*.test*` stay: they
    mirror the sample product's environment-variable names, and the product zone may name its
    vendor.
- **The API-report write mode does not exist.** `release-tools/bin/api-report.mjs` only compares;
  each package's `build` writes `api/*.d.ts`. As in 1b, `pnpm build:packages` regenerates the
  reports, staging marks them reviewed, and `pnpm api:check` passes on the staged reports.
- The apps' composition roots are still `export {}`, and `plugins/` holds only a README. No app
  wiring changes; each README's *Wiring* example is updated.

**Design:**
- **H-3: guards read; use cases write.**
  - New `makeEnsureMemberProfile({ db })` in `application/identity`. It returns the existing
    profile, or creates a member profile with its `user.profile_created` audit row (`metadata: {
    via: "sign-in" }`) in one transaction.
  - `GuardDeps` gains `ensureMemberProfile`. It is required for the portal: `createGuards` throws
    without it. The admin app never calls it.
  - `GuardDeps.db` narrows to `Pick<DbPort, "transaction">`. `admitSignedIn` reads through `read`.
- **H-4: every change has its audit row.**
  - `makeStartCheckout` records the customer mapping and a `checkout.started` row (`metadata: {
    plan }`) in one transaction, before the checkout exists.
  - Provider-only changes (`makeUpdateOwnName`, `makeSetCancelAtPeriodEnd`) call the provider,
    then write the audit row. If the row fails, the provider is restored to the last known value:
    the session's name, or the synced `cancelAtPeriodEnd`. If the restore also fails, the use case
    throws a `ConflictError` that says so.
  - `makeHandleBillingEvent` becomes `async`.
- **H-5: adapters translate; the core decides.**
  - *Billing (domain):* `ProviderSubscriptionStatus` holds the provider's eight states in neutral
    words (`active`, `trialing`, `past_due`, `unpaid`, `incomplete`, `expired`, `paused`,
    `canceled`). `subscriptionStatusOf` (the entitlement rule) maps them to the stored
    `SubscriptionStatus`, which keeps its four values, so there is no migration.
    `mergeProviderState` is the merge rule.
  - *Billing (ports and providers):* `BillingEvent.status` becomes `ProviderSubscriptionStatus`.
    `SubscriptionRepo.applyProviderState` is replaced by `save(orgId, state)`, a plain write.
    `makeHandleBillingEvent` applies both rules. `billing-stripe` only renames statuses.
    `db-postgres` and the fake only store.
  - *Auth (domain):* `AuthCapability` (`sign-in`, `sign-up`, `social-sign-in`, `password-reset`,
    `account`) and `AUTH_CAPABILITIES[app]` live in the domain.
  - *Auth (`auth-neon`):* `routeHandler(capabilities)` maps vendor paths to capabilities
    (`capabilityOf`, internal). The organization and admin plugin paths are never served. The
    served paths are the same as today for both apps.
  - *Password reset:* `AuthPort.requestPasswordReset` returns the auth service's answer. The new
    `makeRequestPasswordReset` hides unknown emails.
  - *Provisioning:* `AuthSettings` gains a required `signUp: { enabled, requireEmailVerification }`.
    `apps/cli` fills it when it is built (`cli-9695`).
  - *Rate limits:* `assertRateLimitRequest` lives in the domain, and `rate-limit-memory` calls it.
- **D-6: the set-password link through the auth service's reset flow. No new token store.**
  - `AuthAdminPort.createUser({ email, name })` takes no password. Its contract: the account has no
    password, and its email counts as verified, because only the owner of the mailbox can use the
    link. `auth-neon` sends `data: { emailVerified: true }`.
  - `makeCreateStaff` gains two dependencies: `auth: Pick<AuthPort, "requestPasswordReset">`, the
    admin app's `AuthPort`, and `setPasswordUrl`, the admin page that receives the token.
  - **Order:** check the role → create the account → grant admin access → request the link →
    write the staff role and the `staff.created` row (`metadata: { role, passwordSetup:
    "emailed-link" }`) in one transaction.
  - **Failure:** any failure after the account exists deletes it (the existing compensation), so a
    staff account exists only once its link was sent. A link already sent for a deleted account
    leads nowhere.
  - **Expiry:** the link lasts as long as the auth service's reset token (3600 s by default, used
    once), and the email shows the expiry from the event. After the link expires, the staff member
    uses *Forgot password* on the admin sign-in page, which is the same flow. A "resend link" button
    is a Deferred item for the admin stage.
  - **The email:** `auth.password-reset` is worded for a first password and a reset alike ("Set your
    <brand> password"), because the webhook cannot tell the two apart.
  - **The mock:** the admin mock's Staff dialog drops the password field.
- **Carries:**
  - Neutral wording in `guards`, `testing` and the application and domain tests.
  - `@jairus/testing` compares emails through `normalizeEmail`.
  - `fakeClock` gains `advanceDays(days)`, built on `addDays`, so tests count days through the
    domain's day.
- **Changesets** use the fixed `@jairus/*` group. A breaking change is a `minor` with
  "**breaking**" in the text (pre-1.0).

### File map

| Action | Path | Responsibility | Task |
|---|---|---|---|
| Create | `packages/application/src/identity/ensure-member-profile.ts` | `makeEnsureMemberProfile` | 13 |
| Modify | `packages/application/src/identity/{ports,index,identity.test}.ts` | `EnsureMemberProfile`, `RequestPasswordReset`; tests | 13, 14, 16 |
| Modify | `packages/guards/src/{guards,guards.test}.ts` | the guard calls the injected use case; neutral wording | 13 |
| Modify | `packages/application/src/billing/{checkout,staff-billing,handle-billing-event,billing.test}.ts`, `src/identity/update-own-name.ts` | audit rows, compensation, `async` | 14, 15, 18 |
| Modify | `packages/domain/src/billing/{entities,ports,billing.test}.ts` | provider status, entitlement and merge rules; `SubscriptionRepo.save` | 15, 18 |
| Modify | `packages/infra/billing-stripe/src/{normalise,normalise.test,billing,billing.test}.ts` | rename statuses only | 15 |
| Modify | `packages/infra/db-postgres/src/{repos/billing,ports.db.test}.ts` | `save` | 15 |
| Modify | `packages/testing/src/{fakes,repos.test}.ts` | `save`; `createUser` without a password; `normalizeEmail`; `advanceDays` | 15, 17, 18 |
| Modify | `packages/domain/src/identity/{entities,ports,identity.test}.ts`, `src/shared/{ports,shared.test}.ts` | `AuthCapability`, `AUTH_CAPABILITIES`, `assertRateLimitRequest`, port contracts | 16, 17 |
| Create | `packages/application/src/identity/password-reset.ts` | `makeRequestPasswordReset` | 16 |
| Modify | `packages/infra/auth-neon/src/{auth,auth.test,index,admin,provisioning,provisioning.test,provisioning.neon.test}.ts` | route capabilities, reset passthrough, sign-up settings, password-less `createUser` | 16, 17 |
| Modify | `packages/infra/rate-limit-memory/src/rate-limit.ts` | uses `assertRateLimitRequest` | 16 |
| Modify | `packages/application/src/rbac/{ports,staff,rbac.test}.ts` | `createStaff` with the set-password link | 17 |
| Modify | `packages/infra/email-resend/src/{templates/index.tsx,email.test.ts}` | the password-link wording | 17 |
| Modify | `dev-tools/design/src/mockups/admin.tsx` | Staff dialog without a password | 17 |
| Modify | `packages/application/src/tenancy/tenancy.test.ts` | neutral title, `advanceDays` | 18 |
| Modify | every touched README; `.changeset/*.md` (new, one per task 13–18) | docs and versioning | 13–18 |
| Modify | `dev-tools/decisions/open-items.md` | register | 19 |

Every task runs from the repository root and ends staged, never committed. The reports step is
always: `pnpm build:packages` (writes every `api/*.d.ts`), `pnpm check:architecture`,
`pnpm docs:map`, `git add -A -- . ':!.env.example'`, then `pnpm api:check` (passes once the
regenerated reports are staged).

### Task 13: Guards read; the member-profile fallback is an audited use case (H-3)

**Files:**
- Create: `packages/application/src/identity/ensure-member-profile.ts`
- Modify: `packages/application/src/identity/{ports,index,identity.test}.ts`, `packages/application/README.md`
- Modify: `packages/guards/src/{guards,guards.test}.ts`, `packages/guards/README.md`
- Create: `.changeset/member-profile-use-case.md`
- Regenerated: `packages/application/api/*.d.ts`, `packages/guards/api/index.d.ts`

**Interfaces:**
- Produces (`@jairus/application/identity`): `type EnsureMemberProfile = (identity: Pick<AuthIdentity, "userId">) => Promise<UserProfile>`;
  `makeEnsureMemberProfile(deps: { db: Pick<DbPort, "withUser"> }): EnsureMemberProfile`.
- Changes (`@jairus/guards`): `GuardDeps.db: Pick<DbPort, "transaction">` (was `"withUser" | "transaction"`);
  new `GuardDeps.ensureMemberProfile?: (identity: Pick<AuthIdentity, "userId">) => Promise<UserProfile>`
  (required when `app` is `"portal"`; `createGuards` throws without it).

- [ ] **Step 1: Write the failing use-case tests.** In `packages/application/src/identity/identity.test.ts`:
  - Change the import from `"."` to:
    `import { makeEnsureMemberProfile, makeHandleAuthEvent, makeSuspendUser, makeUnsuspendUser, makeUpdateOwnName } from "."`
  - Add this block after the `describe("handleAuthEvent", …)` block:

```ts
describe("ensureMemberProfile", () => {
  const newcomer = "00000000-0000-4000-8000-0000000000c3"

  it("creates a missing member profile once, with its audit row", async () => {
    const fake = seeded()
    const ensure = makeEnsureMemberProfile({ db: fake.db })
    const created = await ensure({ userId: newcomer })
    expect(created).toMatchObject({ userId: newcomer, staffRole: null, suspendedAt: null })
    await expect(ensure({ userId: newcomer })).resolves.toEqual(created)
    expect(fake.state.audit).toEqual([
      expect.objectContaining({
        orgId: null,
        actorUserId: newcomer,
        actorKind: "system",
        action: "user.profile_created",
        targetType: "user",
        targetId: newcomer,
        metadata: { via: "sign-in" },
      }),
    ])
  })

  it("returns an existing profile untouched, whatever its audience", async () => {
    const fake = seeded()
    await expect(makeEnsureMemberProfile({ db: fake.db })({ userId: ids.staff })).resolves.toMatchObject({ staffRole: "super_admin" })
    expect(fake.state.audit).toHaveLength(0)
  })

  it("rolls the profile back when its audit write fails", async () => {
    const fake = seeded()
    fake.failNextAudit()
    await expect(makeEnsureMemberProfile({ db: fake.db })({ userId: newcomer })).rejects.toThrow(/injected/)
    expect(fake.state.profiles.has(newcomer)).toBe(false)
  })
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/application exec vitest run src/identity/identity.test.ts`
Expected: FAIL: `makeEnsureMemberProfile is not a function`.

- [ ] **Step 3: Implement the use case**
  - `src/identity/ports.ts`: the import becomes
    `import type { AuthIdentity, AuthProviderEvent, Id, Session, UserProfile } from "@jairus/domain"`;
    after `HandleAuthEvent` add:

```ts
/** Portal sign-in fallback: the caller's profile, created as a member's (with its audit row) when the
 *  user.created webhook has not arrived yet. An existing profile is returned as it is. */
export type EnsureMemberProfile = (identity: Pick<AuthIdentity, "userId">) => Promise<UserProfile>
```

  - Create `src/identity/ensure-member-profile.ts`:

```ts
// The portal's sign-in fallback (decision 0001 F10): the user.created webhook may arrive after the
// first sign-in, so the guard asks for the profile here. Created once, with its audit row, in the
// caller's own scope.
import { IDENTITY_EVENTS, type DbPort } from "@jairus/domain"
import type { EnsureMemberProfile } from "./ports"

export function makeEnsureMemberProfile(deps: { db: Pick<DbPort, "withUser"> }) {
  return (async ({ userId }) =>
    deps.db.withUser(userId, async (repos) => {
      const existing = await repos.profiles.get(userId)
      if (existing) return existing
      const profile = await repos.profiles.ensureMember(userId)
      await repos.audit.record({
        orgId: null,
        actorUserId: userId,
        actorKind: "system",
        action: IDENTITY_EVENTS.PROFILE_CREATED,
        targetType: "user",
        targetId: userId,
        metadata: { via: "sign-in" },
      })
      return profile
    })) satisfies EnsureMemberProfile
}
```

  - `src/identity/index.ts` becomes:

```ts
export { makeHandleAuthEvent } from "./handle-auth-event"
export * from "./ensure-member-profile"
export * from "./ports"
export * from "./suspend-user"
export * from "./update-own-name"
export { MAX_REASON_LENGTH } from "../shared/reason"
```

- [ ] **Step 4: Run them and see them pass**

Run: `pnpm --filter @jairus/application exec vitest run src/identity/identity.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the failing guard tests.** In `packages/guards/src/guards.test.ts`, inside `world()`:
  - Delete the `ensureMember` entry of `repos.profiles` (the guard no longer writes).
  - After `const signOut = …`, add:

```ts
  const ensureMemberProfile = vi.fn(async ({ userId }: { userId: string }) => {
    const p = { userId, staffRole: null, suspendedAt: null, createdAt: T0 }
    profiles.set(userId, p)
    return p
  })
```

  - Replace the `deps` builder with:

```ts
  const deps = (app: AuthApp, extra: Partial<GuardDeps> = {}, fallback = app === "portal"): GuardDeps => ({
    app,
    auth: { getIdentity: async () => (signedIn ? identities.get(signedIn)! : null), signOut },
    read: {
      withUser: async (_u, fn) => fn(repos as never),
      withOrg: async (userId, orgId, fn) => {
        const role = memberships.get(`${userId}:${orgId}`)
        if (!role) throw new ForbiddenError("You are not a member of this organization")
        return fn(repos as never, { role })
      },
    },
    db: { transaction: async (fn) => fn(repos as never) },
    catalog: { read: async (fn) => fn(repos as never) },
    rateLimit: { consume: vi.fn(async () => ({ ok: true, retryAfterSec: 0 })) },
    activeOrgId: async () => ORG,
    actionLimits: { invite: { limit: 20, windowSec: 3600 } },
    ...(fallback ? { ensureMemberProfile } : {}),
    ...extra,
  })
```

  - The `return` of `world()` becomes
    `return { identities, profiles, memberships, roles, deps, signOut, ensureMemberProfile, signIn: (id: string | null) => (signedIn = id) }`.
  - The first matrix test's title becomes
    `"A/B: a wrong-app account is refused BEFORE the auth service is called; unknown emails pass"`.
  - Replace the `"D/E: …"` test with:

```ts
  it("D/E: the post-check signs a wrong-app account out; the portal asks for a missing member profile, the admin app never does", async () => {
    const w = world()
    const portal = createGuards(w.deps("portal"))
    const admin = createGuards(w.deps("admin", { ensureMemberProfile: w.ensureMemberProfile }))
    expect(await portal.admitSignedIn(w.identities.get("staff-1")!)).toBe(false)
    expect(await admin.admitSignedIn(w.identities.get("member-1")!)).toBe(false)
    expect(w.signOut).toHaveBeenCalledTimes(2)

    expect(await admin.admitSignedIn(w.identities.get("new-1")!)).toBe(false)
    expect(w.ensureMemberProfile).not.toHaveBeenCalled()
    expect(w.profiles.has("new-1")).toBe(false)
    expect(await portal.admitSignedIn(w.identities.get("new-1")!)).toBe(true)
    expect(w.ensureMemberProfile).toHaveBeenCalledTimes(1)
    expect(w.ensureMemberProfile).toHaveBeenCalledWith(w.identities.get("new-1"))
    expect(w.profiles.get("new-1")?.staffRole).toBeNull()

    expect(await portal.admitSignedIn(w.identities.get("member-1")!)).toBe(true)
    expect(w.ensureMemberProfile).toHaveBeenCalledTimes(1)
    expect(await admin.admitSignedIn(w.identities.get("staff-1")!)).toBe(true)
    expect(await portal.admitSignedIn({ ...w.identities.get("member-1")!, banned: true })).toBe(false)
  })

  it("the portal's guards need the member-profile fallback; the admin app's do not", () => {
    const w = world()
    expect(() => createGuards(w.deps("portal", {}, false))).toThrow(/ensureMemberProfile/)
    expect(() => createGuards(w.deps("admin"))).not.toThrow()
  })
```

- [ ] **Step 6: Run them and see them fail**

Run: `pnpm --filter @jairus/guards exec vitest run src/guards.test.ts`
Expected: FAIL. The guard has no profile writer any more (`r.profiles.ensureMember is not a function`),
and `createGuards` does not throw without the fallback.

- [ ] **Step 7: Implement in the guard** (`packages/guards/src/guards.ts`)
  - Lines 4–7 of the header comment become:

```ts
// The auth service accepts a session in either app (decision 0001 F7), so app isolation is decided
// here, on every request, from our own data: the profile's audience (staff / member / suspended) and,
// for staff, the role's permissions. Nothing is cached across requests: a suspension or a permission
// change applies on the next request (F8, F9-H). Guards only read: the portal's missing-profile
// fallback is a use case, injected as ensureMemberProfile.
```

  - Add `type UserProfile,` to the `@jairus/domain` import (after `type Session,`).
  - In `GuardDeps`, replace the `db` member and its comment with:

```ts
  /** The sign-in pre-check: the audience by email. */
  db: Pick<DbPort, "transaction">
  /** Portal only, and required there: creates a missing member profile with its audit row
   *  (`makeEnsureMemberProfile` from @jairus/application/identity). The admin app never creates one. */
  ensureMemberProfile?: (identity: Pick<AuthIdentity, "userId">) => Promise<UserProfile>
```

  - At the top of `createGuards`, before `const memo = …`, add:

```ts
  // A member whose user.created webhook has not arrived yet is admitted only through the fallback.
  if (deps.app === "portal" && !deps.ensureMemberProfile) {
    throw new Error("The portal's guards need ensureMemberProfile (makeEnsureMemberProfile)")
  }
  const ensureMemberProfile = deps.app === "portal" ? deps.ensureMemberProfile : undefined
```

  - Replace the `checkSignIn` doc comment with:

```ts
  /** Before calling AuthPort.signInWithEmail: false for an account of the other app (or suspended),
   *  so the action answers SIGN_IN_FAILED without calling the auth service and no session is created.
   *  Unknown emails pass: the auth service answers them. */
```

  - Replace `admitSignedIn` (comment and body) with:

```ts
  /** After a successful sign-in: the post-check. The portal asks for a missing member profile (the
   *  user.created webhook may not have arrived, F10); the admin app never does (staff come only from
   *  createStaff). On refusal it signs out, and the action answers SIGN_IN_FAILED. */
  async function admitSignedIn(identity: AuthIdentity): Promise<boolean> {
    const existing = await deps.read.withUser(identity.userId, (r) => r.profiles.get(identity.userId))
    const profile = existing ?? (ensureMemberProfile ? await ensureMemberProfile(identity) : null)
    if (!identity.banned && admits(deps.app, audienceOf(profile))) return true
    await deps.auth.signOut()
    return false
  }
```

- [ ] **Step 8: Prove the guard no longer writes**

```bash
grep -nE "ensureMember\(|\.record\(|db\.withUser|Neon" packages/guards/src/guards.ts packages/guards/src/guards.test.ts
```

Expected: no output.

- [ ] **Step 9: Test, lint and type-check**

```bash
pnpm --filter @jairus/application --filter @jairus/guards test
pnpm --filter @jairus/application --filter @jairus/guards lint
pnpm --filter @jairus/application --filter @jairus/guards type-check
```

Expected: all pass, with coverage at 90% or more in each package (guards stays at 100%).

- [ ] **Step 10: READMEs**
  - `packages/application/README.md`:
    - Header: the test count and coverage from Step 9.
    - *Where things go*, identity line: `ports.ts · handle-auth-event.ts · ensure-member-profile.ts · update-own-name.ts · suspend-user.ts · identity.test.ts`.
    - *Public API*, the `/identity` row: add `makeEnsureMemberProfile` after `makeHandleAuthEvent`
      and `EnsureMemberProfile` to the types.
    - Catalogue: add a row after `makeHandleAuthEvent`:
      `| identity | \`makeEnsureMemberProfile\` | portal guard (\`admitSignedIn\`), the caller's own scope | The sign-in fallback when the \`user.created\` webhook lags: the existing profile, or a member profile created with its \`user.profile_created\` audit row in one transaction |`.
    - *Rules*, atomicity bullet: "rolls back profile creation (webhook and sign-in fallback), …".
    - *Testing*: the count from Step 9.
  - `packages/guards/README.md`:
    - Header: the test count from Step 9.
    - Wiring example: add `import { makeEnsureMemberProfile } from "@jairus/application/identity"`,
      and pass `ensureMemberProfile: makeEnsureMemberProfile({ db }),` after `auth, read, db, …`.
    - Option table: the `db` row becomes `| \`db\` | \`Pick<DbPort, "transaction">\`: the sign-in audience check |`.
      After it, add `| \`ensureMemberProfile\` | portal only, required there (\`createGuards\` throws without it): \`makeEnsureMemberProfile({ db })\` from \`@jairus/application/identity\`, which creates a missing member profile with its audit row |`.
    - *Guards*, the `admitSignedIn` row: "The post-check. The **portal** asks `ensureMemberProfile`
      for a missing member profile (the `user.created` webhook may lag, F10; the use case writes it
      with its audit row); the admin app never does (staff come only from `createStaff`). On refusal
      (wrong app, suspended, banned, no profile) it **signs out itself** and returns `false`; the
      action answers `SIGN_IN_FAILED`."
    - *Rules*: add `- [test] **Guards only read.** A write the edge needs (the portal's missing profile) is a use case passed in as a dependency, so it is audited like every other write.`
    - *Testing*, the D/E line: "D/E: the post-check signs out; the portal asks `ensureMemberProfile`
      for a missing profile, the admin app never does; the portal's guards refuse to start without it".
    - *Maintenance*, the `GuardDeps` row stays as it is.

- [ ] **Step 11: Changeset**: `.changeset/member-profile-use-case.md`:

```md
---
"@jairus/application": minor
"@jairus/guards": minor
---

The portal's sign-in fallback is an audited use case; guards only read.

- `@jairus/application`: new `makeEnsureMemberProfile` (`EnsureMemberProfile`). It returns the caller's profile, or creates a member profile with its `user.profile_created` audit row in one transaction.
- `@jairus/guards`: **breaking**. `GuardDeps.db` is `Pick<DbPort, "transaction">`. The portal passes `ensureMemberProfile` (`createGuards` throws without it), and `admitSignedIn` calls it instead of writing the profile itself.
```

- [ ] **Step 12: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the application identity and root reports and the guards
report changed, and they are staged).

### Task 14: Every change has its audit row (H-4)

**Files:**
- Modify: `packages/application/src/billing/{checkout,staff-billing,handle-billing-event,billing.test}.ts`
- Modify: `packages/application/src/identity/{update-own-name,identity.test}.ts`, `packages/application/README.md`
- Create: `.changeset/audit-gaps.md`

**Interfaces:** the use-case types do not change. The behaviour changes:
- `makeStartCheckout` writes `checkout.started` (actor: the owner; `metadata: { plan }`) in the
  transaction that records the customer mapping, before the checkout exists.
- `makeSetCancelAtPeriodEnd` and `makeUpdateOwnName` undo the provider change when the audit row
  cannot be written. A failed undo throws a `ConflictError`.
- `makeHandleBillingEvent` returns an `async` function.

- [ ] **Step 1: Write the failing tests**
  - `packages/application/src/billing/billing.test.ts`:
    - The import from `@jairus/domain` becomes
      `import { ForbiddenError, noopTracer, PERMISSIONS, type BillingEvent, type PlanDef, type TracerPort } from "@jairus/domain"`.
    - In `"resolves the price server-side, …"`, after the `billing.calls` assertion, add:

```ts
    expect(fake.state.audit.map((a) => [a.action, a.orgId, a.actorUserId, a.actorKind, a.metadata])).toEqual([
      ["checkout.started", orgId, ids.member, "user", { plan: "pro" }],
      ["checkout.started", orgId, ids.member, "user", { plan: "basic" }],
    ])
```

    - After that test, add:

```ts
  it("records the customer and its audit row together, before the checkout exists", async () => {
    const { fake, orgId } = orgWorld()
    const billing = fakeBilling(fake)
    const start = makeStartCheckout({ db: fake.db, billing: billing.port, catalog, newId: idGenerator() })
    fake.failNextAudit()
    await expect(start(owner, orgId, "pro", urls)).rejects.toThrow(/injected/)
    expect(fake.state.customers).toEqual([])
    expect(billing.calls).toEqual([`createCustomer:${orgId}`])
    await start(owner, orgId, "pro", urls)
    expect(fake.state.customers).toHaveLength(1)
    expect(billing.calls.filter((c) => c.startsWith("createCheckout"))).toHaveLength(1)
  })
```

    - In `describe("handleBillingEvent", …)`, add:

```ts
  it("fails as a rejected promise, never a synchronous throw", async () => {
    const { fake, orgId } = orgWorld()
    const tracer: TracerPort = { ...noopTracer, withSpan: () => { throw new Error("tracer down") } }
    const handle = makeHandleBillingEvent({ system: fake.system, tracer })
    let result: Promise<unknown> | undefined
    expect(() => (result = handle(checkout(orgId)))).not.toThrow()
    await expect(result).rejects.toThrow(/tracer down/)
  })
```

    - Replace the test `"schedules cancellation through Stripe (outside any transaction), then audits"` with:

```ts
  it("changes cancellation at the billing provider (outside any transaction), then audits", async () => {
    const { fake, orgId } = orgWorld()
    const billing = fakeBilling(fake)
    const setCancel = makeSetCancelAtPeriodEnd({ admin: fake.admin, billing: billing.port, newId: idGenerator() })
    await expect(setCancel(actor, { orgId, cancel: true })).rejects.toThrow(/no paid subscription/)
    fake.state.subscriptions.set(orgId, { id: "s1", orgId, tier: "pro", status: "active", billingCustomerId: "cus_1", currentPeriodEnd: null, cancelAtPeriodEnd: false })
    await setCancel(actor, { orgId, cancel: true })
    expect(billing.calls).toEqual(["setCancelAtPeriodEnd:cus_1:true"])
    expect(fake.state.subscriptions.get(orgId)?.cancelAtPeriodEnd).toBe(false)
    expect(fake.state.audit.at(-1)).toMatchObject({ action: "subscription.cancel_at_period_end_set", metadata: { cancel: true } })
    billing.noLiveSubscription()
    await expect(setCancel(actor, { orgId, cancel: false })).rejects.toThrow(/No live subscription/)
    await expect(setCancel(staffSession([], false), { orgId, cancel: true })).rejects.toBeInstanceOf(ForbiddenError)
  })

  it("restores the provider's last synced value when the audit row cannot be written", async () => {
    const { fake, orgId } = orgWorld()
    const billing = fakeBilling(fake)
    fake.state.subscriptions.set(orgId, { id: "s1", orgId, tier: "pro", status: "active", billingCustomerId: "cus_1", currentPeriodEnd: null, cancelAtPeriodEnd: false })
    fake.failNextAudit()
    await expect(makeSetCancelAtPeriodEnd({ admin: fake.admin, billing: billing.port, newId: idGenerator() })(actor, { orgId, cancel: true })).rejects.toThrow(/injected/)
    expect(billing.calls).toEqual(["setCancelAtPeriodEnd:cus_1:true", "setCancelAtPeriodEnd:cus_1:false"])
    expect(fake.state.audit).toHaveLength(0)
  })

  it("reports a change that could be neither audited nor undone", async () => {
    const { fake, orgId } = orgWorld()
    fake.state.subscriptions.set(orgId, { id: "s1", orgId, tier: "pro", status: "active", billingCustomerId: "cus_1", currentPeriodEnd: null, cancelAtPeriodEnd: false })
    let calls = 0
    const billing = {
      ...fakeBilling(fake).port,
      setCancelAtPeriodEnd: async () => {
        if (++calls === 1) return true
        throw new Error("billing provider down")
      },
    }
    fake.failNextAudit()
    await expect(makeSetCancelAtPeriodEnd({ admin: fake.admin, billing, newId: idGenerator() })(actor, { orgId, cancel: true })).rejects.toThrow(
      /could not be audited or undone/,
    )
  })
```

  - `packages/application/src/identity/identity.test.ts`:
    - The import from `@jairus/domain` becomes
      `import { err, ForbiddenError, ok, PERMISSIONS, ValidationError, type AuthError, type AuthPort, type Result } from "@jairus/domain"`.
    - In `describe("updateOwnName", …)`, add:

```ts
  it("restores the old name when the audit row cannot be written", async () => {
    const fake = seeded()
    const names: string[] = []
    const auth = { updateName: async (name: string) => (names.push(name), ok(undefined)) } as Pick<AuthPort, "updateName">
    fake.failNextAudit()
    await expect(makeUpdateOwnName({ auth, db: fake.db })(memberSession(), "Ada")).rejects.toThrow(/injected/)
    expect(names).toEqual(["Ada", "Member"])
    expect(fake.state.audit).toHaveLength(0)
  })

  it("reports a name that could be neither audited nor restored", async () => {
    const fake = seeded()
    let calls = 0
    const auth = { updateName: async () => (++calls === 1 ? ok(undefined) : err("unavailable" as const)) } as Pick<AuthPort, "updateName">
    fake.failNextAudit()
    await expect(makeUpdateOwnName({ auth, db: fake.db })(memberSession(), "Ada")).rejects.toThrow(/could not be recorded or restored/)
  })
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/application exec vitest run src/billing/billing.test.ts src/identity/identity.test.ts
```

Expected: FAIL in five places:
- no `checkout.started` rows;
- the customer is not rolled back;
- the tracer error is thrown synchronously;
- the provider and the name are not restored;
- no `could not be …` error.

- [ ] **Step 3: Implement**
  - `src/billing/checkout.ts`: replace the header comment with:

```ts
// Owner-facing billing: read the subscription, start a checkout, open the customer portal.
//
// Prices are never taken from the client: the caller sends a plan id, resolved here against the
// catalog the composition root built from @jairus/branding and env. One billing customer per
// organization, recorded in billing_customer (with the checkout's audit row) BEFORE the checkout
// exists, so every later webhook that carries only a customer id resolves to the organization; the
// payment itself is audited by the webhook. No provider call runs inside a transaction: authorise and
// read in one short transaction, call the provider, then record.
```

    The `@jairus/domain` import gains `BILLING_EVENTS,` (first). Replace `makeStartCheckout` with:

```ts
export function makeStartCheckout(deps: { db: DbPort; billing: BillingPort; catalog: BillingCatalog; newId: () => string }) {
  return (async (caller, orgId, plan, urls) => {
    const priceId = deps.catalog.priceIds[plan as PlanTier]
    if (!priceId) throw new ValidationError("That plan can't be purchased")
    const customerId =
      (await ownerCustomer(deps.db, caller, orgId)) ??
      (await deps.billing.createCustomer({ orgId, email: caller.email, idempotencyKey: `customer:${orgId}` }))
    await deps.db.withOrg(caller.userId, orgId, async (repos) => {
      await repos.billingCustomers.record(customerId, orgId)
      await repos.audit.record({
        orgId,
        actorUserId: caller.userId,
        actorKind: "user",
        action: BILLING_EVENTS.CHECKOUT_STARTED,
        targetType: "subscription",
        targetId: orgId,
        metadata: { plan },
      })
    })
    return deps.billing.createCheckout({
      orgId,
      userId: caller.userId,
      customerId,
      priceId,
      successUrl: urls.successUrl,
      cancelUrl: urls.cancelUrl,
      idempotencyKey: `checkout:${orgId}:${deps.newId()}`,
    })
  }) satisfies StartCheckout
}
```

  - `src/billing/staff-billing.ts`: replace the header comment with:

```ts
// Staff controls over subscribers (admin app, app_admin connection). Each change is audited against
// the organization, in the same transaction as the change. A change made only at the billing
// provider cannot share our transaction: the provider call comes first, then the audit row, and a
// failed audit row undoes the provider change (compensation), so no staff change stands unaudited.
```

    The `@jairus/domain` import gains `ConflictError,` (after `BILLING_EVENTS,`). Replace
    `makeSetCancelAtPeriodEnd` and its comment with:

```ts
/** Cancel at period end, or resume, through the billing provider. Our subscription row is NOT touched
 *  here: the webhook syncs it. If the audit row cannot be written, the provider is set back to the
 *  last value the webhook synced; a failed undo is reported explicitly. */
export function makeSetCancelAtPeriodEnd(deps: { admin: DbPort; billing: BillingPort; newId: () => string }) {
  return (async (actor, input) => {
    requireStaffPermission(actor, PERMISSIONS.SUBSCRIPTION_MANAGE)
    const subscription = await deps.admin.transaction((tx) => tx.subscriptions.getForOrganization(input.orgId))
    if (!subscription?.billingCustomerId) throw new ValidationError("This organization has no paid subscription")
    const customerId = subscription.billingCustomerId
    const set = (cancel: boolean) =>
      deps.billing.setCancelAtPeriodEnd({ customerId, cancel, idempotencyKey: `cancel:${input.orgId}:${deps.newId()}` })
    if (!(await set(input.cancel))) throw new ValidationError("No live subscription to change")
    try {
      await deps.admin.transaction((tx) =>
        recordStaffAudit(tx.audit, actor, {
          orgId: input.orgId,
          action: BILLING_EVENTS.CANCEL_AT_PERIOD_END_SET,
          targetType: "subscription",
          targetId: input.orgId,
          metadata: { cancel: input.cancel },
        }),
      )
    } catch (error) {
      const undone = await set(subscription.cancelAtPeriodEnd).catch(() => false)
      if (!undone) {
        throw new ConflictError(`The billing change for organization ${input.orgId} could not be audited or undone — check it at the billing provider`)
      }
      throw error
    }
  }) satisfies SetCancelAtPeriodEnd
}
```

  - `src/billing/handle-billing-event.ts`: the factory's return becomes `async`. Replace
    `return ((event) =>` with `return (async (event) =>`. The rest of the file stays the same.
  - `src/identity/update-own-name.ts` becomes:

```ts
import { ConflictError, IDENTITY_EVENTS, ValidationError, type AuthPort, type DbPort } from "@jairus/domain"
import { authFailure } from "../shared/authorization"
import type { UpdateOwnName } from "./ports"

export const MAX_NAME_LENGTH = 100

/** The name lives in the auth service; the audit row is ours. The provider call runs outside any
 *  transaction, then the audit row is written; if the row fails, the name the session holds is
 *  restored, so no change stands unaudited. A failed restore is reported explicitly. */
export function makeUpdateOwnName(deps: { auth: Pick<AuthPort, "updateName">; db: DbPort }) {
  return (async (caller, name) => {
    const trimmed = name.trim()
    if (!trimmed) throw new ValidationError("Name can't be empty")
    if (trimmed.length > MAX_NAME_LENGTH) throw new ValidationError(`Name must be at most ${MAX_NAME_LENGTH} characters`)
    const result = await deps.auth.updateName(trimmed)
    if (!result.ok) throw authFailure(result.error)
    try {
      await deps.db.withUser(caller.userId, (repos) =>
        repos.audit.record({
          orgId: null,
          actorUserId: caller.userId,
          actorKind: "user",
          action: IDENTITY_EVENTS.NAME_CHANGED,
          targetType: "user",
          targetId: caller.userId,
        }),
      )
    } catch (error) {
      const restored = await deps.auth.updateName(caller.name)
      if (!restored.ok) throw new ConflictError("Your name changed but could not be recorded or restored; try again")
      throw error
    }
  }) satisfies UpdateOwnName
}
```

- [ ] **Step 4: Run them and see them pass**

```bash
pnpm --filter @jairus/application exec vitest run src/billing/billing.test.ts src/identity/identity.test.ts
grep -rn "CHECKOUT_STARTED" packages/application/src
```

Expected: PASS. The grep prints `src/billing/checkout.ts`.

- [ ] **Step 5: Test, lint and type-check the package**

```bash
pnpm --filter @jairus/application test
pnpm --filter @jairus/application lint
pnpm --filter @jairus/application type-check
```

Expected: all pass, with coverage at 90% or more.

- [ ] **Step 6: README** (`packages/application/README.md`)
  - Header and *Testing*: the counts from Step 5.
  - Catalogue:
    - `makeUpdateOwnName` row: "Validated (1–100 characters); name changed in the auth service,
      then the audit row; if the row fails, the old name is restored (a failed restore is
      reported)".
    - `makeStartCheckout` row: "**Price resolved server-side from a plan id** (forged ids
      refused); one customer per organization, recorded **with a `checkout.started` audit row** in
      one transaction before the checkout exists; idempotency keys on provider calls. The payment
      is audited by the webhook."
    - `makeHandleBillingEvent` row: append "; `async` like every use case".
    - `makeSetCancelAtPeriodEnd` row: "Goes through the billing provider (the webhook syncs our
      row); then the staff audit row; if the row fails, the provider is set back to the last synced
      value (a failed undo is reported)".
  - *Rules*: the first `[review]` bullet becomes:
    "**Every local write runs inside a `DbPort` scope** (`withOrg`, `withUser`, `transaction`) or a
    `SystemDbPort` scope, and records its audit row **in the same transaction**. A change made only
    at a provider (`makeUpdateOwnName`, `makeSetCancelAtPeriodEnd`) cannot share our transaction:
    the provider call comes first, then the audit row, and a failed row undoes the provider change
    (compensation, as in `makeCreateStaff`)."
  - *Rules*, atomicity bullet: add "a checkout's customer mapping" to the list. Then add: "Provider
    compensation is proven for `createStaff`, `updateOwnName` and `setCancelAtPeriodEnd`."
  - *How to extend*, step 6: "Keep provider calls outside the scope: read and authorise in one short
    transaction, call the provider, then write in another. If that write (or its audit row) can
    fail after the provider call, undo the provider change, as `makeCreateStaff` and
    `makeSetCancelAtPeriodEnd` do. Enqueue jobs after the commit, with an idempotency key."
  - *Testing*: "compensation and provider failures: `createStaff`, `suspendUser`, `deleteAccount`,
    `updateOwnName`, `setCancelAtPeriodEnd`".

- [ ] **Step 7: Changeset**: `.changeset/audit-gaps.md`:

```md
---
"@jairus/application": patch
---

Every change has its audit row.

- `makeStartCheckout` records `checkout.started` with the customer mapping, in one transaction, before the checkout exists.
- `makeUpdateOwnName` and `makeSetCancelAtPeriodEnd` undo the provider change when the audit row cannot be written. A failed undo is reported as a `ConflictError`.
- `makeHandleBillingEvent` is `async`, so every failure is a rejected promise.
```

- [ ] **Step 8: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.`

### Task 15: Billing policy in the domain; providers translate and store (H-5, billing)

**Files:**
- Modify: `packages/domain/src/billing/{entities,ports,billing.test}.ts`, `packages/domain/README.md`
- Modify: `packages/application/src/billing/{handle-billing-event,billing.test}.ts`, `packages/application/README.md`
- Modify: `packages/infra/billing-stripe/src/{normalise,normalise.test,billing,billing.test}.ts`, `packages/infra/billing-stripe/README.md`
- Modify: `packages/infra/db-postgres/src/{repos/billing,ports.db.test}.ts`, `packages/infra/db-postgres/README.md` (header count only, if `test:db` runs)
- Modify: `packages/testing/src/{fakes,repos.test}.ts`, `packages/testing/README.md`
- Create: `.changeset/billing-policy-in-domain.md`

**Interfaces:**
- Produces (`@jairus/domain`):
  - `type ProviderSubscriptionStatus = "active" | "trialing" | "past_due" | "unpaid" | "incomplete" | "expired" | "paused" | "canceled"`;
  - `subscriptionStatusOf(status: ProviderSubscriptionStatus): SubscriptionStatus`;
  - `type SubscriptionState = Omit<Subscription, "id" | "orgId">`;
  - `interface ProviderSubscriptionState { tier: PlanTier | null; status: SubscriptionStatus; cancelAtPeriodEnd: boolean; currentPeriodEnd: Date | null; billingCustomerId: string | null }`;
  - `mergeProviderState(existing: SubscriptionState | null, state: ProviderSubscriptionState): SubscriptionState | null`.
- Changes (`@jairus/domain`): `BillingEvent`'s `status` is `ProviderSubscriptionStatus` in both
  variants. `SubscriptionRepo.applyProviderState` is **removed**, and in its place
  `save(orgId: Id, state: SubscriptionState): Promise<void>` creates or updates the row.
- Unchanged: `SubscriptionStatus` (four values) and the `subscription_status_check` constraint. No
  migration.

- [ ] **Step 1: Write the failing domain tests.** In `packages/domain/src/billing/billing.test.ts`:
  - The import from `"."` becomes
    `import { effectivePlan, entitled, findPlan, limitOf, mergeProviderState, PLAN_TIERS, subscriptionStatusOf, upgradesFrom, type PlanDef } from "."`.
  - Append:

```ts
describe("subscriptionStatusOf", () => {
  it("keeps the plan while payment is outstanding; grants nothing once never started, expired, paused or canceled", () => {
    const statuses = ["active", "trialing", "past_due", "unpaid", "incomplete", "expired", "paused", "canceled"] as const
    expect(statuses.map(subscriptionStatusOf)).toEqual(["active", "trialing", "past_due", "past_due", "past_due", "canceled", "canceled", "canceled"])
  })
})

describe("mergeProviderState", () => {
  const state = { tier: null, status: "past_due", cancelAtPeriodEnd: true, currentPeriodEnd: null, billingCustomerId: null } as const
  const stored = { tier: "basic", status: "active", cancelAtPeriodEnd: false, currentPeriodEnd: past, billingCustomerId: "cust_1" } as const

  it("writes nothing without a stored row or a named tier", () => {
    expect(mergeProviderState(null, state)).toBeNull()
  })

  it("creates the row from a named tier", () => {
    expect(mergeProviderState(null, { ...state, tier: "pro", billingCustomerId: "cust_2" })).toEqual({
      tier: "pro",
      status: "past_due",
      cancelAtPeriodEnd: true,
      currentPeriodEnd: null,
      billingCustomerId: "cust_2",
    })
  })

  it("the provider's status and dates win; a tier or customer the event cannot name keeps the stored one", () => {
    expect(mergeProviderState(stored, state)).toEqual({ tier: "basic", status: "past_due", cancelAtPeriodEnd: true, currentPeriodEnd: null, billingCustomerId: "cust_1" })
    expect(mergeProviderState(stored, { ...state, tier: "pro", billingCustomerId: "cust_3" })).toMatchObject({ tier: "pro", billingCustomerId: "cust_3" })
  })
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/domain exec vitest run src/billing/billing.test.ts`
Expected: FAIL: `subscriptionStatusOf is not a function`.

- [ ] **Step 3: Implement in the domain**
  - `src/billing/entities.ts`: append:

```ts
/** A subscription's state at the billing provider, in provider-neutral words. Providers translate
 *  their vendor's statuses to these; what each one grants is subscriptionStatusOf. */
export type ProviderSubscriptionStatus = "active" | "trialing" | "past_due" | "unpaid" | "incomplete" | "expired" | "paused" | "canceled"

const GRANTED: Record<ProviderSubscriptionStatus, SubscriptionStatus> = {
  active: "active",
  trialing: "trialing",
  past_due: "past_due",
  unpaid: "past_due",
  incomplete: "past_due",
  expired: "canceled",
  paused: "canceled",
  canceled: "canceled",
}

/** The entitlement rule: payment outstanding keeps the plan (past_due); a subscription that never
 *  started, expired, is paused or canceled grants nothing (canceled, so effectivePlan falls back). */
export function subscriptionStatusOf(status: ProviderSubscriptionStatus): SubscriptionStatus {
  return GRANTED[status]
}

/** A stored subscription without its keys. */
export type SubscriptionState = Omit<Subscription, "id" | "orgId">

/** Provider state as a billing event reports it: a tier or customer it cannot name is null. */
export interface ProviderSubscriptionState {
  tier: PlanTier | null
  status: SubscriptionStatus
  cancelAtPeriodEnd: boolean
  currentPeriodEnd: Date | null
  billingCustomerId: string | null
}

/** The row after a provider event: the provider's status and dates win; a tier or customer the event
 *  cannot name keeps the stored one. Null when there is no row and no tier (nothing safe to write). */
export function mergeProviderState(existing: SubscriptionState | null, state: ProviderSubscriptionState): SubscriptionState | null {
  const tier = state.tier ?? existing?.tier ?? null
  if (!tier) return null
  return {
    tier,
    status: state.status,
    cancelAtPeriodEnd: state.cancelAtPeriodEnd,
    currentPeriodEnd: state.currentPeriodEnd,
    billingCustomerId: state.billingCustomerId ?? existing?.billingCustomerId ?? null,
  }
}
```

  - `src/billing/ports.ts`:
    - The entities import becomes
      `import type { PlanOverride, PlanTier, ProviderSubscriptionStatus, Subscription, SubscriptionState } from "./entities"`.
    - In both `BillingEvent` variants, `status: SubscriptionStatus` becomes
      `status: ProviderSubscriptionStatus`.
    - Replace `SubscriptionRepo` with:

```ts
/** Business table — only inside withOrg or the system scope. */
export interface SubscriptionRepo {
  getForOrganization(orgId: Id): Promise<Subscription | null>
  /** Creates or updates the organization's subscription. How provider state merges into it is the
   *  caller's rule (mergeProviderState), never the repository's. */
  save(orgId: Id, state: SubscriptionState): Promise<void>
}
```

- [ ] **Step 4: Run the domain tests and see them pass**

Run: `pnpm --filter @jairus/domain test`
Expected: PASS, coverage 100%.

- [ ] **Step 5: Write the failing application test.** In `packages/application/src/billing/billing.test.ts`:
  - The `checkout` helper's return type becomes `Extract<BillingEvent, { kind: "checkout.completed" }>`.
  - In `describe("handleBillingEvent", …)`, add:

```ts
  it("stores what the provider status grants: unpaid keeps the plan, paused grants nothing", async () => {
    const { fake, orgId } = orgWorld()
    const handle = makeHandleBillingEvent({ system: fake.system })
    await handle({ ...checkout(orgId), status: "unpaid" })
    expect(fake.state.subscriptions.get(orgId)).toMatchObject({ tier: "pro", status: "past_due" })
    expect(fake.state.audit.at(-1)).toMatchObject({ metadata: { status: "past_due", providerStatus: "unpaid" } })
    await handle({ ...updated(orgId, null), status: "paused" })
    expect(fake.state.subscriptions.get(orgId)).toMatchObject({ tier: "pro", status: "canceled" })
  })
```

- [ ] **Step 6: Run it and see it fail**

Run: `pnpm --filter @jairus/application exec vitest run src/billing/billing.test.ts`
Expected: FAIL: `repos.subscriptions.applyProviderState is not a function`. The fake has not been
updated yet, and the stored status is the raw `unpaid`.

- [ ] **Step 7: Implement in the application, the fake, the providers**
  - `packages/application/src/billing/handle-billing-event.ts` becomes:

```ts
// Apply a billing-provider event exactly once.
//
// A webhook has no session: it enters business data through the system scope (organization only).
// Organization resolution: the event's metadata first, then the billing_customer mapping. Neither →
// "retry": nothing is recorded and the route answers non-2xx so the provider redelivers.
// Idempotency: the event id is recorded in the SAME transaction as its effect, and only when the
// effect applied — a redelivery is skipped; a failed or not-yet-applicable event rolls back.
// Ordering: events carry the customer's CURRENT subscription (see BillingEvent), so applying them in
// any order converges on the provider's state. What a status grants and how state merges into the
// row are domain rules (subscriptionStatusOf, mergeProviderState); the repository only stores.
import {
  BILLING_EVENTS,
  mergeProviderState,
  noopTracer,
  subscriptionStatusOf,
  type SystemDbPort,
  type TracerPort,
} from "@jairus/domain"
import type { BillingEventOutcome, HandleBillingEvent } from "./ports"

/** Thrown inside the transaction to roll the ledger record back. */
class NotApplicable extends Error {}

export function makeHandleBillingEvent(deps: { system: SystemDbPort; tracer?: TracerPort }) {
  const tracer = deps.tracer ?? noopTracer
  return (async (event) =>
    tracer.withSpan("billing.webhook.apply", { "billing.event_id": event.id, "billing.kind": event.kind }, async (set) => {
      const outcome = await apply()
      set({ "billing.outcome": outcome })
      return outcome

      async function apply(): Promise<BillingEventOutcome> {
        if (event.kind === "ignored") return "ignored"
        const orgId =
          event.orgId ??
          (event.billingCustomerId ? await deps.system.asSystem((r) => r.billingCustomers.orgForCustomer(event.billingCustomerId!)) : null)
        if (!orgId) return "retry"

        try {
          return await deps.system.asOrgSystem(orgId, async (repos) => {
            if (!(await repos.billingEvents.record(event.id, event.kind))) return "duplicate"
            if (event.billingCustomerId) await repos.billingCustomers.record(event.billingCustomerId, orgId)
            const status = subscriptionStatusOf(event.status)
            const next = mergeProviderState(await repos.subscriptions.getForOrganization(orgId), {
              tier: event.tier,
              status,
              cancelAtPeriodEnd: event.cancelAtPeriodEnd,
              currentPeriodEnd: event.currentPeriodEnd,
              billingCustomerId: event.billingCustomerId,
            })
            // An update can beat checkout.completed: with no row and no known tier, retry later.
            if (!next) throw new NotApplicable()
            await repos.subscriptions.save(orgId, next)
            await repos.audit.record({
              orgId,
              actorUserId: event.kind === "checkout.completed" ? event.userId : null,
              actorKind: "system",
              action: BILLING_EVENTS.SUBSCRIPTION_SYNCED,
              targetType: "subscription",
              targetId: orgId,
              metadata: { eventId: event.id, kind: event.kind, status, providerStatus: event.status, cancelAtPeriodEnd: event.cancelAtPeriodEnd },
            })
            return "applied"
          })
        } catch (error) {
          if (error instanceof NotApplicable) return "retry"
          throw error
        }
      }
    })) satisfies HandleBillingEvent
}
```

  - `packages/testing/src/fakes.ts`: replace the `applyProviderState` member of `subscriptions` with:

```ts
      save: async (orgId, s) => {
        self.state.subscriptions.set(orgId, { id: self.state.subscriptions.get(orgId)?.id ?? newId(), orgId, ...s })
      },
```

  - `packages/testing/src/repos.test.ts`:
    - In the organizations test, the `applyProviderState` line becomes
      `await r.subscriptions.save(org.id, { tier: "pro", status: "active", cancelAtPeriodEnd: false, currentPeriodEnd: null, billingCustomerId: "cus_1" })`.
    - In "the ports around the unit of work", the `applyProviderState` line becomes
      `await tx((r) => r.subscriptions.save(org.id, { tier: "pro", status: "trialing", cancelAtPeriodEnd: false, currentPeriodEnd: null, billingCustomerId: null }))`.
    - Replace the test `"subscriptions follow the provider; a state without a tier needs an existing subscription"` with:

```ts
  it("subscriptions are saved per organization, keeping their id", async () => {
    const { tx } = world()
    const state = { tier: "basic" as const, status: "active" as const, cancelAtPeriodEnd: false, currentPeriodEnd: null, billingCustomerId: "cus_1" }
    expect(await tx((r) => r.subscriptions.getForOrganization("o1"))).toBeNull()
    await tx((r) => r.subscriptions.save("o1", state))
    const first = await tx((r) => r.subscriptions.getForOrganization("o1"))
    await tx((r) => r.subscriptions.save("o1", { ...state, status: "past_due" }))
    expect(await tx((r) => r.subscriptions.getForOrganization("o1"))).toEqual({ ...first, status: "past_due" })
  })
```

  - `packages/infra/db-postgres/src/repos/billing.ts`: replace `applyProviderState` with:

```ts
    async save(orgId, state) {
      if (await getForOrganization(orgId)) {
        await tx
          .update(subscription)
          .set({ ...state, updatedAt: sql`now()` })
          .where(eq(subscription.orgId, orgId))
      } else {
        await tx.insert(subscription).values({ ...state, orgId })
      }
    },
```

  - `packages/infra/db-postgres/src/ports.db.test.ts`, in `"the webhook scope records events once and syncs provider state"`:
    replace the three `applyProviderState` lines with:

```ts
      expect(await r.subscriptions.getForOrganization(org)).toBeNull()
      await r.subscriptions.save(org, { ...state, tier: "basic", billingCustomerId: `cus_${run}` })
      await r.subscriptions.save(org, { ...state, tier: "basic", status: "past_due", billingCustomerId: `cus_${run}` })
```

  - `packages/infra/billing-stripe/src/normalise.ts`: the import becomes
    `import type { PlanTier, ProviderSubscriptionStatus } from "@jairus/domain"`. Replace the
    `STATUS` comment, `STATUS` and `toStatus` with:

```ts
/** Stripe's subscription statuses in the domain's provider-neutral words. What each one grants is
 *  the domain's rule (subscriptionStatusOf), not this package's. */
const STATUS: Record<string, ProviderSubscriptionStatus> = {
  active: "active",
  trialing: "trialing",
  past_due: "past_due",
  unpaid: "unpaid",
  incomplete: "incomplete",
  incomplete_expired: "expired",
  paused: "paused",
  canceled: "canceled",
}

/** A status this package cannot name reads as canceled, so it never grants a plan. */
export const toStatus = (status: string): ProviderSubscriptionStatus => STATUS[status] ?? "canceled"
```

  - `packages/infra/billing-stripe/src/billing.ts`:
    - Add `subscriptionStatusOf,` to the `@jairus/domain` import (after `ValidationError,`).
    - In `setCancelAtPeriodEnd`, the guard becomes
      `if (!current || subscriptionStatusOf(toStatus(current.status)) === "canceled") return false`.
  - `packages/infra/billing-stripe/src/normalise.test.ts`: the first test becomes:

```ts
  it("names Stripe's eight statuses in the domain's words; an unknown one is canceled", () => {
    expect(["active", "trialing", "past_due", "unpaid", "incomplete", "canceled", "incomplete_expired", "paused", "new_one"].map(toStatus)).toEqual([
      "active", "trialing", "past_due", "unpaid", "incomplete", "canceled", "expired", "paused", "canceled",
    ])
  })
```

  - `packages/infra/billing-stripe/src/billing.test.ts`:
    - In `"sets cancel-at-period-end on the live subscription; false when there is none"`, add
      after the `canceled` assertion:
      `expect(await setup([sub({ status: "paused" })]).billing.setCancelAtPeriodEnd({ customerId: "cus_1", cancel: true, idempotencyKey: "k" })).toBe(false)`.
    - In `"no subscription left → canceled; …"`, add:

```ts
    const unpaid = signedEvent("invoice.payment_failed", { customer: "cus_1" })
    expect(await setup([sub({ status: "unpaid" })]).billing.parseWebhook(unpaid.payload, unpaid.signature)).toMatchObject({ status: "unpaid" })
```

- [ ] **Step 8: Prove the rules have one home**

```bash
grep -rnE "applyProviderState|unpaid: \"past_due\"|state\.tier \?\? existing" packages --include=*.ts --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=api
```

Expected: only `packages/domain/src/billing/entities.ts` (`unpaid: "past_due"`, and the merge's
`state.tier ?? existing`).

- [ ] **Step 9: Test, lint and type-check every touched package**

```bash
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/testing --filter @jairus/billing-stripe --filter @jairus/db-postgres test
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/testing --filter @jairus/billing-stripe --filter @jairus/db-postgres lint
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/testing --filter @jairus/billing-stripe --filter @jairus/db-postgres type-check
pnpm --filter @jairus/db-postgres test:db
```

Expected: all pass, with coverage at 90% or more. `test:db` needs the dev branch's connection
strings (`apps/cli/.env.local`). Without them, record "not run" in the ledger, and Task 19 runs it.

- [ ] **Step 10: READMEs**
  - `packages/domain/README.md`:
    - Header: the test count.
    - *Public API*, the `/billing` row: add `ProviderSubscriptionStatus`, `subscriptionStatusOf`,
      `SubscriptionState`, `ProviderSubscriptionState`, `mergeProviderState` after
      `SubscriptionStatus`.
    - *The ports* → `billing`, add a bullet:
      "**Provider state is decided here, not in providers:** a provider names its statuses in
      `ProviderSubscriptionStatus` words (`active`, `trialing`, `past_due`, `unpaid`, `incomplete`,
      `expired`, `paused`, `canceled`). `subscriptionStatusOf` is the entitlement rule (`unpaid` and
      `incomplete` keep the plan as `past_due`; `expired`, `paused` and `canceled` grant nothing).
      `mergeProviderState` is the merge rule (status and dates from the provider; an unnamed tier or
      customer keeps the stored one; no row and no tier → nothing to write)."
    - The repositories bullet: "`SubscriptionRepo` (`getForOrganization`, `save`: a plain write) …".
    - *Testing*: add `subscriptionStatusOf`, `mergeProviderState` to the list.
  - `packages/application/README.md`:
    - Header and *Testing*: the counts.
    - The `makeHandleBillingEvent` row: "Ledger + effect + audit in one transaction (duplicates
      skipped); the status granted and the row merged by the domain rules (`subscriptionStatusOf`,
      `mergeProviderState`); org via metadata or customer mapping, else `retry`; an update with no
      row and no tier → `retry`; `async` like every use case".
  - `packages/infra/billing-stripe/README.md`:
    - Header: the test count.
    - *Webhook normalisation*, the status paragraph becomes "**Status** (Stripe's names → the
      domain's provider-neutral words; what each grants is the domain's `subscriptionStatusOf`):".
      The table becomes:

| Stripe | `ProviderSubscriptionStatus` |
|---|---|
| `active`, `trialing`, `past_due`, `unpaid`, `incomplete`, `paused`, `canceled` | same |
| `incomplete_expired` | `expired` |
| unknown | `canceled` (never grants a plan) |

    - *How to extend*: "**A new Stripe status:** name it in `toStatus` (an existing
      `ProviderSubscriptionStatus`, or a new one added in the domain with its `subscriptionStatusOf`
      entry) and in the status table."
    - *Maintenance*, the status row: "`toStatus` and its table here; what it grants is
      `subscriptionStatusOf` in `@jairus/domain`".
  - `packages/testing/README.md`: header count; *Testing*: "the catalog, audit, subscriptions (saved
    per organization), customers, …".
  - `packages/infra/db-postgres/README.md`: the header count, if `test:db` ran.

- [ ] **Step 11: Changeset**: `.changeset/billing-policy-in-domain.md`:

```md
---
"@jairus/domain": minor
"@jairus/application": patch
"@jairus/testing": patch
"@jairus/billing-stripe": patch
"@jairus/db-postgres": patch
---

Billing policy lives in the domain; providers translate and store.

- `@jairus/domain`: **breaking**.
  - `BillingEvent.status` is a `ProviderSubscriptionStatus` (`active`, `trialing`, `past_due`, `unpaid`, `incomplete`, `expired`, `paused`, `canceled`).
  - New `subscriptionStatusOf` (the entitlement rule), `mergeProviderState` (the merge rule), `SubscriptionState` and `ProviderSubscriptionState`.
  - `SubscriptionRepo.applyProviderState` is replaced by `save(orgId, state)`.
- `@jairus/application`: `makeHandleBillingEvent` applies both rules; the audit row records the stored and the provider status.
- `@jairus/billing-stripe`: names Stripe's statuses only (`incomplete_expired` → `expired`). The stored statuses are unchanged.
- `@jairus/db-postgres`, `@jairus/testing`: `save` stores what it is given.
```

- [ ] **Step 12: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the domain billing, shared and root reports changed and are
staged).

### Task 16: Auth and rate-limit policy in the core (H-5, auth)

**Files:**
- Modify: `packages/domain/src/identity/{entities,ports,identity.test}.ts`, `packages/domain/src/shared/{ports,shared.test}.ts`, `packages/domain/README.md`
- Create: `packages/application/src/identity/password-reset.ts`
- Modify: `packages/application/src/identity/{ports,index,identity.test}.ts`, `packages/application/README.md`
- Modify: `packages/infra/auth-neon/src/{auth,auth.test,index,provisioning,provisioning.test,provisioning.neon.test}.ts`, `packages/infra/auth-neon/README.md`
- Modify: `packages/infra/rate-limit-memory/src/rate-limit.ts`, `packages/infra/rate-limit-memory/README.md`
- Create: `.changeset/auth-policy-in-core.md`

**Interfaces:**
- Produces (`@jairus/domain`):
  - `type AuthCapability = "sign-in" | "sign-up" | "social-sign-in" | "password-reset" | "account"`;
  - `AUTH_CAPABILITIES: Readonly<Record<AuthApp, readonly AuthCapability[]>>`;
  - `assertRateLimitRequest(key: string, rule: { limit: number; windowSec: number }): void` (throws `ValidationError`).
- Changes (`@jairus/domain`): the contract of `AuthPort.requestPasswordReset`. It returns the auth
  service's answer, unknown emails included.
- Produces (`@jairus/application/identity`): `type RequestPasswordReset = (input: { email: string; redirectTo: string }) => Promise<void>`;
  `makeRequestPasswordReset(deps: { auth: Pick<AuthPort, "requestPasswordReset"> }): RequestPasswordReset`.
- Changes (`@jairus/auth-neon`): `Auth.routeHandler(capabilities: readonly AuthCapability[])`.
  `PORTAL_AUTH_ROUTES` and `ADMIN_AUTH_ROUTES` are **removed**. `AuthSettings` gains the required
  `signUp: { enabled: boolean; requireEmailVerification: boolean }`.

- [ ] **Step 1: Write the failing domain tests**
  - `packages/domain/src/identity/identity.test.ts`: the import becomes
    `import { admits, audienceOf, AUTH_CAPABILITIES, userStatus, type Audience } from "."`, and append:

```ts
describe("AUTH_CAPABILITIES", () => {
  it("the admin app only signs in and resets a password; the portal does everything", () => {
    expect(AUTH_CAPABILITIES.admin).toEqual(["sign-in", "password-reset"])
    expect([...AUTH_CAPABILITIES.portal].sort()).toEqual(["account", "password-reset", "sign-in", "sign-up", "social-sign-in"])
  })
})
```

  - `packages/domain/src/shared/shared.test.ts`: add `assertRateLimitRequest,` after `addDays,` in the
    import from `"."`, and append:

```ts
describe("assertRateLimitRequest", () => {
  it("accepts hashed keys and sound rules", () => {
    expect(() => assertRateLimitRequest("account:ab12:sign-in", { limit: 1, windowSec: 0.5 })).not.toThrow()
  })

  it.each([
    ["a key holding an email", "account:a@b.co:sign-in", { limit: 5, windowSec: 60 }],
    ["a zero limit", "k", { limit: 0, windowSec: 60 }],
    ["a fractional limit", "k", { limit: 1.5, windowSec: 60 }],
    ["an empty window", "k", { limit: 5, windowSec: 0 }],
    ["a window that is not a number", "k", { limit: 5, windowSec: Number.NaN }],
  ])("refuses %s", (_label, key, rule) => {
    expect(() => assertRateLimitRequest(key, rule)).toThrow(ValidationError)
  })
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/domain exec vitest run src/identity/identity.test.ts src/shared/shared.test.ts`
Expected: FAIL: `AUTH_CAPABILITIES` is undefined; `assertRateLimitRequest is not a function`.

- [ ] **Step 3: Implement in the domain**
  - `src/identity/entities.ts`, after `admits`:

```ts
/** What an app's auth route handler serves the browser. `account`: everything else the auth service
 *  offers a signed-in user (password change, profile, sessions, email verification). */
export type AuthCapability = "sign-in" | "sign-up" | "social-sign-in" | "password-reset" | "account"

/** Members sign up and manage their own account in the portal; staff only sign in and reset a
 *  password in the admin app (staff accounts come only from createStaff). */
export const AUTH_CAPABILITIES: Readonly<Record<AuthApp, readonly AuthCapability[]>> = {
  portal: ["sign-in", "sign-up", "social-sign-in", "password-reset", "account"],
  admin: ["sign-in", "password-reset"],
}
```

  - `src/identity/ports.ts`: the `requestPasswordReset` comment becomes:

```ts
  /** Asks the auth service to email a reset link and returns its answer, unknown emails included.
   *  What a caller may learn is the use case's rule (makeRequestPasswordReset answers alike). */
```

  - `src/shared/ports.ts`: add `import { ValidationError } from "./errors"` under the header comment;
    after `RateLimitPort`, add:

```ts
/** The contract every RateLimitPort enforces: a key never carries an email address (callers hash
 *  it), and a rule allows at least one hit in a positive window. Throws ValidationError. */
export function assertRateLimitRequest(key: string, rule: { limit: number; windowSec: number }): void {
  if (key.includes("@")) throw new ValidationError("Rate-limit keys never contain email addresses: hash them")
  if (!Number.isInteger(rule.limit) || rule.limit < 1 || !(rule.windowSec > 0)) {
    throw new ValidationError("A rate-limit rule needs limit >= 1 and windowSec > 0")
  }
}
```

- [ ] **Step 4: Run the domain tests and see them pass**

Run: `pnpm --filter @jairus/domain test`
Expected: PASS, coverage 100%.

- [ ] **Step 5: Write the failing use-case tests.** In `packages/application/src/identity/identity.test.ts`:
  - The import from `@jairus/domain` becomes
    `import { err, ForbiddenError, ok, PERMISSIONS, RateLimitedError, UnavailableError, ValidationError, type AuthError, type AuthPort, type Result } from "@jairus/domain"`.
  - The import from `"."` becomes
    `import { makeEnsureMemberProfile, makeHandleAuthEvent, makeRequestPasswordReset, makeSuspendUser, makeUnsuspendUser, makeUpdateOwnName } from "."`.
  - Append:

```ts
describe("requestPasswordReset", () => {
  const input = { email: " Ana@X.test ", redirectTo: "https://portal.test/reset-password" }
  const auth = (result: Result<void, AuthError>) => {
    const calls: { email: string; redirectTo: string }[] = []
    const port = { requestPasswordReset: async (request: { email: string; redirectTo: string }) => (calls.push(request), result) }
    return { calls, port }
  }

  it("asks the auth service with the normalised email", async () => {
    const a = auth(ok(undefined))
    await makeRequestPasswordReset({ auth: a.port })(input)
    expect(a.calls).toEqual([{ email: "ana@x.test", redirectTo: input.redirectTo }])
  })

  it.each(["not-allowed", "invalid-credentials", "banned", "email-not-verified"] as const)(
    "answers alike when the auth service says %s (no account enumeration)",
    async (error) => {
      await expect(makeRequestPasswordReset({ auth: auth(err(error)).port })(input)).resolves.toBeUndefined()
    },
  )

  it("reports a refused link, a limit and an outage", async () => {
    await expect(makeRequestPasswordReset({ auth: auth(err("invalid-redirect")).port })(input)).rejects.toBeInstanceOf(ValidationError)
    await expect(makeRequestPasswordReset({ auth: auth(err("rate-limited")).port })(input)).rejects.toBeInstanceOf(RateLimitedError)
    await expect(makeRequestPasswordReset({ auth: auth(err("unavailable")).port })(input)).rejects.toBeInstanceOf(UnavailableError)
  })
})
```

- [ ] **Step 6: Run them and see them fail**

Run: `pnpm --filter @jairus/application exec vitest run src/identity/identity.test.ts`
Expected: FAIL: `makeRequestPasswordReset is not a function`.

- [ ] **Step 7: Implement the use case**
  - `src/identity/ports.ts`, after `HandleAuthEvent`:

```ts
/** Password reset, for members and staff alike: the same answer for known and unknown emails. */
export type RequestPasswordReset = (input: { email: string; redirectTo: string }) => Promise<void>
```

  - Create `src/identity/password-reset.ts`:

```ts
// Password reset, for members and staff alike. The answer is the same for known and unknown emails
// (no account enumeration): only a refused link, a limit or an outage is reported.
import { normalizeEmail, type AuthError, type AuthPort } from "@jairus/domain"
import { authFailure } from "../shared/authorization"
import type { RequestPasswordReset } from "./ports"

const REPORTED: readonly AuthError[] = ["invalid-redirect", "rate-limited", "unavailable"]

export function makeRequestPasswordReset(deps: { auth: Pick<AuthPort, "requestPasswordReset"> }) {
  return (async (input) => {
    const result = await deps.auth.requestPasswordReset({ email: normalizeEmail(input.email), redirectTo: input.redirectTo })
    if (!result.ok && REPORTED.includes(result.error)) throw authFailure(result.error)
  }) satisfies RequestPasswordReset
}
```

  - `src/identity/index.ts` becomes:

```ts
export { makeHandleAuthEvent } from "./handle-auth-event"
export * from "./ensure-member-profile"
export * from "./password-reset"
export * from "./ports"
export * from "./suspend-user"
export * from "./update-own-name"
export { MAX_REASON_LENGTH } from "../shared/reason"
```

- [ ] **Step 8: Run them and see them pass**

Run: `pnpm --filter @jairus/application exec vitest run src/identity/identity.test.ts`
Expected: PASS.

- [ ] **Step 9: Write the failing provider tests**
  - `packages/infra/auth-neon/src/auth.test.ts`:
    - The `@jairus/domain` import becomes `import { AUTH_CAPABILITIES, UnavailableError } from "@jairus/domain"`.
    - `const { ADMIN_AUTH_ROUTES, PORTAL_AUTH_ROUTES, createAuth } = await import("./auth")` becomes
      `const { capabilityOf, createAuth } = await import("./auth")`.
    - Replace the test `"password reset: same answer for unknown emails; …"` with:

```ts
  it("password reset: the auth service's answer, unknown emails included (the use case hides them)", async () => {
    const { authPort } = createAuth(options)
    sdk.instance.requestPasswordReset.mockReturnValueOnce(sdk.outcome(null, { status: 400, code: "USER_NOT_FOUND", message: "User not found" }))
    expect(await authPort.requestPasswordReset({ email: "x@y.co", redirectTo: "https://portal.test" })).toEqual({ ok: false, error: "not-allowed" })
    sdk.instance.requestPasswordReset.mockReturnValueOnce(sdk.outcome(null, { status: 403, code: "feature_not_supported", message: "Invalid redirectURL" }))
    expect(await authPort.requestPasswordReset({ email: "x@y.co", redirectTo: "https://evil.test" })).toEqual({ ok: false, error: "invalid-redirect" })
    expect(await authPort.requestPasswordReset({ email: "x@y.co", redirectTo: "https://portal.test" })).toEqual({ ok: true, value: undefined })
  })
```

    - Replace `describe("route allowlist", …)` with:

```ts
describe("route capabilities", () => {
  const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) })

  it("names each auth path by what it lets the browser do; organization and admin paths are never served", () => {
    expect(["sign-in/email", "sign-out", "get-session"].map(capabilityOf)).toEqual(["sign-in", "sign-in", "sign-in"])
    expect(capabilityOf("sign-up/email")).toBe("sign-up")
    expect(["sign-in/social", "callback/google"].map(capabilityOf)).toEqual(["social-sign-in", "social-sign-in"])
    expect(["request-password-reset", "reset-password", "reset-password/tok"].map(capabilityOf)).toEqual(["password-reset", "password-reset", "password-reset"])
    expect(["change-password", "update-user", "email-otp/verify-email"].map(capabilityOf)).toEqual(["account", "account", "account"])
    expect(["organization", "organization/create", "admin/list-users"].map(capabilityOf)).toEqual([null, null, null])
  })

  it("serves only the app's capabilities: refused paths answer 404 without reaching Neon", async () => {
    const { routeHandler } = createAuth(options)
    const admin = routeHandler(AUTH_CAPABILITIES.admin)
    for (const path of ["sign-up/email", "sign-in/social", "change-password", "admin/create-user"]) {
      expect([path, (await admin.POST(new Request("https://a.test"), ctx(path))).status]).toEqual([path, 404])
    }
    expect(sdk.instance.handler).not.toHaveBeenCalled()
    for (const path of ["sign-in/email", "reset-password/tok"]) {
      expect(await (await admin.POST(new Request("https://a.test"), ctx(path))).text()).toBe("proxied")
    }
    const portal = routeHandler(AUTH_CAPABILITIES.portal)
    expect(await (await portal.GET(new Request("https://a.test"), ctx("callback/google"))).text()).toBe("proxied")
    expect((await portal.POST(new Request("https://a.test"), ctx("organization/create"))).status).toBe(404)
  })
})
```

    - In `"public entry points"`, the root expectation becomes
      `expect(Object.keys(await import(".")).sort()).toEqual(["createAuth"])`, and the test title
      becomes `"export the factory and the webhook verifier only"`.
  - `packages/infra/auth-neon/src/provisioning.test.ts`:
    - Under `const api = …`, add `const signUp = { enabled: true, requireEmailVerification: true }`.
    - Add `signUp` to every settings object passed to `applyAuthSettings`. That is the inline
      objects at the deadline test, `"adds only missing domains …"`, both calls in
      `"disables webhooks …"`, and the `settings` constant of `"sign-in providers follow the product …"`.
      For example, `{ trustedDomains: [], allowLocalhost: true, webhook: null, signUp }`.
    - In `describe("applyAuthSettings", …)`, add:

```ts
  it("sign-up and email verification follow the given policy", async () => {
    const mock = mockApi({ "GET /auth/domains": null })
    await applyAuthSettings(api(mock.fetch), {
      trustedDomains: [],
      allowLocalhost: true,
      webhook: null,
      signUp: { enabled: false, requireEmailVerification: false },
    })
    expect(mock.calls.find((c) => c.url.endsWith("/auth/email_and_password"))!.body).toEqual({
      enabled: true,
      require_email_verification: false,
      email_verification_method: "otp",
      send_verification_email_on_sign_up: false,
      send_verification_email_on_sign_in: false,
      disable_sign_up: true,
    })
  })
```

  - `packages/infra/auth-neon/src/provisioning.neon.test.ts`: the `settings` constant becomes
    `const settings = { trustedDomains: ["http://localhost:3001"], allowLocalhost: true, webhook: null, signUp: { enabled: true, requireEmailVerification: true } }`.

- [ ] **Step 10: Run them and see them fail**

Run: `pnpm --filter @jairus/auth-neon exec vitest run src/auth.test.ts src/provisioning.test.ts`
Expected: FAIL in four places:
- `capabilityOf is not a function`;
- the reset of an unknown email still answers `ok`;
- the root still exports the route constants;
- the email-and-password body ignores `signUp`.

- [ ] **Step 11: Implement in the providers**
  - `packages/infra/auth-neon/src/auth.ts`:
    - Add `type AuthCapability,` to the `@jairus/domain` import (after `type AuthError,`).
    - In `Auth`, the `routeHandler` member and its comment become:

```ts
  /** The app's `/api/auth/[...path]` handlers, serving only the paths of `capabilities` (else 404).
   *  Pass the app's AUTH_CAPABILITIES from the domain. */
  routeHandler(capabilities: readonly AuthCapability[]): Record<"GET" | "POST" | "PUT" | "DELETE" | "PATCH", RouteHandler>
```

    - Replace `PORTAL_AUTH_ROUTES` and `ADMIN_AUTH_ROUTES` (both constants and their comments) with:

```ts
/** Neon's auth paths by what they let the browser do. Organization and admin plugin paths are never
 *  served (tenancy and staff are the product's); which capabilities an app has is the domain's
 *  AUTH_CAPABILITIES. */
export function capabilityOf(path: string): AuthCapability | null {
  if (/^(organization|admin)(\/|$)/.test(path)) return null
  if (["sign-in/email", "sign-out", "get-session"].includes(path)) return "sign-in"
  if (path === "sign-up/email") return "sign-up"
  if (path === "sign-in/social" || path.startsWith("callback/")) return "social-sign-in"
  if (["request-password-reset", "reset-password"].includes(path) || path.startsWith("reset-password/")) return "password-reset"
  return "account"
}
```

    - `requestPasswordReset` becomes:

```ts
    requestPasswordReset: ({ email, redirectTo }) =>
      run("requestPasswordReset", (signal) =>
        neon().requestPasswordReset({ email, redirectTo, fetchOptions: { signal } }) as Promise<Outcome<unknown>>,
      ),
```

    - `routeHandler` becomes:

```ts
  function routeHandler(capabilities: readonly AuthCapability[]) {
    const served = new Set(capabilities)
    const guard =
      (method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH"): RouteHandler =>
      async (request, context) => {
        const { path } = await context.params
        const capability = capabilityOf(path.join("/"))
        if (!capability || !served.has(capability)) return new Response(null, { status: 404 })
        return neon().handler()[method](request, context)
      }
    return { GET: guard("GET"), POST: guard("POST"), PUT: guard("PUT"), DELETE: guard("DELETE"), PATCH: guard("PATCH") }
  }
```

  - `packages/infra/auth-neon/src/index.ts`: the export line becomes
    `export { createAuth, type Auth, type AuthOptions } from "./auth"`.
  - `packages/infra/auth-neon/src/provisioning.ts`:
    - In `AuthSettings`, after `webhook`, add:

```ts
  /** Member sign-up and email verification: the product's policy, passed by apps/cli. Verification is
   *  by one-time code (the core's auth emails and forms). */
  signUp: { enabled: boolean; requireEmailVerification: boolean }
```

    - The `email_and_password` call and its comment become:

```ts
  // Verification sends a code on sign-up and again on a sign-in while unverified: one setting drives
  // all three flags, or a required verification could never be completed.
  const verify = settings.signUp.requireEmailVerification
  await request(api, "PATCH", "/email_and_password", {
    enabled: true,
    require_email_verification: verify,
    email_verification_method: "otp",
    send_verification_email_on_sign_up: verify,
    send_verification_email_on_sign_in: verify,
    disable_sign_up: !settings.signUp.enabled,
  })
```

  - `packages/infra/rate-limit-memory/src/rate-limit.ts`:
    - The import becomes `import { assertRateLimitRequest, type RateLimitPort } from "@jairus/domain"`.
    - In `consume`, replace the two checks (the `@` key check and the rule check) with
      `assertRateLimitRequest(key, rule)`.

- [ ] **Step 12: Prove the policies left the adapters**

```bash
grep -rnE "AUTH_ROUTES|includes\(\"@\"\)|disable_sign_up: false|\"invalid-redirect\", \"unavailable\"" packages --include=*.ts --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=api
```

Expected: only `packages/domain/src/shared/ports.ts` (`includes("@")`).

- [ ] **Step 13: Test, lint and type-check every touched package**

```bash
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/auth-neon --filter @jairus/rate-limit-memory test
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/auth-neon --filter @jairus/rate-limit-memory lint
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/auth-neon --filter @jairus/rate-limit-memory type-check
```

Expected: all pass, with coverage at 90% or more in each package. The rate-limit tests are
unchanged and still refuse email keys and unsound rules, now through the domain's rule.

- [ ] **Step 14: READMEs**
  - `packages/domain/README.md`:
    - Header: the test count.
    - *Public API*: the `/shared` row adds `assertRateLimitRequest`; the `/identity` row adds
      `AuthCapability`, `AUTH_CAPABILITIES`.
    - *The ports*, the `RateLimitPort` row: "`consume(key, { limit, windowSec }) → { ok,
      retryAfterSec }`; every provider first calls `assertRateLimitRequest` (no email in a key; a
      sound rule)".
    - *The ports* → `identity`, the `AuthPort` row: change `requestPasswordReset({ email,
      redirectTo })` to "`requestPasswordReset({ email, redirectTo })` (the auth service's answer,
      unknown emails included; the use case answers alike)".
    - *The ports* → `identity`: add a row `| \`AuthCapability\`, \`AUTH_CAPABILITIES\` | what each app's auth route handler serves: the portal \`sign-in\`, \`sign-up\`, \`social-sign-in\`, \`password-reset\`, \`account\`; the admin app \`sign-in\` and \`password-reset\` only (staff come from \`createStaff\`) |`.
    - *Testing*: add `AUTH_CAPABILITIES`, `assertRateLimitRequest`.
  - `packages/application/README.md`:
    - Header and *Testing*: the counts.
    - *Where things go*, identity line: add `password-reset.ts`.
    - *Public API* `/identity` row: add `makeRequestPasswordReset` and the type `RequestPasswordReset`.
    - Catalogue: add after `makeEnsureMemberProfile`:
      `| identity | \`makeRequestPasswordReset\` | anyone (portal and admin sign-in pages) | The normalised email to the auth service; **the same answer for known and unknown emails**: only a refused link (\`ValidationError\`), a limit (\`RateLimitedError\`) or an outage (\`UnavailableError\`) is reported |`.
  - `packages/infra/auth-neon/README.md`:
    - Header: the test count.
    - *Where things go*, `auth.ts`: "createAuth: the lazy SDK, the guarded call runner (deadline,
      breaker), AuthPort, routeHandler, capabilityOf (Neon's paths → `AuthCapability`)".
    - *Public API*, root row: "`createAuth(options)` → `Auth` (`{ authPort,
      routeHandler(capabilities) }`); types `Auth`, `AuthOptions`".
    - The options table, the `routeHandler(…)` row:
      `| \`routeHandler(…)\` | \`AUTH_CAPABILITIES.portal\`: everything except \`organization/*\`, \`admin/*\` | \`AUTH_CAPABILITIES.admin\`: \`sign-in/email\`, \`sign-out\`, \`get-session\`, \`request-password-reset\`, \`reset-password[/*]\` | anything else → 404, without reaching Neon |`.
    - Wiring example: `export const authRoutes = auth.routeHandler(AUTH_CAPABILITIES.portal)`
      (`AUTH_CAPABILITIES` from `@jairus/domain`).
    - *Behaviour*:
      - "**Admin never offers it:** `AUTH_CAPABILITIES.admin` has no `social-sign-in` …".
      - "**Password reset:** the auth service's answer is returned as it is (an unknown email maps
        to `not-allowed`); `makeRequestPasswordReset` in `@jairus/application` answers alike for
        every email."
    - *Provisioning*: the signature becomes `applyAuthSettings(api, { trustedDomains, allowLocalhost,
      webhook, signUp, oauthProviders? })`. The `PATCH /auth/email_and_password` row becomes:
      "enabled; verification by **OTP**, required when `signUp.requireEmailVerification` (codes then
      sent on sign-up and on sign-in while unverified, through the `send.otp` webhook); sign-up open
      when `signUp.enabled`".
    - *How to extend*, "A new auth method", step 2: "Name its paths in `capabilityOf`: an existing
      `AuthCapability`, or a new one in the domain (with `AUTH_CAPABILITIES`)".
    - *Pitfalls*, the last bullet becomes: "`require_email_verification` without
      `send_verification_email_on_sign_up` locks new users out: no code is ever sent. One setting
      (`signUp.requireEmailVerification`) drives all three flags so they cannot drift."
  - `packages/infra/rate-limit-memory/README.md`:
    - *Behaviour*, "Refused inputs": "(`ValidationError`, from `assertRateLimitRequest` in
      `@jairus/domain`, the port's contract)".
    - *Rules*: "[test] **Keys never contain email addresses** (`assertRateLimitRequest`). …".
    - *Boundaries*: no change.

- [ ] **Step 15: Changeset**: `.changeset/auth-policy-in-core.md`:

```md
---
"@jairus/domain": minor
"@jairus/application": minor
"@jairus/auth-neon": minor
"@jairus/rate-limit-memory": patch
---

Auth and rate-limit policy lives in the core; the providers translate.

- `@jairus/domain`:
  - New `AuthCapability` and `AUTH_CAPABILITIES`, what each app's auth routes serve.
  - New `assertRateLimitRequest`, the `RateLimitPort` contract.
  - `AuthPort.requestPasswordReset` returns the auth service's answer, unknown emails included.
- `@jairus/application`: new `makeRequestPasswordReset`. It answers alike for every email and reports only a refused link, a limit or an outage.
- `@jairus/auth-neon`: **breaking**.
  - `routeHandler(capabilities)` replaces `routeHandler(allow)`.
  - `PORTAL_AUTH_ROUTES` and `ADMIN_AUTH_ROUTES` are removed; pass `AUTH_CAPABILITIES.portal` or `.admin`. The served paths are unchanged.
  - `requestPasswordReset` no longer hides errors.
  - `applyAuthSettings` takes the required `signUp: { enabled, requireEmailVerification }`.
- `@jairus/rate-limit-memory`: checks keys and rules through `assertRateLimitRequest`; behaviour unchanged.
```

- [ ] **Step 16: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` These reports changed and are staged:
- the domain shared, identity and root reports;
- the application identity and root reports;
- the auth-neon root and provisioning reports.

### Task 17: Staff get an emailed set-password link (D-6)

**Files:**
- Modify: `packages/domain/src/identity/ports.ts`, `packages/domain/src/shared/ports.ts`, `packages/domain/README.md`
- Modify: `packages/application/src/rbac/{ports,staff,rbac.test}.ts`, `packages/application/README.md`
- Modify: `packages/infra/auth-neon/src/{admin,auth.test}.ts`, `packages/infra/auth-neon/README.md`
- Modify: `packages/testing/src/repos.test.ts`, `packages/testing/README.md`
- Modify: `packages/infra/email-resend/src/{templates/index.tsx,email.test.ts}`, `packages/infra/email-resend/README.md`
- Modify: `dev-tools/design/src/mockups/admin.tsx`
- Create: `.changeset/staff-set-password-link.md`

**Interfaces:**
- Changes (`@jairus/domain`): `AuthAdminPort.createUser(input: { email: string; name: string })`.
  There is no `password` any more. Contract: the account has no password, and its email counts as
  verified.
- Changes (`@jairus/application/rbac`): `CreateStaffInput` is `{ email, name, role }`.
  `makeCreateStaff(deps: { admin: DbPort; authAdmin: AuthAdminPort; auth: Pick<AuthPort, "requestPasswordReset">; setPasswordUrl: string })`.
  The `staff.created` audit row carries `metadata: { role, passwordSetup: "emailed-link" }`.
- Unchanged: `CreateStaff`'s return value `{ userId }`, the compensation, and `EmailTemplates`
  (`auth.password-reset` carries both a reset link and a first-password link).

- [ ] **Step 1: Write the failing tests**
  - `packages/application/src/rbac/rbac.test.ts`:
    - The `@jairus/domain` import becomes
      `import { ConflictError, err, ForbiddenError, ok, PERMISSIONS, ValidationError, type AuthError, type Result } from "@jairus/domain"`.
    - Replace `describe("createStaff", …)` with:

```ts
describe("createStaff", () => {
  const setPasswordUrl = "https://admin.test/set-password"
  const sendsLink = { requestPasswordReset: async () => ok(undefined) }
  const setup = () => {
    const fake = seeded()
    const authAdmin = fakeAuthAdmin(fake)
    const links: { email: string; redirectTo: string }[] = []
    let linkResult: Result<void, AuthError> = ok(undefined)
    const auth = {
      requestPasswordReset: async (request: { email: string; redirectTo: string }) => {
        if (fake.openTransactions > 0) throw new Error("requestPasswordReset called inside a database transaction")
        links.push(request)
        return linkResult
      },
    }
    return {
      fake,
      authAdmin,
      links,
      failLink: (error: AuthError) => void (linkResult = err(error)),
      create: makeCreateStaff({ admin: fake.admin, authAdmin: authAdmin.port, auth, setPasswordUrl }),
    }
  }
  const input = { email: " New@X.test ", name: "New Staff", role: "support" }

  it("creates the account without a password, grants admin access, emails the set-password link, then commits role + audit", async () => {
    const { fake, authAdmin, links, create } = setup()
    const { userId } = await create(actor, input)
    expect(authAdmin.calls).toEqual(["createUser:new@x.test", `setAdminAccess:${userId}:true`])
    expect(links).toEqual([{ email: "new@x.test", redirectTo: setPasswordUrl }])
    expect(fake.state.profiles.get(userId)?.staffRole).toBe("support")
    expect(fake.state.audit.at(-1)).toMatchObject({ action: "staff.created", targetId: userId, metadata: { role: "support", passwordSetup: "emailed-link" } })
  })

  it("validates before touching the auth service", async () => {
    const { authAdmin, links, create } = setup()
    await expect(create(actor, { ...input, role: "viewer" })).rejects.toThrow(/not a staff role/)
    await expect(create(actor, { ...input, role: "gone" })).rejects.toThrow(/no longer exists/)
    await expect(create(actor, { ...input, name: " " })).rejects.toThrow(/name/)
    await expect(create(staffSession([PERMISSIONS.ADMIN_ACCESS], false), input)).rejects.toBeInstanceOf(ForbiddenError)
    expect(authAdmin.calls).toEqual([])
    expect(links).toEqual([])
  })

  it("maps a provider rejection of the account", async () => {
    const { authAdmin, links, create } = setup()
    authAdmin.failNext("email-taken")
    await expect(create(actor, input)).rejects.toBeInstanceOf(ConflictError)
    expect(links).toEqual([])
  })

  it("deletes the new account when the link cannot be sent: a staff account exists only with its link", async () => {
    const { fake, authAdmin, failLink, create } = setup()
    failLink("unavailable")
    await expect(create(actor, input)).rejects.toThrow(/temporarily unavailable/)
    const userId = authAdmin.calls[1]!.split(":")[1]
    expect(authAdmin.calls.at(-1)).toBe(`deleteUser:${userId}`)
    expect(fake.state.profiles.get(userId!)).toBeUndefined()
    expect(fake.state.audit).toHaveLength(0)
  })

  it("deletes the new account when the admin grant or our commit fails (compensation)", async () => {
    const { fake, authAdmin, create } = setup()
    fake.failNextAudit()
    await expect(create(actor, input)).rejects.toThrow(/nothing was created/)
    const userId = authAdmin.calls[1]!.split(":")[1]
    expect(authAdmin.calls.at(-1)).toBe(`deleteUser:${userId}`)
    expect(fake.state.profiles.get(userId!)).toBeUndefined()
  })

  it("reports a failed compensation explicitly", async () => {
    const { authAdmin } = setup()
    const port = authAdmin.port
    const failing = { ...port, setAdminAccess: async () => ({ ok: false as const, error: "unavailable" as const }), deleteUser: async () => ({ ok: false as const, error: "unavailable" as const }) }
    await expect(makeCreateStaff({ admin: seeded().admin, authAdmin: failing, auth: sendsLink, setPasswordUrl })(actor, input)).rejects.toThrow(/could not be removed/)
  })

  it("keeps the domain error when the admin grant fails", async () => {
    const { authAdmin } = setup()
    const port = authAdmin.port
    const failing = { ...port, setAdminAccess: async () => ({ ok: false as const, error: "not-allowed" as const }) }
    await expect(makeCreateStaff({ admin: seeded().admin, authAdmin: failing, auth: sendsLink, setPasswordUrl })(actor, input)).rejects.toThrow(/refused/)
  })
})
```

  - `packages/infra/auth-neon/src/auth.test.ts`, in `describe("createAuthAdmin", …)`:
    - The first two `createUser` lines become:

```ts
    expect(await admin.createUser({ email: "s@b.co", name: "S" })).toEqual({ ok: true, value: { userId: "u9" } })
    expect(sdk.instance.admin.createUser).toHaveBeenCalledWith({
      email: "s@b.co",
      name: "S",
      role: "user",
      data: { emailVerified: true },
      fetchOptions: { signal: expect.any(AbortSignal) },
    })
```

    - The refused call becomes `expect(await admin.createUser({ email: "s@b.co", name: "S" })).toEqual({ ok: false, error: "not-allowed" })`.
  - `packages/infra/email-resend/src/email.test.ts`, in `describe("templates", …)`, add:

```ts
  it("words the password link for a first password and a reset alike", async () => {
    const { subject, text } = await renderEmail(messages[2]!, brand, NOW)
    expect(subject).toBe("Set your Acme password")
    expect(text).toMatch(/choose a new password/)
    expect(text).not.toMatch(/reset the password/i)
  })
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/application exec vitest run src/rbac/rbac.test.ts
pnpm --filter @jairus/auth-neon exec vitest run src/auth.test.ts
pnpm --filter @jairus/email-resend exec vitest run src/email.test.ts
```

Expected: FAIL. No link is requested, the audit row has no `passwordSetup`, the SDK still receives
`password` and no `data`, and the subject is `Reset your Acme password`.

- [ ] **Step 3: Implement**
  - `packages/domain/src/identity/ports.ts`: in `AuthAdminPort`, `createUser` and its comment become:

```ts
  /** Creates an account with no password whose email counts as verified: only the owner of the
   *  mailbox can set its first password, through the emailed set-password link (createStaff). */
  createUser(input: { email: string; name: string }): Promise<Result<{ userId: Id }, AuthError>>
```

  - `packages/domain/src/shared/ports.ts`: in `EmailTemplates`, the `auth.password-reset` line becomes:

```ts
  /** A reset link, and a new staff member's first-password link: the same auth flow. */
  "auth.password-reset": { url: string; expiresAt: Date }
```

  - `packages/application/src/rbac/ports.ts`: `CreateStaffInput` becomes:

```ts
export interface CreateStaffInput {
  email: string
  name: string
  /** An existing role that grants admin:access. */
  role: string
}
```

  - `packages/application/src/rbac/staff.ts`:
    - Replace the header comment with:

```ts
// Staff management (admin app, app_admin connection).
//
// createStaff spans two systems that cannot share a transaction: the auth service (the account, its
// admin access and the set-password email) and our database (the staff role and audit row). Order:
//   1. validate the role (exists, grants admin:access) — read-only
//   2. auth service: create the account (no password), grant it admin access, and send the
//      set-password link through the password-reset flow (the auth service's own expiring token)
//   3. database: staff role + audit row, in one transaction
// Any failure after step 2 began deletes the new account again (compensation), so a staff account
// exists only once its link was sent; a link already sent then leads nowhere. A failed compensation
// is reported in the thrown error. No one but the new staff member ever knows the password.
```

    - The `@jairus/domain` import gains `type AuthPort,` (after `type AuthAdminPort,`).
    - Replace `makeCreateStaff` with:

```ts
export function makeCreateStaff(deps: {
  admin: DbPort
  authAdmin: AuthAdminPort
  /** Sends the set-password link: the admin app's AuthPort. */
  auth: Pick<AuthPort, "requestPasswordReset">
  /** The admin app's page that receives the link's token and sets the password. */
  setPasswordUrl: string
}) {
  return (async (actor, input) => {
    requireStaffPermission(actor, PERMISSIONS.STAFF_WRITE)
    const email = normalizeEmail(input.email)
    const name = input.name.trim()
    if (!name) throw new ValidationError("A name is required")
    await deps.admin.transaction((tx) => requireStaffRole(tx, input.role))

    const created = await deps.authAdmin.createUser({ email, name })
    if (!created.ok) throw authFailure(created.error)
    const { userId } = created.value

    try {
      const promoted = await deps.authAdmin.setAdminAccess(userId, true)
      if (!promoted.ok) throw authFailure(promoted.error)
      const linked = await deps.auth.requestPasswordReset({ email, redirectTo: deps.setPasswordUrl })
      if (!linked.ok) throw authFailure(linked.error)
      await deps.admin.transaction(async (tx) => {
        await tx.profiles.setStaffRole(userId, input.role)
        await recordStaffAudit(tx.audit, actor, {
          action: RBAC_EVENTS.STAFF_CREATED,
          targetType: "user",
          targetId: userId,
          metadata: { role: input.role, passwordSetup: "emailed-link" },
        })
      })
    } catch (error) {
      const undone = await deps.authAdmin.deleteUser(userId)
      if (!undone.ok) {
        throw new ConflictError(
          `Staff creation failed and the new account ${userId} could not be removed — delete it in the auth service before retrying`,
        )
      }
      throw error instanceof DomainError ? error : new ConflictError("Staff creation failed; nothing was created")
    }
    return { userId }
  }) satisfies CreateStaff
}
```

  - `packages/infra/auth-neon/src/admin.ts`: `createUser` becomes:

```ts
    async createUser({ email, name }) {
      // No password: the staff member sets it through the emailed link, which also proves the address.
      const { data, error } = await call("admin.createUser", (signal) =>
        admin().createUser({ email, name, role: "user", data: { emailVerified: true }, fetchOptions: { signal } }) as Promise<
          Outcome<{ user: { id: string } }>
        >,
      )
      if (error || !data?.user) return err(toAuthError(error))
      return ok({ userId: data.user.id })
    },
```

  - `packages/testing/src/repos.test.ts`, in `"auth admin: …"`: drop `password: "secret-password"`
    from the three `createUser` calls. They become `{ email: "new@x.test", name: "New" }`,
    `{ email: "b@x.test", name: "B" }` and `{ email: "c@x.test", name: "C" }`.
  - `packages/infra/email-resend/src/templates/index.tsx`: the `auth.password-reset` entry becomes:

```tsx
  "auth.password-reset": ({ url, expiresAt }, brand, now) => ({
    subject: `Set your ${brand.name} password`,
    body: (
      <Layout brand={brand} preview={`Your password link expires ${expiresIn(expiresAt, now)}.`}>
        <Paragraph>
          Use this link to choose a new password for your {brand.name} account. It works once and expires {expiresIn(expiresAt, now)}.
        </Paragraph>
        <Action brand={brand} href={url} label="Set password" />
        <Paragraph>If you didn&apos;t ask for this, ignore this email: nothing changes until the link is used.</Paragraph>
      </Layout>
    ),
  }),
```

  - `dev-tools/design/src/mockups/admin.tsx`, `StaffDialog`:
    - The `DialogDescription` becomes "Creates their account and emails them a link to set their own password."
    - The success toast becomes `toast.success("Staff member added. A set-password link is on its way.")`.
    - Delete the `password` `Field` and the `<Gap>` under it (lines 467–470). `Gap` is still used
      elsewhere in the file, so its import stays.

- [ ] **Step 4: Run them and see them pass**

```bash
pnpm --filter @jairus/application exec vitest run src/rbac/rbac.test.ts
pnpm --filter @jairus/auth-neon exec vitest run src/auth.test.ts
pnpm --filter @jairus/email-resend exec vitest run src/email.test.ts
grep -rnE "password: input|input\.password|password: string" packages/application/src/rbac
grep -n "Temporary password" dev-tools/design/src/mockups/admin.tsx
```

Expected: PASS. Both greps print nothing: no admin-chosen password remains.

- [ ] **Step 5: Test, lint and type-check every touched package**

```bash
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/testing --filter @jairus/auth-neon --filter @jairus/email-resend test
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/testing --filter @jairus/auth-neon --filter @jairus/email-resend lint
pnpm --filter @jairus/domain --filter @jairus/application --filter @jairus/testing --filter @jairus/auth-neon --filter @jairus/email-resend type-check
pnpm --filter design-review test:ui
```

Expected: all pass, with coverage at 90% or more. The design review renders the Staff dialog
without a password field.

- [ ] **Step 6: READMEs**
  - `packages/domain/README.md`:
    - Header: the test count.
    - The `AuthAdminPort` row: "`createUser({ email, name })` (no password; the email counts as
      verified: the owner sets the first password through the emailed link), `deleteUser`, …".
    - The email-templates bullet: "`auth.password-reset` (a reset link, and a new staff member's
      first-password link)".
  - `packages/application/README.md`:
    - Header and *Testing*: the counts.
    - The `makeCreateStaff` row: "Role validated first. Then: auth account **without a password**
      → admin access at the auth service (`setAdminAccess`) → **the set-password link** (the
      auth service's reset flow, to `setPasswordUrl`; its token expires with the service's reset
      lifetime and works once) → our staff role + `staff.created` audit row (`passwordSetup:
      "emailed-link"`). **Any failure deletes the new account (compensation)**, so a staff account
      exists only with its link; a failed compensation is reported explicitly. No admin ever
      chooses or sees the password."
    - *Public API*, the `/rbac` row: "… their types and `CreateStaffInput` (`email`, `name`, `role`)".
    - *Deferred*, add the row:
      `| Resend a staff set-password link from the Staff page | the link expires with the auth service's reset lifetime (one hour by default); until then an expired link is recovered through *Forgot password* on the admin sign-in page, the same flow | Admin stage, Staff page: a \`resendStaffPasswordLink\` use case (\`staff:write\`, audited) calling \`requestPasswordReset\` for a staff account that has not signed in yet |`.
  - `packages/infra/auth-neon/README.md`:
    - Header: the test count.
    - *Behaviour*, Admin API: "`createUser` (Neon role `user`, **no password**, `emailVerified`
      set: the staff member sets the first password through the emailed reset link), …".
    - *Deferred*, the `AuthAdminPort` against live Neon row, "When / how": "Admin-app stage: create a
      test staff member (no password; confirm Neon accepts `data.emailVerified` and the
      set-password email arrives through the `send.magic_link` webhook), set the password through
      the admin app's set-password page and sign in, then ban/unban, revoke, set role and remove".
  - `packages/testing/README.md`: the `fakeAuthAdmin` row: "`AuthAdminPort`; `createUser({ email, name })` adds a `directory` entry; …".
  - `packages/infra/email-resend/README.md`:
    - Header: the test count.
    - The template row:
      `| \`auth.password-reset\` | \`Set your <brand> password\` | button + link; expiry; works for a reset and a new staff member's first password; "ignore if not you" |`.

- [ ] **Step 7: Changeset**: `.changeset/staff-set-password-link.md`:

```md
---
"@jairus/domain": minor
"@jairus/application": minor
"@jairus/auth-neon": patch
"@jairus/email-resend": patch
---

Staff get an emailed set-password link; no admin chooses or knows a staff password.

- `@jairus/domain`: **breaking**. `AuthAdminPort.createUser({ email, name })` takes no password; the account's email counts as verified.
- `@jairus/application`: **breaking**.
  - `CreateStaffInput` has no `password`.
  - `makeCreateStaff` takes `auth` (`Pick<AuthPort, "requestPasswordReset">`) and `setPasswordUrl`, and sends the set-password link before it records the staff role.
  - A link that cannot be sent deletes the new account.
- `@jairus/auth-neon`: `createUser` creates the account without a password and marks its email verified.
- `@jairus/email-resend`: the `auth.password-reset` email reads "Set your <brand> password", for a reset and a first password alike.
```

- [ ] **Step 8: Reports, register rows, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the domain identity, shared and root reports and the
application rbac and root reports changed and are staged). The register gains the application
Deferred row, and the auth-neon row text changes.

### Task 18: Carries: vendor-neutral tests, one email rule and one day in `@jairus/testing`

**Files:**
- Modify: `packages/testing/src/{fakes,repos.test}.ts`, `packages/testing/README.md`
- Modify: `packages/application/src/tenancy/tenancy.test.ts`, `packages/application/src/billing/billing.test.ts`
- Modify: `packages/domain/src/billing/billing.test.ts`
- Create: `.changeset/testing-email-and-days.md`

**Interfaces:**
- Produces (`@jairus/testing`): `fakeClock(start?)` also has `advanceDays(days: number): void`,
  built on the domain's `addDays`.
- Changes (`@jairus/testing`): `audienceByEmail` and `invitations.accept` compare emails through
  `normalizeEmail`, which trims and lowercases.

- [ ] **Step 1: Write the failing tests** (`packages/testing/src/repos.test.ts`)
  - The `@jairus/domain` import becomes `import { addDays, NotFoundError, type RoleDef } from "@jairus/domain"`.
  - Delete `const DAY = 86_400_000`.
  - The `"ids and time"` test becomes:

```ts
describe("ids and time", () => {
  it("ids are deterministic UUIDs from a counter; the clock moves only when told, by milliseconds or the domain's days", () => {
    const next = idGenerator(41)
    expect(next()).toBe("00000000-0000-4000-8000-000000000042")
    const clock = fakeClock(new Date("2030-01-01T00:00:00Z"))
    clock.advanceDays(1)
    expect(clock.now()).toEqual(addDays(new Date("2030-01-01T00:00:00Z"), 1))
    clock.advance(1000)
    expect(clock.now().toISOString()).toBe("2030-01-02T00:00:01.000Z")
  })
})
```

  - In the profiles test, after the `audienceByEmail("owner@x.TEST")` line, add
    `expect(await tx((r) => r.profiles.audienceByEmail("  owner@x.test "))).toBe("member")`.
  - In the invitations test `"an accepted invitation adds the membership with the invited role"`,
    the invitation's email becomes `" member@x.test "`. The test then proves that `accept` matches
    the invited email through `normalizeEmail`.
  - The remaining `DAY` uses become domain days:
    - `clock.advance(DAY)` becomes `clock.advanceDays(1)` in the organizations test and the audit test.
    - `new Date(clock.now().getTime() + DAY)` becomes `addDays(clock.now(), 1)` in the
      organizations test and both invitation tests.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/testing exec vitest run src/repos.test.ts`
Expected: FAIL. `clock.advanceDays is not a function`; the padded email reads `null`; and the padded
invitation is not accepted.

- [ ] **Step 3: Implement** (`packages/testing/src/fakes.ts`)
  - Add `addDays,` (first) and `normalizeEmail,` (after `err,`) to the `@jairus/domain` value
    imports. Value names go before the `type` names.
  - The `directory` comment becomes
    `/** Stands in for the auth service's user table (read only through the member directory). */`.
  - `fakeClock` becomes:

```ts
export function fakeClock(start = new Date("2030-01-01T00:00:00Z")): Clock & { advance(ms: number): void; advanceDays(days: number): void } {
  let t = start.getTime()
  return {
    now: () => new Date(t),
    advance: (ms) => void (t += ms),
    advanceDays: (days) => void (t = addDays(new Date(t), days).getTime()),
  }
}
```

  - `audienceByEmail` compares with
    `normalizeEmail(d.email) === normalizeEmail(email)`.
  - In `invitations.accept`, the email check becomes
    `if (!i || !d || normalizeEmail(d.email) !== normalizeEmail(i.email)) return null`.

- [ ] **Step 4: Neutral wording and domain days in the other tests**
  - `packages/application/src/tenancy/tenancy.test.ts`:
    - Rename the title `"deletes every Stripe customer first, …"` to
      `"deletes every billing customer first, then soft-deletes with an audit row"`.
    - Replace `clock.advance(15 * 86_400_000)` with `clock.advanceDays(15)`.
  - `packages/application/src/billing/billing.test.ts`:
    - In `plans`, the pro entry's `priceEnv` becomes `"PRICE_PRO"`.
    - The titles become:
      - `"rejects free, unknown and forged plans before calling the billing provider"`;
      - `"resolves the organization through the customer mapping, else asks the provider to retry"`;
      - `"acknowledges ignored events and rethrows unexpected failures (the provider redelivers)"`.
  - `packages/domain/src/billing/billing.test.ts`: `` `STRIPE_PRICE_${id.toUpperCase()}` `` becomes
    `` `PRICE_${id.toUpperCase()}` ``, and `.toBe("STRIPE_PRICE_PRO")` becomes `.toBe("PRICE_PRO")`.

- [ ] **Step 5: Prove the carries are closed**

```bash
grep -rniE "stripe|neon|resend|sentry" packages/domain/src packages/application/src packages/guards/src packages/testing/src
grep -rnE "86_400_000|toLowerCase\(\) [!=]==" packages/testing/src packages/application/src
```

Expected: both print nothing.

- [ ] **Step 6: Test, lint and type-check**

```bash
pnpm --filter @jairus/testing --filter @jairus/application --filter @jairus/domain test
pnpm --filter @jairus/testing --filter @jairus/application --filter @jairus/domain lint
pnpm --filter @jairus/testing --filter @jairus/application --filter @jairus/domain type-check
```

Expected: all pass; `@jairus/testing` at 100% coverage.

- [ ] **Step 7: README** (`packages/testing/README.md`)
  - Header and *Testing*: the counts.
  - *Public API*, the clock row:
    `| \`fakeClock(start?)\` (+ \`advance(ms)\`, \`advanceDays(days)\` through the domain's \`addDays\`), \`idGenerator(prefix?)\` | \`Clock\`; deterministic UUIDs from a counter |`.
  - *Behaviour and fidelity*, under the fake unit of work: add "- compares emails through the
    domain's `normalizeEmail` (trimmed, case-insensitive), as the auth service does;".

- [ ] **Step 8: Changeset**: `.changeset/testing-email-and-days.md`:

```md
---
"@jairus/testing": minor
---

`fakeClock` gains `advanceDays(days)`, built on the domain's `addDays`. The fake profiles and invitations compare emails through `normalizeEmail` (trimmed and case-insensitive), as the auth service does.
```

- [ ] **Step 9: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the testing report changed and is staged).

### Task 19: Register and gate

**Files:** `dev-tools/decisions/open-items.md`, and whatever `pnpm docs:open-items` and `pnpm docs:map` regenerate.

- [ ] **Step 1: `test:db`, if Task 15 could not run it**

Run: `pnpm --filter @jairus/db-postgres test:db`
Expected: PASS against the dev branch. `SubscriptionRepo.save` creates the row and then updates it,
in the system scope. If the credentials are still missing, stop and ask for them. Do not close H-5
without this run.

- [ ] **Step 2: Close the findings and the decision**
  - In *Architecture audit findings*, set the *Status* of H-3, H-4 and H-5 to **Done (2026-10-18)**.
  - In *Pending decisions*, D-6's *Status* becomes: "**Decided (2026-10-17): (b) emailed
    set-password link.** **Implemented (2026-10-18):** `createStaff` creates the account without a
    password and sends the reset-flow link; the admin mock's Staff dialog has no password field. The
    admin Staff page and a resend button follow in stage 4 (application Deferred)".
- [ ] **Step 3: Closed log.** Append one row per item, dated `2026-10-18`:

| Item | How it was proven |
|---|---|
| H-3: guards only read. The portal's missing-profile fallback is `makeEnsureMemberProfile` (`@jairus/application/identity`): the profile and its `user.profile_created` audit row in one transaction, injected as `GuardDeps.ensureMemberProfile` (required for the portal) | use-case tests (created once with its audit row; existing profile untouched; rollback on an injected audit failure); guard tests (the portal calls the fallback only for a missing profile, the admin app never does, `createGuards` refuses a portal without it); the Task 13 `grep` finds no write in `guards.ts` |
| H-4: every change has its audit row. `makeStartCheckout` records `checkout.started` with the customer mapping in one transaction before the checkout exists; `makeUpdateOwnName` and `makeSetCancelAtPeriodEnd` (provider-only changes, which cannot share our transaction because no provider call runs inside one) undo the provider change when the audit row fails, and report a failed undo; `makeHandleBillingEvent` is `async` | tests: the checkout rows and their rollback with the customer mapping; the name and the cancellation restored on an injected audit failure, and the `ConflictError` when the undo fails; a tracer that throws synchronously gives a rejected promise |
| H-5: policy in the core, adapters translate. The domain holds `subscriptionStatusOf` (entitlement), `mergeProviderState` (merge; `SubscriptionRepo.save` only stores), `AUTH_CAPABILITIES` (which app serves which auth routes; `auth-neon` maps paths to capabilities), and `assertRateLimitRequest` (the port's contract). The application holds `makeRequestPasswordReset` (no enumeration). Provisioning takes `signUp` from its caller | domain tests for each rule; `billing-stripe` names statuses only (`normalise.test.ts`); auth-neon route tests (both apps serve the same paths as before; organization and admin paths are never served) and the reset passthrough; `applyAuthSettings` follows `signUp`; the Task 15 and Task 16 `grep` checks leave each rule in one place; `test:db` (save creates, then updates) |
| D-6 implemented: staff get an emailed set-password link. `AuthAdminPort.createUser({ email, name })` creates the account with no password (email counted as verified); `makeCreateStaff` sends the link through `requestPasswordReset` to `setPasswordUrl` before recording the role and its `staff.created` row (`passwordSetup: "emailed-link"`); a link that cannot be sent deletes the account. The token is the auth service's own reset token (expires, works once); the `auth.password-reset` email is worded for both uses | rbac tests (link to the normalised email and URL, outside any transaction; compensation when the link fails; audit metadata); auth-neon `createUser` test; email-resend wording test; the design review renders the Staff dialog without a password field. Live check: `auth-neon` Deferred `AuthAdminPort` against live Neon (admin stage) |
| 1c carries: vendor-neutral wording (`guards`, `testing`, the application and domain tests); `@jairus/testing` compares emails through `normalizeEmail` and counts days through `addDays` (`fakeClock.advanceDays`) | the Task 18 `grep` checks print nothing; `repos.test.ts` covers trimmed emails and day steps |

- [ ] **Step 4: Regenerate, stage, gate**

```bash
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
UI_BROWSER_CHANNEL=msedge pnpm gate
```

Expected: `gate:core` and `gate:dev` pass. That covers the architecture, publish settings, API
reports, builds, every package's tests at 90% coverage or more, the repo map and register being up
to date, and the design review.

---

## Sub-plan 1d — Extension registries

**Status:** Done (2026-10-18). Planned 2026-10-18, after 1c.

**Why:** Decision 0003 makes every place a product may add behaviour a *contribution point*: the
core declares it, a plugin fills it through `@jairus/plugin-kit`, and the composition roots merge
the contributions. 1a closed the two holes in "closed" (G1, G2), and 1b and 1c cleaned the use cases
the registries sit on. What is left is the registries themselves: a plugin still cannot send its own
email (G4), run its own job (G5), declare its environment variables (G3), react to a core event, or
reach its own tables, organization actions or plans without editing the core (H-2). 1c also left
four carries about audit rows and the helpers plugin use cases need. After 1d a product team can add
a business feature in `plugins/<id>` (`@product/plugin-<id>`) through `@jairus/plugin-kit` only.

**What the code shows (verified 2026-10-18, after 1c):**
- **G4 holds.** `EmailTemplates` (`domain/src/shared/ports.ts:13`) lists the five core templates.
  `email-resend`'s `TEMPLATES` is a mapped type over every `EmailTemplateId`
  (`templates/index.tsx:15`), and `renderEmail` looks only there. `plugin-kit` accepts email *names*
  only (`plugin.ts:49`), and its README lists "no consumer yet" (Deferred `plugin-kit-877b`).
- **G5 holds.** `JobPayloads` (`shared/ports.ts:39`) has one job. `jobs-inline`'s `JobHandlers` is a
  mapped type over every `JobName` (`jobs.ts:15`), and `enqueue` reads only `options.handlers`.
  `plugin-kit` accepts job names only (`plugin.ts:51`).
- **G3 holds.** `@jairus/config/env` has fixed groups (`const schemas`, `env.ts:25`), and
  `assertEnv(groups, env?)` (`env.ts:146`) validates only them.
- **Domain-event hooks do not exist.** `git grep -E "EventsPort|DomainEvents|dispatch" packages`
  finds only an unrelated `ui` test setup. No use case announces anything after it commits.
- **H-2 holds, in all four parts.** `PlanTier` is `"free" | "basic" | "pro"` and branding validates
  plan ids with `z.enum(PLAN_TIERS)` (`billing/entities.ts:3-4`, `branding/src/validate.ts:59,67`).
  `ORG_ROLES` and `ORG_ACTIONS` are closed (`tenancy/entities.ts:8,24`); `ORG_ACTIONS` is internal
  (`domain/src/public-api.test.ts` refuses it). `Repos` is a fixed set (`persistence/ports.ts:17`),
  so a plugin cannot read or write its tables in the unit of work (Deferred `plugins-4162`). Plugin
  tables must be class `business` (`plugin.ts:96`).
- **Partly stale: permissions and audit actions are already open.** Plugins declare permissions
  since 0002 phase D (`plugin-kit` `permissions` → `seedCatalog({ permissions })`), and `can`,
  `requireStaffPermission` and the guards' `requirePermission` take any string.
  `AuditEvent.action` is a `string`, and no policy constrains it. What is missing is the declaration:
  the admin audit filters cannot list a plugin's actions, nothing checks their namespace, and plugins
  cannot ship a staff role.
- **Carry 1 (audit RLS) holds.** `audit_log_append` (`db-postgres/src/schema/audit.ts:30-35`, migration
  `0000_tables.sql:203`) checks `actor_kind = 'user' and actor_user_id = app.current_user_id()`, and
  nothing about `org_id`: a user may record a row for any organization. **Every core use case already
  writes in a valid order** for a membership check. `makeLeaveOrg` records `member.left` before
  `removeMember`; `makeDeleteAccount` records its `member.left` rows and `user.deleted` before
  `profiles.delete` (memberships cascade with it), and `org.deleted` before `orgs.delete`;
  `makeCreateOrganization` and `makeAcceptInvitation` record after the membership exists;
  `makeRemoveMember` removes someone else. `app.is_org_member` (`0000_tables.sql:24`) reads only
  `app.membership`, so a soft-deleted organization still counts (`makeDeleteOrg`, `makeRestoreOrg`).
- **Migrations:** a core migration is a drizzle-kit folder (`migrations/`, `meta/_journal.json`,
  snapshots). `migrate.test.ts` fails a core migration that drops or renames a table, column, schema
  or type unless its file is in `CONTRACT_MIGRATIONS` (a major release). A policy change is not a
  contraction under that rule: it drops no data and no column. It narrows what `app_user` may write,
  so it ships as a minor marked **breaking**, like 1c's behaviour changes.
- **Carry 2 (actor semantics) holds.** Two system rows name a person as actor:
  `handle-auth-event.ts:45` (`user.profile_created`, `actorUserId: event.userId`) and
  `handle-billing-event.ts:49` (`subscription.synced`, the user who checked out). The maintenance
  purge already writes `actorUserId: null`. The sign-in fallback (`ensure-member-profile.ts`) writes
  `actorKind: "user"`, so it is not affected.
- **Carry 3 holds.** `requireReason` and `authFailure` are internal (`application/src/shared/index.ts`
  exports only `requireStaffPermission` and `recordStaffAudit`; `public-api.test.ts` pins that list).
- **Carry 4 holds.** `canInOrg(role, action)` takes only `OrgAction`, and the guards'
  `requireOrg(action?: OrgAction)` (`guards.ts:134`) the same.
- **0003's sketch differs from the code in two places.** `assertEnv` takes `(groups, env?)`, not
  `(groups, { schemas })`; the plan adds a third argument so existing calls stay valid. And
  `env: z.object(…)` would make `plugin-kit` depend on zod; the plan uses one
  [Standard Schema](https://standardschema.dev) per variable instead, which zod 4 implements.
- **plugin-kit's boundary:** it may import nothing (`ALLOWED_DEPENDENCIES["@jairus/plugin-kit"]` is
  `[]`; its lint layer bans `@jairus/*`). 0003's typed contributions
  (`emails: { "invoicing.reminder": ReminderEmail }`) need the domain's registries, so the boundary
  becomes `@jairus/domain` only. Plugins and the apps already depend on the domain.
- **Declaration merging works through the domain's re-exports.** A scratch check with TypeScript 6
  (`declare module "dom" { interface Reg { … } }` against a package that re-exports `Reg` through
  `export *`, and through tsdown-style aliased chunks) compiled, and refused an undeclared key.
- The apps' composition roots are still `export {}`. No app wiring changes; each README's wiring
  example and the plugin-kit recipe show it. 0003 does not ask for a sample plugin, so the plugin-kit
  tests use fixtures.

**Design:**
- **One namespace rule**, checked by `definePlugin` and again by `composePlugins`:

  | Contribution | Named | Example |
  |---|---|---|
  | plugin id | kebab-case; never a core namespace (`auth`, `billing`, `org`, `member`, `user`, `email`, `admin`, …, derived from the core's own names, plus `app`, `core`, `jairus`, `system`) | `invoicing` |
  | permissions, organization actions | `<id>:<action>` | `invoicing:send` |
  | emails, jobs | `<id>.<name>` (`[a-z][a-z0-9-]*`) | `invoicing.reminder` |
  | audit actions | `<id>.<entity>_<past-tense verb>` (`[a-z][a-z0-9_]*`) | `invoicing.invoice_sent` |
  | events a plugin declares | `<id>.<name>` | `invoicing.invoice_sent` |
  | environment variables | `<ID IN UPPER SNAKE CASE>_<NAME>` | `INVOICING_PDF_URL` |
  | tables, staff roles | `<id with underscores>_<name>` | `invoicing_invoice`, `invoicing_clerk` |
  | repositories | `repos.plugins.<id>` | `repos.plugins.invoicing` |

  Prefixes can overlap (`time` and `time-tracking` both cover `TIME_TRACKING_URL` and
  `time_tracking_entry`), so `composePlugins` also lets each name be claimed once, across plugins and
  against the product's own staff roles (`reserved.roles`).
- **Open registries by declaration merging** (0003 §2), in the domain: `EmailTemplates`,
  `JobPayloads`, `DomainEvents` and `PluginRepos`. Each keeps the core's entries, and a runtime list
  (`CORE_EMAIL_TEMPLATES`, `CORE_JOBS`, `CORE_EVENTS`) lets providers and the composition tell core
  names from contributed ones. A domain test proves each list is complete.
- **Permissions and audit actions stay data, not types.** They are seeded rows and filter options
  read at runtime, so a typed registry adds nothing. Plugins declare them in the manifest; the
  composition checks their names and gives `auditActions` (core first) to the admin filters.
- **G4, emails:** a plugin template returns neutral `EmailContent` (subject, preview, paragraphs,
  actions, codes); the provider lays it out with the brand, as it does its own.
  `createResendEmail({ templates })` refuses a template that would replace a core one; an action link
  must be absolute.
- **G5, jobs:** `createInlineJobs({ handlers, contributed })`; core handlers stay required by type;
  a contributed handler may not replace a core one.
- **Domain events:** `EventsPort.publish(name, payload)` in the domain, called by the use cases
  **after** their transaction commits (the `@jairus/testing` fake refuses a publish inside one). Nine
  use cases publish: organization created, deleted, restored and purged, an invitation accepted, a
  member removed or leaving, and a user deleted. `@jairus/plugin-kit`'s `bindPlugins` is the
  dispatcher: it runs the subscribers in plugin order, and reports a failing one (logger and error
  reporter, never the payload) without failing the use case. Durable work in a handler enqueues a job.
- **G3, environment:** `@jairus/config/env` gains `parseContributedEnv(contributed, env?)` and a third
  `assertEnv` argument. A blank value counts as unset, a core variable name is refused, and an
  asynchronous schema is refused. Each plugin's handlers see only their own validated values.
- **H-2:**
  - *Plan tiers* come from the product's catalog: `PlanTier` becomes a plan id string
    (`isPlanId`, lowercase slug), and `PLAN_TIERS` goes (**breaking**). Stored tiers are already
    `text` with no CHECK, so there is no migration.
  - *Organization actions* open: `canInOrg(role, action, contributed)` and the guards' `orgActions`.
    A core action can never be redefined; an unknown action is refused.
  - *Organization roles stay closed* (owner, admin, member): each has a meaning in row-level
    security (`is_org_admin`, `is_org_owner`) and a CHECK constraint, which only the core can define.
    Plugins map their actions onto these roles. Recorded in the domain README.
  - *Plugin repositories:* `Repos.plugins` and `ReadRepos.plugins` (`PluginRepos`, augmented per
    plugin). A plugin's factory receives `SqlExecutor`, parameterised SQL (`$1`, `$2`) in the caller's
    transaction and RLS scope, so a plugin needs no database driver. `db-postgres` builds them from
    `pluginRepos`; the fake takes the plugin's own fakes.
  - *Plugin tables stay class `business`* (org-scoped, RLS forced). Global plugin data would need a
    new RLS class whose policies only the core can write; a product that needs one raises it.
    Recorded in the plugins README.
- **Carry 1, audit RLS:** `audit_log_append` becomes
  `(user and actor = me and (org_id is null or app.is_org_member(org_id))) or (system and actor is
  null and system scope)`, in migration `0002_audit_append_scope`, proven by `test:db`.
- **Carry 2, actor semantics:** `actorUserId` names who acted, and is null exactly when the system
  acted. The person a system event concerns is its `targetId` or `metadata.userId`. Both rules are
  enforced by the policy above and emulated by the `@jairus/testing` fake, which now refuses the
  audit rows the policy refuses, in the scope it is called with. `recordUserAudit(audit, caller,
  event)` sits beside `recordStaffAudit`.
- **Carry 3:** `@jairus/application/shared` exports `requireReason` and `MAX_REASON_LENGTH`.
  `authFailure` stays internal: plugins never call the auth service (only core use cases hold an
  `AuthPort`).
- **Carry 4:** `ORG_ACTION_NAMES` (the core's names, for collision checks), `OrgActionRoles`, and
  `orgActions` in the manifest and the guards. `ORG_ACTIONS` itself stays internal.
- **`@jairus/plugin-kit`** depends on `@jairus/domain` and nothing else. The manifest gains `emails`,
  `jobs`, `on`, `env`, `audit`, `orgActions`, `roles` and `repos`; the composition returns each in
  the form its consumer takes; `bindPlugins(composition, services, env)` binds jobs and event
  handlers to the ports, read when a handler runs (so the jobs and events ports can be built from
  its result).
- **Changesets** use the fixed `@jairus/*` group. A breaking change is a `minor` with "**breaking**"
  in the text (pre-1.0).

### File map

| Action | Path | Responsibility | Task |
|---|---|---|---|
| Modify | `packages/infra/db-postgres/src/schema/audit.ts`; create `migrations/0002_audit_append_scope.sql`, `migrations/meta/0002_snapshot.json`; modify `migrations/meta/_journal.json` | the tightened `audit_log_append` | 20 |
| Modify | `packages/infra/db-postgres/src/ports.db.test.ts` | audit rules and plugin repositories on a real branch | 20, 24 |
| Modify | `packages/domain/src/audit/entities.ts` | the actor rule | 20 |
| Modify | `packages/application/src/identity/{handle-auth-event,identity.test}.ts`, `src/billing/{handle-billing-event,billing.test}.ts` | system rows name no actor | 20 |
| Modify | `packages/testing/src/{fakes,fakes.test}.ts` | the audit policy emulated; `fakeEvents`; plugin repositories | 20, 23, 24 |
| Create | `packages/application/src/shared/{user-audit,user-audit.test}.ts`; modify `src/shared/index.ts`, `src/public-api.test.ts` | `recordUserAudit`; `requireReason` public | 21 |
| Modify | `packages/domain/src/tenancy/{entities,tenancy.test}.ts` | `ORG_ACTION_NAMES`, `OrgActionRoles`, `canInOrg` with contributed actions | 21 |
| Modify | `packages/guards/src/{guards,guards.test}.ts` | `orgActions` | 21 |
| Modify | `packages/domain/src/shared/{ports,shared.test,index}.ts`; create `src/shared/events.ts` | email, job and event registries | 22, 23 |
| Modify | `packages/infra/email-resend/src/{email,email.test}.ts`, `src/templates/index.tsx` | contributed templates | 22 |
| Modify | `packages/infra/jobs-inline/src/{jobs,jobs.test}.ts` | contributed handlers | 22 |
| Modify | `packages/application/src/tenancy/{organizations,members,lifecycle,tenancy.test}.ts` | events published after commit | 23 |
| Modify | `packages/domain/src/persistence/ports.ts`, `src/billing/{entities,billing.test}.ts` | `PluginRepos`, `SqlExecutor`; plan ids | 24 |
| Create | `packages/infra/db-postgres/src/repos/{plugins,plugins.test}.ts`; modify `src/repos/index.ts`, `src/{ports,index,system,admin}.ts` | plugin repositories over SQL | 24 |
| Modify | `packages/branding/src/{validate,branding.test}.ts` | plan ids from the catalog | 24 |
| Modify | `packages/config/src/{env,env.test}.ts` | contributed variables | 25 |
| Modify | `packages/plugin-kit/{package.json,src/plugin.ts,src/plugin.test.ts,src/index.ts}`, `pnpm-lock.yaml` | every contribution point, collisions, `bindPlugins` | 26 |
| Modify | `release-tools/{architecture.mjs,test/architecture.test.ts}`, `eslint.config.mjs`, `dev-tools/tools/docs-map.mjs` | plugin-kit may import the domain | 26 |
| Modify | every touched README; `README.md`; `plugins/README.md`; `.changeset/*.md` (new, one per task 20–26) | docs and versioning | 20–26 |
| Modify | `dev-tools/decisions/open-items.md`, `dev-tools/decisions/0003-extension-model.md` | register and decision | 27 |

Every task runs from the repository root and ends staged, never committed. The reports step is
always: `pnpm build:packages` (writes every `api/*.d.ts`), `pnpm check:architecture`,
`pnpm docs:map`, `git add -A -- . ':!.env.example'`, then `pnpm api:check` (passes once the
regenerated reports are staged). Database steps load the branch's credentials without printing them:
`cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && …`.

### Task 20: Audit rows name a member's organization, and system rows name no actor (carries 1, 2)

**Files:**
- Modify: `packages/infra/db-postgres/src/schema/audit.ts`, `src/ports.db.test.ts`, `README.md`
- Create (generated): `packages/infra/db-postgres/migrations/0002_audit_append_scope.sql`, `migrations/meta/0002_snapshot.json`; modify `migrations/meta/_journal.json`
- Modify: `packages/domain/src/audit/entities.ts`, `packages/domain/README.md`
- Modify: `packages/application/src/identity/{handle-auth-event,identity.test}.ts`, `src/billing/{handle-billing-event,billing.test}.ts`, `packages/application/README.md`
- Modify: `packages/testing/src/{fakes,fakes.test}.ts`, `packages/testing/README.md`
- Create: `.changeset/audit-row-rules.md`
- Regenerated: `packages/domain/api/*.d.ts` (comments only)

**Interfaces:** no signature changes. The behaviour changes:
- `audit_log_append`: a `user` row needs `org_id is null or app.is_org_member(org_id)`; a `system`
  row needs `actor_user_id is null`.
- `makeHandleAuthEvent` writes `user.profile_created` with `actorUserId: null` (the user stays the
  target). `makeHandleBillingEvent` writes `subscription.synced` with `actorUserId: null`, and the
  person who checked out in `metadata.userId`.
- `fakeDb` (`@jairus/testing`) refuses the same rows, in the scope each port method sets.

- [ ] **Step 1: Write the failing fake test.** In `packages/testing/src/fakes.test.ts`, inside
  `describe("fake unit of work", …)`, after the `"withOrg refuses non-members and deleted organizations"`
  test, add:

```ts
  it("refuses the audit rows the database refuses (audit_log_append), in the scope it is called with", async () => {
    const fake = seed()
    const org = await fake.db.withUser("u1", (r) => r.orgs.create({ name: "Acme", slug: "acme", ownerId: "u1" }))
    const row = (actorUserId: string | null, orgId: string | null, actorKind: "user" | "staff" | "system" = "user") => ({
      orgId,
      actorUserId,
      actorKind,
      action: "test.done",
      targetType: "test",
      targetId: null,
    })
    await fake.db.withUser("u1", (r) => r.audit.record(row("u1", org.id)))
    await fake.db.withOrg("u1", org.id, (r) => r.audit.record(row("u1", null)))
    await expect(fake.db.withUser("u2", (r) => r.audit.record(row("u2", org.id)))).rejects.toBeInstanceOf(ForbiddenError)
    await expect(fake.db.withUser("u1", (r) => r.audit.record(row("u2", null)))).rejects.toBeInstanceOf(ForbiddenError)
    await expect(fake.db.withUser("u1", (r) => r.audit.record(row(null, null, "system")))).rejects.toBeInstanceOf(ForbiddenError)
    await fake.system.asSystem((r) => r.audit.record(row(null, null, "system")))
    await expect(fake.system.asOrgSystem(org.id, (r) => r.audit.record(row("u1", org.id, "system")))).rejects.toBeInstanceOf(ForbiddenError)
    await fake.admin.transaction((r) => r.audit.record(row("u1", null, "staff")))
    expect(fake.state.audit.map((a) => a.actorKind)).toEqual(["user", "user", "system", "staff"])
  })
```

- [ ] **Step 2: Write the failing use-case tests.**
  - `packages/application/src/identity/identity.test.ts`, in
    `"creates the member profile once, with its audit row (idempotent on retries)"`, after the
    `toHaveLength(1)` line, add:

```ts
    expect(fake.state.audit.find((a) => a.action === "user.profile_created")).toMatchObject({ actorKind: "system", actorUserId: null, targetId: event.userId })
```

  - `packages/application/src/billing/billing.test.ts`, in
    `"applies an event once (ledger in the same transaction), recording the customer and audit"`,
    after the `toHaveLength(1)` line, add:

```ts
    expect(fake.state.audit.at(-1)).toMatchObject({ actorKind: "system", actorUserId: null, metadata: { kind: "checkout.completed", userId: ids.member } })
```

- [ ] **Step 3: Run them and see them fail**

```bash
pnpm --filter @jairus/testing exec vitest run src/fakes.test.ts
pnpm --filter @jairus/application exec vitest run src/identity/identity.test.ts src/billing/billing.test.ts
```

Expected: FAIL. The fake accepts every row. The use-case tests fail on `actorUserId` (the user id,
not null) and on the missing `metadata.userId`.

- [ ] **Step 4: Implement the fake's policy** (`packages/testing/src/fakes.ts`)
  - The header's last line becomes these three lines:

```ts
// It emulates one policy, audit_log_append, because use cases write audit rows in every scope: a
// user row as the caller, for an organization the caller belongs to or none; a system row with no
// actor. The rest of row-level security is proven against a real database (test:db, verify-rls).
```

  - After `export function fakeDb(…) {` and its first three lines (`let open`, `let auditFails`,
    `const self`), add:

```ts
  type Scope = { userId?: string; system?: boolean }
  const refuseAudit = (event: AuditEvent, scope: Scope) => {
    const member = (orgId: string) => self.state.memberships.some((m) => m.orgId === orgId && m.userId === scope.userId)
    const allowed =
      scope.userId !== undefined
        ? event.actorKind === "user" && event.actorUserId === scope.userId && (event.orgId === null || member(event.orgId))
        : scope.system
          ? event.actorKind === "system" && event.actorUserId === null
          : true
    if (!allowed) throw new ForbiddenError("This audit row is refused (audit_log_append)")
  }
```

  - `const repos = (): Repos => ({` becomes `const repos = (scope: Scope = {}): Repos => ({`.
  - In `audit.record`, after the `auditFails` block and before the `push`, add `refuseAudit(event, scope)`.
  - `async function tx<T>(fn: (r: Repos) => Promise<T>): Promise<T> {` becomes
    `async function tx<T>(fn: (r: Repos) => Promise<T>, scope: Scope = {}): Promise<T> {`, and its
    `return await fn(repos())` becomes `return await fn(repos(scope))`.
  - `withOrg`'s `tx(async (r) => { … })` gains the scope: the closing `})` of its callback becomes
    `}, { userId })`.
  - The ports pass their scope:

```ts
  const db: DbPort = { withUser: (userId, fn) => tx(fn, { userId }), withOrg, transaction: tx }
```

```ts
    read: { withUser: (userId, fn) => tx(fn, { userId }), withOrg },
```

```ts
    system: {
      asOrgSystem: (_orgId, fn) => tx(fn, { system: true }),
      asSystem: (fn) => tx(fn, { system: true }),
    },
```

  `transaction`, `admin`, `catalog` and `adminRead` keep no scope: `app_admin` bypasses row-level
  security, and the catalog has none.

- [ ] **Step 5: Implement the actor rule in the use cases**
  - `packages/application/src/identity/handle-auth-event.ts`, the `user.profile_created` row: replace
    `actorUserId: event.userId,` with `actorUserId: null,`.
  - `packages/application/src/billing/handle-billing-event.ts`, the `subscription.synced` row becomes:

```ts
            await repos.audit.record({
              orgId,
              actorUserId: null,
              actorKind: "system",
              action: BILLING_EVENTS.SUBSCRIPTION_SYNCED,
              targetType: "subscription",
              targetId: orgId,
              metadata: {
                eventId: event.id,
                kind: event.kind,
                status,
                providerStatus: event.status,
                cancelAtPeriodEnd: event.cancelAtPeriodEnd,
                // The person who checked out is the subject; the billing provider acted.
                ...(event.kind === "checkout.completed" ? { userId: event.userId } : {}),
              },
            })
```

  - `packages/domain/src/audit/entities.ts`, the first two fields of `AuditEvent` become:

```ts
  /** Null for platform events (staff, roles, permissions, account deletion). A user's row names an
   *  organization the user belongs to, or none (row-level security). */
  orgId: Id | null
  /** Who acted; null exactly when the system acted (a webhook, the maintenance run). The person a
   *  system event concerns is its target or `metadata.userId`. */
  actorUserId: Id | null
```

- [ ] **Step 6: Run them and see them pass**

```bash
pnpm --filter @jairus/testing exec vitest run src/fakes.test.ts
pnpm --filter @jairus/application test
```

Expected: PASS, the whole application suite included. Every core use case already records its row
while the membership exists (see *What the code shows*), so the stricter fake fails none of them.

- [ ] **Step 7: Write the failing database tests** (`packages/infra/db-postgres/src/ports.db.test.ts`)
  - In `afterAll`, the audit cleanup becomes:

```ts
  await owner`delete from app.audit_log where actor_user_id = any(${ids}::uuid[]) or org_id = any(${orgs}::uuid[]) or target_id = any(${ids}::text[])`
```

  - In `"system scope creates member profiles idempotently and records system audit"`, the
    `r.audit.record(…)` call becomes:

```ts
      await r.audit.record({ orgId: null, actorUserId: null, actorKind: "system", action: "verify.profile", targetType: "user", targetId: people.ana.id })
```

  - After the closing `})` of `describe("tenancy", …)`, add:

```ts
describe("audit rows (audit_log_append)", () => {
  it("a user records rows for an organization they belong to, or for none", async () => {
    const own = await db.dbPort.withUser(people.ana.id, (r) => r.orgs.create({ name: "Audit", slug: `audit-${run}`, ownerId: people.ana.id }))
    const other = await db.dbPort.withUser(people.cy.id, (r) => r.orgs.create({ name: "Other", slug: `other-${run}`, ownerId: people.cy.id }))
    orgs.push(own.id, other.id)
    await db.dbPort.withUser(people.ana.id, (r) => r.audit.record(audit(people.ana.id, own.id, "verify.own_org")))
    await db.dbPort.withUser(people.ana.id, (r) => r.audit.record(audit(people.ana.id, null, "verify.no_org")))
    await expect(db.dbPort.withUser(people.ana.id, (r) => r.audit.record(audit(people.ana.id, other.id, "verify.other_org")))).rejects.toBeInstanceOf(
      ForbiddenError,
    )
    await expect(db.dbPort.withUser(people.ana.id, (r) => r.audit.record(audit(people.ana.id, randomUUID(), "verify.no_such_org")))).rejects.toBeInstanceOf(
      ForbiddenError,
    )
  })

  it("a departure is recorded while the membership still exists, as leave and deleteAccount do", async () => {
    const first = await db.dbPort.withUser(people.ana.id, (r) => r.orgs.create({ name: "Leave", slug: `leave-${run}`, ownerId: people.ana.id }))
    const second = await db.dbPort.withUser(people.ana.id, (r) => r.orgs.create({ name: "Late", slug: `late-${run}`, ownerId: people.ana.id }))
    orgs.push(first.id, second.id)
    await db.dbPort.withOrg(people.ana.id, first.id, async (r) => {
      await r.audit.record(audit(people.ana.id, first.id, "verify.left"))
      await r.orgs.removeMember(first.id, people.ana.id)
    })
    await expect(
      db.dbPort.withOrg(people.ana.id, second.id, async (r) => {
        await r.orgs.removeMember(second.id, people.ana.id)
        await r.audit.record(audit(people.ana.id, second.id, "verify.left_late"))
      }),
    ).rejects.toBeInstanceOf(ForbiddenError)
    const rows = await owner`select org_id from app.audit_log where actor_user_id = ${people.ana.id} and action in ('verify.left', 'verify.left_late')`
    expect(rows.map((x) => x.org_id)).toEqual([first.id])
  })

  it("a system row names no actor", async () => {
    await system.systemDbPort.asSystem((r) =>
      r.audit.record({ orgId: null, actorUserId: null, actorKind: "system", action: "verify.system", targetType: "user", targetId: people.ana.id }),
    )
    await expect(
      system.systemDbPort.asSystem((r) =>
        r.audit.record({ orgId: null, actorUserId: people.ana.id, actorKind: "system", action: "verify.system_actor", targetType: "user", targetId: people.ana.id }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError)
  })
})
```

- [ ] **Step 8: Run them and see them fail**

```bash
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db
```

Expected: FAIL in the three new tests only. The branch still has the old policy, so the rows for
another organization, for no such organization, after the removal, and the system row with an actor
are all accepted. If the credentials file is missing, stop and ask for it: this task cannot close
without `test:db`.

- [ ] **Step 9: Tighten the policy** (`packages/infra/db-postgres/src/schema/audit.ts`). The comment
  above `audit_log_append` and the policy become:

```ts
      // A user records only as themselves, for an organization they belong to or for none; the
      // system scope records system events, which name no actor. Staff events are written through
      // app_admin.
      pgPolicy("audit_log_append", {
        for: "insert",
        to: "public",
        withCheck: sql`(${t.actorKind} = 'user' and ${t.actorUserId} = ${currentUserId}
          and (${t.orgId} is null or app.is_org_member(${t.orgId})))
          or (${t.actorKind} = 'system' and ${t.actorUserId} is null and ${inSystemScope})`,
      }),
```

- [ ] **Step 10: Generate the migration**

```bash
pnpm --filter @jairus/db-postgres db:generate --name audit_append_scope
```

Expected: drizzle-kit writes `migrations/0002_audit_append_scope.sql`, `migrations/meta/0002_snapshot.json`
and a third `_journal.json` entry. The SQL is one statement on `audit_log_append`, either
`ALTER POLICY "audit_log_append" ON "app"."audit_log" TO public WITH CHECK (…)` or a `DROP POLICY`
and `CREATE POLICY` pair, with the new check. If it lists any other change, stop: the schema and the
snapshots have drifted. Then confirm that the migrate tests still pass (a policy is not a table,
column, schema or type, so `CONTRACT_MIGRATIONS` stays empty):

```bash
pnpm --filter @jairus/db-postgres exec vitest run src/cli/migrate.test.ts
```

Expected: PASS, including `0002_audit_append_scope.sql drops and renames nothing`.

- [ ] **Step 11: Apply it to the development branch, then run the database tests**

```bash
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && ../../../node_modules/.bin/tsx -e 'import("./src/cli/index.ts").then((m) => m.migrate({ ownerUrl: process.env.DATABASE_URL_OWNER }))'
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db
```

Expected: the migration applies with no output, and `test:db` PASSES with coverage at 90% or more.

- [ ] **Step 12: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/domain... --filter=@jairus/testing... --filter=@jairus/db-postgres...
```

Expected: all pass, with coverage at 90% or more in each package.

- [ ] **Step 13: READMEs**
  - `packages/infra/db-postgres/README.md`:
    - *Schemas*, the `audit_log` row:
      `| \`audit_log\` | ledger | insert as yourself (\`user\`), for an organization you belong to or none; or as the system scope (\`system\`), naming no actor; owners/admins of the active org read |`.
    - *Migrations*: add after the stream description: "A policy change is not a contraction (no
      table, column, schema or type is dropped or renamed), so it needs no `CONTRACT_MIGRATIONS`
      entry. When it narrows what `app_user` may write (`0002_audit_append_scope`), its changeset
      marks it **breaking**."
    - *Testing*: the `test:db` count, and "audit rows: a member's organization or none, a departure
      recorded before the membership goes, a system row with no actor".
  - `packages/domain/README.md`, the `audit` section: add "`actorUserId` names who acted and is null
    exactly when the system acted; the person a system event concerns is its target or
    `metadata.userId`. A user's row names an organization the user belongs to, or none (enforced by
    row-level security)."
  - `packages/application/README.md`, *Rules*, the audit bullet: add "A system row names no actor:
    the webhook's `user.profile_created` targets the user, and `subscription.synced` names the person
    who checked out in `metadata.userId`. A user's row is written while the user still belongs to its
    organization (a departure is recorded before the membership goes)."
  - `packages/testing/README.md`:
    - *Behaviour and fidelity*, under the fake unit of work, replace "does not emulate RLS" with:
      "emulates one policy, `audit_log_append`, in the scope each port method sets: `withUser` and
      `withOrg` accept only the caller's `user` rows for an organization the caller belongs to (or
      none), `asSystem` and `asOrgSystem` only `system` rows with no actor, and `transaction` (the
      admin port) anything. The rest of row-level security is proven by `test:db` and `verify-rls`."
    - Header and *Testing*: the counts.

- [ ] **Step 14: Changeset**: `.changeset/audit-row-rules.md`:

```md
---
"@jairus/db-postgres": minor
"@jairus/application": minor
"@jairus/testing": minor
"@jairus/domain": patch
---

Audit rows follow two more rules, enforced by row-level security.

- `@jairus/db-postgres`: **breaking**. Migration `0002_audit_append_scope` tightens `audit_log_append`: a user's row names an organization the user belongs to, or none, and a system row names no actor (`actor_user_id` null).
- `@jairus/application`: system rows name no actor. The webhook's `user.profile_created` keeps the user as its target; `subscription.synced` names the person who checked out in `metadata.userId`.
- `@jairus/testing`: the fake unit of work refuses the audit rows the policy refuses, in the scope each port method sets.
- `@jairus/domain`: `AuditEvent` documents the actor rule.
```

- [ ] **Step 15: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the domain reports changed in their comments, and they are staged).

### Task 21: Plugin helpers: user audit rows, reasons and organization actions (carries 2, 3, 4)

**Files:**
- Create: `packages/application/src/shared/{user-audit,user-audit.test}.ts`
- Modify: `packages/application/src/shared/index.ts`, `src/public-api.test.ts`, `packages/application/README.md`
- Modify: `packages/domain/src/tenancy/{entities,tenancy.test}.ts`, `packages/domain/README.md`
- Modify: `packages/guards/src/{guards,guards.test}.ts`, `packages/guards/README.md`
- Create: `.changeset/plugin-use-case-helpers.md`
- Regenerated: `packages/application/api/shared.d.ts`, `packages/domain/api/*.d.ts`, `packages/guards/api/index.d.ts`

**Interfaces:**
- Produces (`@jairus/application/shared`): `recordUserAudit(audit: AuditPort, caller: Pick<Session, "userId">, event: UserAuditEvent): Promise<void>`;
  `type UserAuditEvent = Omit<AuditEvent, "orgId" | "actorUserId" | "actorKind"> & { orgId?: string | null }`;
  `requireReason(raw: string): string` and `MAX_REASON_LENGTH` (now public here). `authFailure` stays internal.
- Produces (`@jairus/domain/tenancy`): `ORG_ACTION_NAMES: readonly OrgAction[]`;
  `type OrgActionRoles = Readonly<Record<string, readonly OrgRole[]>>`;
  `canInOrg(role, action: OrgAction): boolean` and `canInOrg(role, action: string, contributed: OrgActionRoles): boolean`.
- Changes (`@jairus/guards`): `GuardDeps.orgActions?: OrgActionRoles`; `requireOrg(action?: string)`.

- [ ] **Step 1: Write the failing tests**
  - Create `packages/application/src/shared/user-audit.test.ts`:

```ts
import { fakeDb } from "@jairus/testing"
import { describe, expect, it } from "vitest"
import { recordUserAudit, requireReason } from "."

describe("recordUserAudit", () => {
  it("records the caller as a user actor, with no organization unless one is given", async () => {
    const fake = fakeDb()
    const caller = { userId: "u1" }
    const org = await fake.db.withUser("u1", (r) => r.orgs.create({ name: "Acme", slug: "acme", ownerId: "u1" }))
    await fake.db.withUser("u1", (r) => recordUserAudit(r.audit, caller, { action: "invoicing.invoice_sent", targetType: "invoice", targetId: "inv-1" }))
    await fake.db.withOrg("u1", org.id, (r) =>
      recordUserAudit(r.audit, caller, { orgId: org.id, action: "invoicing.invoice_voided", targetType: "invoice", targetId: "inv-2", metadata: { reason: "duplicate" } }),
    )
    expect(fake.state.audit.map(({ orgId, actorUserId, actorKind, action }) => ({ orgId, actorUserId, actorKind, action }))).toEqual([
      { orgId: null, actorUserId: "u1", actorKind: "user", action: "invoicing.invoice_sent" },
      { orgId: org.id, actorUserId: "u1", actorKind: "user", action: "invoicing.invoice_voided" },
    ])
  })

  it("is refused for an organization the caller does not belong to", async () => {
    const fake = fakeDb()
    const org = await fake.db.withUser("u1", (r) => r.orgs.create({ name: "Acme", slug: "acme", ownerId: "u1" }))
    await expect(
      fake.db.withUser("u2", (r) => recordUserAudit(r.audit, { userId: "u2" }, { orgId: org.id, action: "invoicing.invoice_sent", targetType: "invoice", targetId: null })),
    ).rejects.toThrow(/audit_log_append/)
  })
})

describe("requireReason (public for plugin staff use cases)", () => {
  it("trims a reason and refuses a blank or long one", () => {
    expect(requireReason("  goodwill  ")).toBe("goodwill")
    expect(() => requireReason(" ")).toThrow(/Give a reason/)
  })
})
```

  - `packages/application/src/public-api.test.ts`:
    - In the root-barrel test, add `"recordUserAudit"` to the list of names the root must not contain.
    - The `/shared` test becomes:

```ts
  it("/shared carries exactly the helpers plugin use cases need", () => {
    expect(Object.keys(shared).sort()).toEqual(["MAX_REASON_LENGTH", "recordStaffAudit", "recordUserAudit", "requireReason", "requireStaffPermission"])
  })
```

  - `packages/domain/src/tenancy/tenancy.test.ts`: add `ORG_ACTION_NAMES,` to the `"."` import (after
    `isAssignableRole,`), and inside `describe("canInOrg", …)` add:

```ts
  it("checks a plugin's actions in the map it is given; a core action cannot be redefined; an unknown one is refused", () => {
    const contributed = { "invoicing:send": ["owner", "admin"], "billing:manage": ["member"] } as const
    expect(canInOrg("admin", "invoicing:send", contributed)).toBe(true)
    expect(canInOrg("member", "invoicing:send", contributed)).toBe(false)
    expect(canInOrg("member", "billing:manage", contributed)).toBe(false)
    expect(canInOrg("owner", "invoicing:void", contributed)).toBe(false)
    expect(canInOrg("owner", "toString", {})).toBe(false)
    expect(ORG_ACTION_NAMES).toEqual(["billing:manage", "members:manage", "data:write", "data:export", "org:delete", "org:transfer"])
  })
```

  - `packages/guards/src/guards.test.ts`, inside `describe("requireOrg", …)`, add:

```ts
  it("checks a plugin's organization actions, given as orgActions", async () => {
    const w = world()
    w.signIn("member-1")
    const portal = createGuards(w.deps("portal", { orgActions: { "invoicing:read": ["owner", "admin", "member"], "invoicing:send": ["owner", "admin"] } }))
    expect(await portal.requireOrg("invoicing:read")).toMatchObject({ role: "member" })
    await expect(portal.requireOrg("invoicing:send")).rejects.toBeInstanceOf(ForbiddenError)
    await expect(createGuards(w.deps("portal")).requireOrg("invoicing:read")).rejects.toBeInstanceOf(ForbiddenError)
  })
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/application exec vitest run src/shared src/public-api.test.ts
pnpm --filter @jairus/domain exec vitest run src/tenancy
pnpm --filter @jairus/guards exec vitest run src/guards.test.ts
```

Expected: FAIL. `recordUserAudit` and `requireReason` are not exported from `/shared`;
`ORG_ACTION_NAMES` is undefined and `canInOrg` ignores the contributed map; `requireOrg` refuses
`"invoicing:read"`.

- [ ] **Step 3: Implement in the application**
  - Create `packages/application/src/shared/user-audit.ts`:

```ts
import type { AuditEvent, AuditPort, Session } from "@jairus/domain"

export type UserAuditEvent = Omit<AuditEvent, "orgId" | "actorUserId" | "actorKind"> & { orgId?: string | null }

/** The audit row for an action a signed-in USER takes: actor kind "user", the caller as actor, and
 *  no organization unless the action concerns one the caller belongs to (row-level security
 *  refuses any other). Pass the audit repo of the transaction that made the change. */
export function recordUserAudit(audit: AuditPort, caller: Pick<Session, "userId">, event: UserAuditEvent): Promise<void> {
  return audit.record({ orgId: null, ...event, actorUserId: caller.userId, actorKind: "user" })
}
```

  - `packages/application/src/shared/index.ts` becomes:

```ts
// The helpers a plugin's use cases need to follow the core's rules. Test doubles for the ports are
// in @jairus/testing (tests only).
export { requireStaffPermission } from "./authorization"
export { MAX_REASON_LENGTH, requireReason } from "./reason"
export { recordStaffAudit, type StaffAuditEvent } from "./staff-audit"
export { recordUserAudit, type UserAuditEvent } from "./user-audit"
```

- [ ] **Step 4: Implement in the domain** (`packages/domain/src/tenancy/entities.ts`). Replace the
  block from `/** Organization actions → the roles allowed to perform them. */` to the end of
  `canInOrg` with:

```ts
/** Organization actions → the roles allowed to perform them. Internal: plugins add their own as
 *  OrgActionRoles, never by editing this table. */
const ORG_ACTIONS = {
  "billing:manage": ["owner"],
  "members:manage": ["owner", "admin"],
  "data:write": ["owner", "admin", "member"],
  "data:export": ["owner"],
  "org:delete": ["owner"],
  "org:transfer": ["owner"],
} as const satisfies Record<string, readonly OrgRole[]>
export type OrgAction = keyof typeof ORG_ACTIONS

/** The core's organization actions by name: a plugin may not declare one. */
export const ORG_ACTION_NAMES = Object.keys(ORG_ACTIONS) as readonly OrgAction[]

/** A plugin's organization actions ("<plugin id>:<action>") → the roles allowed. The roles stay the
 *  core's three: each has a meaning in row-level security (is_org_admin, is_org_owner). */
export type OrgActionRoles = Readonly<Record<string, readonly OrgRole[]>>

/** Organization permission check — pure, the portal-plane twin of can(). A plugin's action is looked
 *  up in `contributed`; a core action is never redefined there, and an unknown action is refused. */
export function canInOrg(role: OrgRole, action: OrgAction): boolean
export function canInOrg(role: OrgRole, action: string, contributed: OrgActionRoles): boolean
export function canInOrg(role: OrgRole, action: string, contributed: OrgActionRoles = {}): boolean {
  const core: Readonly<Record<string, readonly OrgRole[]>> = ORG_ACTIONS
  const roles = Object.hasOwn(core, action) ? core[action] : Object.hasOwn(contributed, action) ? contributed[action] : undefined
  return roles?.includes(role) ?? false
}
```

  The `Closed set, in code.` comment above `ORG_ROLES` becomes:

```ts
/** Closed set, in code: each role has a meaning in row-level security, so plugins map their actions
 *  onto these roles (OrgActionRoles) and never add one. */
```

- [ ] **Step 5: Implement in the guards** (`packages/guards/src/guards.ts`)
  - In the `@jairus/domain` import, replace `type OrgAction,` with `type OrgActionRoles,`.
  - In `GuardDeps`, after `activeOrgId`, add:

```ts
  /** The product's plugin organization actions ("<plugin id>:<action>" → roles), from composePlugins'
   *  `orgActions`; requireOrg checks them like the core's. */
  orgActions?: OrgActionRoles
```

  - `requireOrg` becomes:

```ts
  /** Portal: the active organization, with membership verified in the database, and the action, if
   *  given: a core OrgAction or one of the plugins' orgActions (an unknown one is refused). Staff hold
   *  no memberships, so the admin app never has one. */
  async function requireOrg(action?: string): Promise<{ session: Session; orgId: Id; role: OrgRole }> {
    const session = await requireUser()
    if (deps.app !== "portal") throw new ForbiddenError()
    const orgId = await deps.activeOrgId()
    if (!orgId) throw new NotFoundError("Choose an organization first")
    const role = await deps.read.withOrg(session.userId, orgId, async (_r, ctx) => ctx.role)
    if (action && !canInOrg(role, action, deps.orgActions ?? {})) throw new ForbiddenError("Your role in this organization doesn't allow that")
    return { session, orgId, role }
  }
```

- [ ] **Step 6: Run them and see them pass**

```bash
pnpm --filter @jairus/application exec vitest run src/shared src/public-api.test.ts
pnpm --filter @jairus/domain exec vitest run src/tenancy
pnpm --filter @jairus/guards exec vitest run src/guards.test.ts
```

Expected: PASS.

- [ ] **Step 7: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/domain... --filter=@jairus/application... --filter=@jairus/guards...
```

Expected: all pass, coverage at 90% or more (guards stays at 100%).

- [ ] **Step 8: READMEs**
  - `packages/application/README.md`:
    - *Where things go*: the `reason.ts` line becomes
      `reason.ts                 requireReason(), MAX_REASON_LENGTH: staff reasons (+ reason.test.ts); public via /shared`;
      add `user-audit.ts             recordUserAudit(): a signed-in user's audit row (+ user-audit.test.ts); public via /shared`;
      the `authorization.ts` line keeps `authFailure() (internal: plugins never call the auth service)`.
    - *Public API*, the `/shared` row:
      `| \`@jairus/application/shared\` | \`requireStaffPermission\`, \`requireReason\`, \`MAX_REASON_LENGTH\`, \`recordStaffAudit\`, \`StaffAuditEvent\`, \`recordUserAudit\`, \`UserAuditEvent\`: public so plugin use cases follow the same checks |`.
    - *How to extend*: add "A plugin use case records its audit row with `recordUserAudit(tx.audit,
      caller, { action: "<id>.<entity>_<verb>", … })` (a member's action) or `recordStaffAudit`
      (staff), in the transaction that made the change; a staff action that needs a reason calls
      `requireReason` first."
    - Header and *Testing*: the counts.
  - `packages/domain/README.md`:
    - *Public API*, the `/tenancy` row: add `ORG_ACTION_NAMES` and `OrgActionRoles`.
    - The `tenancy` section: "Organization roles are closed (owner, admin, member): each has a
      meaning in row-level security and a CHECK constraint. A plugin declares its organization
      actions (`OrgActionRoles`, `<id>:<action>` → roles) and checks them with
      `canInOrg(role, action, contributed)`; a core action can never be redefined, and an unknown
      action is refused."
  - `packages/guards/README.md`:
    - Option table: add `| \`orgActions\` | the plugins' organization actions (\`composePlugins(…).orgActions\`); \`requireOrg\` checks them like the core's |`.
    - *Guards*, the `requireOrg` row: "`requireOrg(action?)`: the action is a core `OrgAction` or a
      plugin's (`orgActions`); an unknown action is refused."
    - Wiring example: pass `orgActions: plugins.orgActions,` where `plugins` is the composition.
    - Header and *Testing*: the counts.

- [ ] **Step 9: Changeset**: `.changeset/plugin-use-case-helpers.md`:

```md
---
"@jairus/application": minor
"@jairus/domain": minor
"@jairus/guards": minor
---

Plugin use cases follow the core's rules with the core's helpers.

- `@jairus/application/shared`: new `recordUserAudit` (`UserAuditEvent`), the audit row of a signed-in user's action. `requireReason` and `MAX_REASON_LENGTH` are public here.
- `@jairus/domain`: `canInOrg(role, action, contributed)` checks a plugin's organization actions (`OrgActionRoles`); a core action cannot be redefined and an unknown action is refused. New `ORG_ACTION_NAMES`.
- `@jairus/guards`: `GuardDeps.orgActions`; `requireOrg` accepts a plugin's action.
```

- [ ] **Step 10: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the application `/shared`, domain and guards reports changed, and they are staged).

### Task 22: Open email and job registries; the providers take contributions (G4, G5)

**Files:**
- Modify: `packages/domain/src/shared/{ports,shared.test}.ts`, `packages/domain/README.md`
- Modify: `packages/infra/email-resend/src/{email,email.test}.ts`, `src/templates/index.tsx`, `packages/infra/email-resend/README.md`
- Modify: `packages/infra/jobs-inline/src/{jobs,jobs.test}.ts`, `packages/infra/jobs-inline/README.md`
- Create: `.changeset/open-email-job-registries.md`
- Regenerated: `packages/domain/api/*.d.ts`, `packages/infra/email-resend/api/index.d.ts`, `packages/infra/jobs-inline/api/index.d.ts`

**Interfaces:**
- Produces (`@jairus/domain/shared`): `CORE_EMAIL_TEMPLATES`, `type CoreEmailTemplateId`, `type EmailBlock`,
  `interface EmailContent { subject; preview; blocks }`,
  `type EmailTemplate<K> = (data: EmailTemplates[K], context: { brandName: string; now: Date }) => EmailContent`,
  `type EmailTemplateMap = { readonly [K in EmailTemplateId]?: EmailTemplate<K> }`; `CORE_JOBS`, `type CoreJobName`,
  `type JobHandler<N> = (payload: JobPayloads[N], context: { idempotencyKey: string | undefined }) => Promise<void>`,
  `type JobHandlerMap = { readonly [N in JobName]?: JobHandler<N> }`. `EmailTemplates` and
  `JobPayloads` are documented as open (declaration merging).
- Changes (`@jairus/email-resend`): `ResendEmailOptions.templates?: EmailTemplateMap`;
  `renderEmail(message, brand, now?, templates?)`; `TEMPLATES` is keyed by `CoreEmailTemplateId`.
- Changes (`@jairus/jobs-inline`): `InlineJobsOptions.contributed?: JobHandlerMap`; `JobHandlers` is keyed by `CoreJobName`.

- [ ] **Step 1: Write the failing tests**
  - `packages/domain/src/shared/shared.test.ts`: add `expectTypeOf` to the `vitest` import; add
    `CORE_EMAIL_TEMPLATES, CORE_JOBS,` and `type CoreEmailTemplateId, type CoreJobName, type EmailTemplateId, type JobName,`
    to the `"."` import; then add at the end of the file:

```ts
describe("open registries", () => {
  it("list every core email and job by name", () => {
    expectTypeOf<Exclude<EmailTemplateId, CoreEmailTemplateId>>().toEqualTypeOf<never>()
    expectTypeOf<Exclude<JobName, CoreJobName>>().toEqualTypeOf<never>()
    expect(new Set(CORE_EMAIL_TEMPLATES).size).toBe(5)
    expect(CORE_JOBS).toEqual(["email.invitation"])
  })
})
```

  - `packages/infra/email-resend/src/email.test.ts`: the `@jairus/domain` import becomes
    `import { TimeoutError, UnavailableError, type EmailMessage, type EmailTemplateMap } from "@jairus/domain"`,
    and at the end of the file add:

```ts
describe("contributed templates", () => {
  // A plugin's id and data are declared by the plugin (declaration merging); here they are cast.
  const reminder = { template: "invoicing.reminder", to: "a@b.co", data: { invoiceId: "inv-1" }, idempotencyKey: "rem-1" } as unknown as EmailMessage
  const templates = {
    "invoicing.reminder": (data: { invoiceId: string }, context: { brandName: string; now: Date }) => ({
      subject: `Invoice ${data.invoiceId} is due`,
      preview: "Your invoice is due.",
      blocks: [
        { kind: "paragraph", text: `${context.brandName} <b>reminds</b> you.` },
        { kind: "action", label: "View invoice", url: "https://portal.acme.test/invoices/inv-1" },
        { kind: "code", value: "INV-1" },
      ],
    }),
  } as unknown as EmailTemplateMap
  const logger = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() })

  it("renders a plugin's content in the brand's layout, escaping its text", async () => {
    const { subject, html, text } = await renderEmail(reminder, brand, NOW, templates)
    expect(subject).toBe("Invoice inv-1 is due")
    expect(html).toContain("#4338ca")
    expect(html).toContain("https://portal.acme.test/brand/logo.png")
    expect(html).toContain("https://portal.acme.test/invoices/inv-1")
    expect(html).toContain("Acme &lt;b&gt;reminds&lt;/b&gt; you.")
    expect(text).toMatch(/View invoice/)
    expect(text).toMatch(/INV-1/)
  })

  it("refuses an unknown template, a relative link, and a plugin template replacing a core one", async () => {
    await expect(renderEmail(reminder, brand, NOW)).rejects.toThrow('No template for email "invoicing.reminder"')
    const relative = {
      "invoicing.reminder": () => ({ subject: "s", preview: "p", blocks: [{ kind: "action", label: "Open", url: "/invoices" }] }),
    } as unknown as EmailTemplateMap
    await expect(renderEmail(reminder, brand, NOW, relative)).rejects.toThrow(/links must be absolute/)
    const replacing = { "auth.sign-in-link": () => ({ subject: "s", preview: "p", blocks: [] }) } as unknown as EmailTemplateMap
    expect(() => createResendEmail({ from: "x", brand, logger: logger(), devLogOnly: true, templates: replacing })).toThrow(
      /may not replace core ones: auth.sign-in-link/,
    )
    expect(() => emailOn({ from: "x", brand, logger: logger(), templates: replacing }, () => ({ emails: { send: vi.fn() } }))).toThrow(/may not replace/)
  })

  it("sends a contributed email like a core one; devLogOnly renders it too", async () => {
    const client = { emails: { send: vi.fn(sent as never) } }
    const port = emailOn({ apiKey: "re_test", from: "Acme <hello@acme.test>", brand, logger: logger(), now: () => NOW, templates }, () => client)
    await port.send(reminder)
    expect(client.emails.send).toHaveBeenCalledWith(expect.objectContaining({ subject: "Invoice inv-1 is due" }), {
      idempotencyKey: "rem-1",
      signal: expect.any(AbortSignal),
    })
    const devLogger = logger()
    await createResendEmail({ from: "x", brand, logger: devLogger, devLogOnly: true, templates }).send(reminder)
    expect(devLogger.info).toHaveBeenCalledWith("email not sent (devLogOnly)", { template: "invoicing.reminder", idempotencyKey: "rem-1" })
  })
})
```

  - `packages/infra/jobs-inline/src/jobs.test.ts`: the `@jairus/domain` import becomes
    `import { TimeoutError, UnavailableError, type JobHandlerMap, type JobPayloads } from "@jairus/domain"`,
    and inside `describe("createInlineJobs", …)` add:

```ts
  it("runs a contributed job like a core one, and refuses one that would replace a core handler", async () => {
    const deferred: (() => Promise<void>)[] = []
    const ran: unknown[] = []
    const base = {
      defer: (task: () => Promise<void>) => void deferred.push(task),
      handlers: { "email.invitation": async () => {} },
      reporter: { capture: vi.fn() },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    }
    // A plugin's job name and payload are declared by the plugin (declaration merging); here they are cast.
    const contributed = { "invoicing.send-reminders": async (payload: unknown, context: unknown) => void ran.push([payload, context]) } as unknown as JobHandlerMap
    const jobs = createInlineJobs({ ...base, contributed })
    await jobs.enqueue("invoicing.send-reminders" as "email.invitation", { orgId: "o1" } as never, { idempotencyKey: "rem:1" })
    for (const task of deferred.splice(0)) await task()
    expect(ran).toEqual([[{ orgId: "o1" }, { idempotencyKey: "rem:1" }]])
    expect(() => createInlineJobs({ ...base, contributed: { "email.invitation": async () => {} } })).toThrow(/may not replace core handlers: email.invitation/)
  })
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/domain exec vitest run src/shared
pnpm --filter @jairus/email-resend exec vitest run src/email.test.ts
pnpm --filter @jairus/jobs-inline exec vitest run src/jobs.test.ts
```

Expected: FAIL. `CORE_EMAIL_TEMPLATES` and `CORE_JOBS` are undefined; `renderEmail` ignores its
fourth argument (`TEMPLATES[…]` is not a function); `createInlineJobs` has no contributed handlers
(`No handler for job "invoicing.send-reminders"`) and accepts the replacement.

- [ ] **Step 3: Implement the registries** (`packages/domain/src/shared/ports.ts`)
  - Replace the comment above `export interface EmailTemplates` with:

```ts
/** Every email the product sends, with its typed data. The core's are below; a plugin adds its own
 *  by declaration merging, named "<plugin id>.<name>":
 *    declare module "@jairus/domain" { interface EmailTemplates { "invoicing.reminder": { … } } }
 *  Providers render the core's templates themselves (branding injected); a plugin's template returns
 *  EmailContent, which the provider lays out the same way. The core never builds HTML. */
```

  - After `export type EmailTemplateId = keyof EmailTemplates`, add:

```ts
/** The core's templates: every email provider renders exactly these itself. */
export const CORE_EMAIL_TEMPLATES = [
  "auth.verification-code",
  "auth.sign-in-link",
  "auth.password-reset",
  "auth.verify-email",
  "tenancy.invitation",
] as const satisfies readonly EmailTemplateId[]
export type CoreEmailTemplateId = (typeof CORE_EMAIL_TEMPLATES)[number]

/** One block of a contributed email, in order. Text is plain (the provider escapes it); a url is absolute. */
export type EmailBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "action"; label: string; url: string }
  | { kind: "code"; value: string }

/** What a contributed template returns; the provider adds the brand's layout, HTML and plain text. */
export interface EmailContent {
  subject: string
  /** The inbox preview line. */
  preview: string
  blocks: readonly EmailBlock[]
}

/** A contributed template: pure, from the message's data and the send time to its content. */
export type EmailTemplate<K extends EmailTemplateId> = (data: EmailTemplates[K], context: { brandName: string; now: Date }) => EmailContent

/** Contributed templates by id (composePlugins' `emails`), given to the email provider. */
export type EmailTemplateMap = { readonly [K in EmailTemplateId]?: EmailTemplate<K> }
```

  - Replace the comment above `export interface JobPayloads` with:

```ts
/** Work enqueued after a commit. Payloads carry what the handler needs, never secrets. A plugin adds
 *  its jobs by declaration merging, named "<plugin id>.<name>" (see EmailTemplates). */
```

  - After `export type JobName = keyof JobPayloads`, add:

```ts
/** The core's jobs: every jobs provider is given their handlers. */
export const CORE_JOBS = ["email.invitation"] as const satisfies readonly JobName[]
export type CoreJobName = (typeof CORE_JOBS)[number]

/** Runs one job. The runner retries a provider outage; the idempotency key is the enqueuer's. */
export type JobHandler<N extends JobName> = (payload: JobPayloads[N], context: { idempotencyKey: string | undefined }) => Promise<void>

/** Contributed handlers by job name (@jairus/plugin-kit's bindPlugins), given to the jobs provider. */
export type JobHandlerMap = { readonly [N in JobName]?: JobHandler<N> }
```

- [ ] **Step 4: Implement the email provider**
  - `packages/infra/email-resend/src/templates/index.tsx`:
    - The header comment becomes:

```tsx
// Every core email, keyed by CoreEmailTemplateId. The mapped type keeps the set closed: a new core id
// in @jairus/domain fails type-checking here until its template exists. A plugin's template returns
// EmailContent, laid out by contentBody with the same components.
```

    - The type import becomes `import type { CoreEmailTemplateId, EmailContent, EmailTemplates } from "@jairus/domain"`.
    - `type Template<K extends EmailTemplateId> = …` becomes `type Template<K extends CoreEmailTemplateId> = …`,
      and `export const TEMPLATES: { [K in EmailTemplateId]: Template<K> } = {` becomes
      `export const TEMPLATES: { [K in CoreEmailTemplateId]: Template<K> } = {`.
    - At the end of the file, add:

```tsx
/** A contributed template's content in the brand's layout. */
export function contentBody(content: EmailContent, brand: EmailBrand): ReactElement {
  return (
    <Layout brand={brand} preview={content.preview}>
      {content.blocks.map((block, i) =>
        block.kind === "paragraph" ? (
          <Paragraph key={i}>{block.text}</Paragraph>
        ) : block.kind === "action" ? (
          <Action key={i} brand={brand} href={block.url} label={block.label} />
        ) : (
          <Code key={i} value={block.value} />
        ),
      )}
    </Layout>
  )
}
```

  - `packages/infra/email-resend/src/email.ts`:
    - The domain import becomes
      `import { TimeoutError, UnavailableError, type CoreEmailTemplateId, type EmailContent, type EmailMessage, type EmailPort, type EmailTemplateMap, type LoggerPort } from "@jairus/domain"`,
      and the templates import becomes `import { contentBody, TEMPLATES } from "./templates"`.
    - In `ResendEmailOptions`, after `now?: () => Date`, add:

```ts
  /** Plugin templates (composePlugins' `emails`). A core template id is refused. */
  templates?: EmailTemplateMap
```

    - Replace `renderEmail` (comment and body) with:

```ts
type CoreTemplate = (data: EmailMessage["data"], brand: EmailBrand, now: Date) => { subject: string; body: Parameters<typeof render>[0] }
type ContributedTemplate = (data: EmailMessage["data"], context: { brandName: string; now: Date }) => EmailContent

/** Subject, HTML and plain text for one message: a core template, else a contributed one. Exported
 *  for previews and tests. */
export async function renderEmail(message: EmailMessage, brand: EmailBrand, now = new Date(), templates: EmailTemplateMap = {}) {
  if (Object.hasOwn(TEMPLATES, message.template)) {
    const template = TEMPLATES[message.template as CoreEmailTemplateId] as CoreTemplate
    const { subject, body } = template(message.data, brand, now)
    const html = await render(body)
    return { subject, html, text: toPlainText(html) }
  }
  const contributed = Object.hasOwn(templates, message.template) ? (templates[message.template] as ContributedTemplate | undefined) : undefined
  if (!contributed) throw new Error(`No template for email "${message.template}"`)
  const content = contributed(message.data, { brandName: brand.name, now })
  for (const block of content.blocks) {
    // Email clients have no base URL.
    if (block.kind === "action" && !/^https?:\/\//.test(block.url)) throw new Error(`Email "${message.template}" links to "${block.url}": links must be absolute`)
  }
  const html = await render(contentBody(content, brand))
  return { subject: content.subject, html, text: toPlainText(html) }
}

/** The plugin templates, refused when one would replace a core template. */
function contributedTemplates(options: ResendEmailOptions): EmailTemplateMap {
  const templates = options.templates ?? {}
  const replacing = Object.keys(templates).filter((id) => Object.hasOwn(TEMPLATES, id))
  if (replacing.length > 0) throw new Error(`Contributed email templates may not replace core ones: ${replacing.join(", ")}`)
  return templates
}
```

    - In `createResendEmail`'s `devLogOnly` branch, after `const now = …`, add
      `const templates = contributedTemplates(options)`, and its render call becomes
      `await renderEmail(message, options.brand, now(), templates)`.
    - In `emailOn`, after `const now = …`, add `const templates = contributedTemplates(options)`,
      and its render call becomes `const { subject, html, text } = await renderEmail(message, options.brand, now(), templates)`.

- [ ] **Step 5: Implement the jobs provider** (`packages/infra/jobs-inline/src/jobs.ts`)
  - The domain import becomes:

```ts
import {
  type CoreJobName,
  type ErrorReporterPort,
  type JobHandler,
  type JobHandlerMap,
  type JobsPort,
  type LoggerPort,
} from "@jairus/domain"
```

  - `JobHandlers` and its comment become:

```ts
/** One handler per core job: a missing one is a type error. Handlers run over ports (e.g. EmailPort). */
export type JobHandlers = { [N in CoreJobName]: JobHandler<N> }
```

  - In `InlineJobsOptions`, after `handlers: JobHandlers`, add:

```ts
  /** Plugin jobs (@jairus/plugin-kit's bindPlugins). A core job name is refused. */
  contributed?: JobHandlerMap
```

  - At the top of `createInlineJobs`, before `const remember = …`, add:

```ts
  const contributed = options.contributed ?? {}
  const replacing = Object.keys(contributed).filter((name) => Object.hasOwn(options.handlers, name))
  if (replacing.length > 0) throw new Error(`Contributed jobs may not replace core handlers: ${replacing.join(", ")}`)
```

  - The handler lookup in `enqueue` becomes:

```ts
      const handler = (Object.hasOwn(options.handlers, name) ? options.handlers[name as CoreJobName] : contributed[name]) as unknown as
        | ((p: typeof payload, c: { idempotencyKey: string | undefined }) => Promise<void>)
        | undefined
```

- [ ] **Step 6: Run them and see them pass**

```bash
pnpm --filter @jairus/domain exec vitest run src/shared
pnpm --filter @jairus/email-resend exec vitest run src/email.test.ts
pnpm --filter @jairus/jobs-inline exec vitest run src/jobs.test.ts
```

Expected: PASS.

- [ ] **Step 7: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/domain... --filter=@jairus/email-resend... --filter=@jairus/jobs-inline...
```

Expected: all pass, coverage at 90% or more in each package.

- [ ] **Step 8: READMEs**
  - `packages/domain/README.md`, the `shared` section: "`EmailTemplates` and `JobPayloads` are open
    registries: a plugin adds `"<plugin id>.<name>"` entries by declaration merging.
    `CORE_EMAIL_TEMPLATES` and `CORE_JOBS` list the core's; a contributed template returns
    `EmailContent` (`EmailTemplate`, `EmailTemplateMap`) and a contributed job is a `JobHandler`
    (`JobHandlerMap`)." *Public API*, the `/shared` row: add the new names.
  - `packages/infra/email-resend/README.md`:
    - *Public API*: the `renderEmail` row becomes
      `| \`renderEmail(message, brand, now?, templates?)\` → \`{ subject, html, text }\` | rendering only, for previews and tests: a core template, else a contributed one |`;
      the `TEMPLATES` row: "the core templates (one per `CoreEmailTemplateId`)".
    - Options table: add `| \`templates\` | plugin templates (\`composePlugins(…).emails\`); construction throws when one would replace a core template |`.
    - *Templates*: add "**Contributed templates** return `EmailContent` (subject, preview, paragraph,
      action and code blocks) and are laid out with the same `Layout`, `Paragraph`, `Action` and
      `Code`. Their text is escaped; an action's url must be absolute."
    - *How to extend*: "A plugin's email needs no change here: the plugin declares it in
      `EmailTemplates` and contributes its template (see `@jairus/plugin-kit`)."
    - Header and *Testing*: the counts.
  - `packages/infra/jobs-inline/README.md`:
    - *Public API* and *Wiring*: `createInlineJobs({ defer, handlers, contributed, reporter, logger })`,
      with `contributed: bound.jobs` from `bindPlugins`; a contributed name that is a core job throws
      at construction.
    - *Behaviour*: "Contributed jobs run exactly like the core's: after the response, retried on a
      provider outage, reported without their payload."
    - Header and *Testing*: the counts.

- [ ] **Step 9: Changeset**: `.changeset/open-email-job-registries.md`:

```md
---
"@jairus/domain": minor
"@jairus/email-resend": minor
"@jairus/jobs-inline": minor
---

Plugins send their own emails and run their own jobs (decision 0003, G4 and G5).

- `@jairus/domain`: `EmailTemplates` and `JobPayloads` are open registries (declaration merging). New `CORE_EMAIL_TEMPLATES`, `CORE_JOBS`, `EmailContent`, `EmailBlock`, `EmailTemplate`, `EmailTemplateMap`, `JobHandler` and `JobHandlerMap`.
- `@jairus/email-resend`: `createResendEmail({ templates })` renders contributed templates in the brand's layout; `renderEmail` takes them as a fourth argument. A contributed template may not replace a core one, and its links must be absolute.
- `@jairus/jobs-inline`: `createInlineJobs({ contributed })` runs contributed handlers; one may not replace a core handler.
```

- [ ] **Step 10: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the domain, email-resend and jobs-inline reports changed, and they are staged).

### Task 23: Domain events: the core announces committed changes (0003 `on`)

**Files:**
- Create: `packages/domain/src/shared/events.ts`
- Modify: `packages/domain/src/shared/{index,shared.test}.ts`, `packages/domain/README.md`
- Modify: `packages/application/src/tenancy/{organizations,members,lifecycle,tenancy.test}.ts`, `packages/application/README.md`
- Modify: `packages/testing/src/{fakes,fakes.test}.ts`, `packages/testing/README.md`
- Create: `.changeset/domain-events.md`
- Regenerated: `packages/domain/api/*.d.ts`, `packages/application/api/*.d.ts`, `packages/testing/api/index.d.ts`

**Interfaces:**
- Produces (`@jairus/domain/shared`): `interface DomainEvents` (open registry), `type DomainEventName`,
  `CORE_EVENTS`, `interface EventsPort { publish<N extends DomainEventName>(name: N, payload: DomainEvents[N]): Promise<void> }`,
  `noEvents`.
- Produces (`@jairus/testing`): `fakeEvents(fake?)` → `{ port: EventsPort; published: { name; payload }[] }`; it refuses to publish inside a transaction.
- Changes (`@jairus/application`, **breaking**): `events: EventsPort` is a required dependency of
  `makeCreateOrganization`, `makeEnsurePersonalOrg`, `makeAcceptInvitation`, `makeRemoveMember`,
  `makeLeaveOrg`, `makeDeleteOrg`, `makeRestoreOrg`, `makeRunMaintenance` and `makeDeleteAccount`.
  Each publishes after its transaction commits:

  | Use case | Event and payload |
  |---|---|
  | `createOrganization`; `ensurePersonalOrg` (only when it creates one) | `org.created` `{ orgId, actorUserId }` |
  | `deleteOrg` | `org.deleted` `{ orgId, actorUserId, soft: true }` |
  | `restoreOrg` | `org.restored` `{ orgId, actorUserId }` |
  | `runMaintenance` (each purge) | `org.purged` `{ orgId }` |
  | `acceptInvitation` | `invitation.accepted` `{ orgId, actorUserId }` |
  | `removeMember` | `member.removed` `{ orgId, actorUserId, userId }` |
  | `leaveOrg` | `member.left` `{ orgId, actorUserId }` |
  | `deleteAccount` | `org.deleted` `{ …, soft: false }` per erased organization; `member.left` per departure; `user.deleted` `{ actorUserId }` once the data is gone, before the auth account closes |

- [ ] **Step 1: Write the failing tests**
  - `packages/domain/src/shared/shared.test.ts`: add `CORE_EVENTS, noEvents,` and `type DomainEventName,`
    to the `"."` import, and inside `describe("open registries", …)` add:

```ts
  it("list every core event by name; noEvents publishes nothing", async () => {
    expectTypeOf<Exclude<DomainEventName, (typeof CORE_EVENTS)[number]>>().toEqualTypeOf<never>()
    expect(CORE_EVENTS).toHaveLength(8)
    await expect(noEvents.publish("org.purged", { orgId: "o1" })).resolves.toBeUndefined()
  })
```

  - `packages/testing/src/fakes.test.ts`: the import from `"./fakes"` becomes
    `import { fakeBilling, fakeDb, fakeEvents, fakeJobs } from "./fakes"`, and inside
    `describe("fake unit of work", …)` add:

```ts
  it("events are recorded in order, and refused inside a transaction", async () => {
    const fake = seed()
    const events = fakeEvents(fake)
    await events.port.publish("org.purged", { orgId: "o1" })
    await expect(fake.db.transaction(() => events.port.publish("org.purged", { orgId: "o2" }))).rejects.toThrow(/inside a database transaction/)
    expect(events.published).toEqual([{ name: "org.purged", payload: { orgId: "o1" } }])
  })
```

  - `packages/application/src/tenancy/tenancy.test.ts`:
    - Add `events: noEvents` to every existing construction of the nine use cases (the new tests
      below are added afterwards and are not touched):

```bash
sed -i -E 's/make(CreateOrganization|EnsurePersonalOrg|AcceptInvitation|RemoveMember|LeaveOrg|DeleteOrg|RestoreOrg|RunMaintenance|DeleteAccount)\(\{ /&events: noEvents, /g' packages/application/src/tenancy/tenancy.test.ts
grep -cE "make(CreateOrganization|EnsurePersonalOrg|AcceptInvitation|RemoveMember|LeaveOrg|DeleteOrg|RestoreOrg|RunMaintenance|DeleteAccount)\(\{ events: noEvents" packages/application/src/tenancy/tenancy.test.ts
```

      ```bash
      grep -cE "make(CreateOrganization|EnsurePersonalOrg|AcceptInvitation|RemoveMember|LeaveOrg|DeleteOrg|RestoreOrg|RunMaintenance|DeleteAccount)\(\{" packages/application/src/tenancy/tenancy.test.ts
      ```

      Expected: both counts are equal, so no construction was missed.
    - The domain import becomes `import { ForbiddenError, noEvents, ok, err, type AuthPort } from "@jairus/domain"`,
      and the testing import becomes
      `import { fakeBilling, fakeClock, fakeEvents, fakeJobs, idGenerator, type FakeDb } from "@jairus/testing"`.
    - At the end of the file, add:

```ts
describe("domain events", () => {
  it("announces each organization change once, after its transaction commits", async () => {
    const { fake, orgId } = orgWorld()
    const events = fakeEvents(fake)
    const created = await makeCreateOrganization({ db: fake.db, newId: idGenerator(800), events: events.port })(owner, "Initech")
    await makeRemoveMember({ db: fake.db, events: events.port })(admin, orgId, ids.member3)
    await makeLeaveOrg({ db: fake.db, events: events.port })(admin, orgId)
    await makeDeleteOrg({ db: fake.db, billing: fakeBilling(fake).port, policy, events: events.port })(owner, created.id)
    await makeRestoreOrg({ db: fake.db, clock: fakeClock(now), policy, events: events.port })(owner, created.id)
    expect(events.published).toEqual([
      { name: "org.created", payload: { orgId: created.id, actorUserId: ids.member } },
      { name: "member.removed", payload: { orgId, actorUserId: ids.member2, userId: ids.member3 } },
      { name: "member.left", payload: { orgId, actorUserId: ids.member2 } },
      { name: "org.deleted", payload: { orgId: created.id, actorUserId: ids.member, soft: true } },
      { name: "org.restored", payload: { orgId: created.id, actorUserId: ids.member } },
    ])
  })

  it("ensurePersonalOrg announces only the organization it creates", async () => {
    const fake = seeded()
    const events = fakeEvents(fake)
    const ensure = makeEnsurePersonalOrg({ db: fake.db, newId: idGenerator(900), events: events.port })
    const first = await ensure(owner)
    await ensure(owner)
    expect(events.published).toEqual([{ name: "org.created", payload: { orgId: first.id, actorUserId: ids.member } }])
  })

  it("announces a joining member, an erased account and a purge", async () => {
    const { fake, orgId } = orgWorld()
    const events = fakeEvents(fake)
    const newcomer = "00000000-0000-4000-8000-0000000000c8"
    fake.state.directory.set(newcomer, { email: "join@x.test", name: "Join" })
    const invitation = await makeInviteMember({ db: fake.db, jobs: fakeJobs(fake).port, clock: fakeClock(now), policy })(owner, orgId, { email: "join@x.test", role: "member" }, (t) => t)
    await makeAcceptInvitation({ db: fake.db, events: events.port })(memberSession(newcomer), `token-${invitation.id}`)
    const solo = "00000000-0000-4000-8000-0000000000f3"
    fake.state.orgs.set(solo, { organization: { id: solo, name: "Solo", slug: "solo" }, createdAt: now, deletedAt: null })
    fake.state.memberships.push({ orgId: solo, userId: ids.member3, role: "owner", createdAt: now })
    await makeDeleteAccount({ db: fake.db, billing: fakeBilling(fake).port, auth: { deleteOwnAccount: async () => ok(undefined) }, events: events.port })(plain)
    fake.state.orgs.get(orgId)!.deletedAt = new Date("2029-12-01T00:00:00Z")
    await makeRunMaintenance({ admin: fake.admin, clock: fakeClock(now), policy, events: events.port })({ auditRetentionDays: 365 })
    expect(events.published).toEqual([
      { name: "invitation.accepted", payload: { orgId, actorUserId: newcomer } },
      { name: "org.deleted", payload: { orgId: solo, actorUserId: ids.member3, soft: false } },
      { name: "member.left", payload: { orgId, actorUserId: ids.member3 } },
      { name: "user.deleted", payload: { actorUserId: ids.member3 } },
      { name: "org.purged", payload: { orgId } },
    ])
  })

  it("announces nothing when the change rolls back", async () => {
    const { fake, orgId } = orgWorld()
    const events = fakeEvents(fake)
    fake.failNextAudit()
    await expect(makeLeaveOrg({ db: fake.db, events: events.port })(plain, orgId)).rejects.toThrow()
    expect(events.published).toEqual([])
  })
})
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/domain exec vitest run src/shared
pnpm --filter @jairus/testing exec vitest run src/fakes.test.ts
pnpm --filter @jairus/application exec vitest run src/tenancy
```

Expected: FAIL. `CORE_EVENTS`, `noEvents` and `fakeEvents` do not exist; nothing is published.

- [ ] **Step 3: Implement the domain port.** Create `packages/domain/src/shared/events.ts`:

```ts
// Domain events: facts the core announces after the change has committed, so a plugin can react
// (decision 0003 `on`). A plugin may add its own by declaration merging, named "<plugin id>.<name>".
// Payloads carry ids only.
import type { Id } from "./value-objects"

export interface DomainEvents {
  /** A new organization; its creator is the owner. */
  "org.created": { orgId: Id; actorUserId: Id }
  /** Soft: restorable for the grace period. Hard: erased with its owner's account. */
  "org.deleted": { orgId: Id; actorUserId: Id; soft: boolean }
  "org.restored": { orgId: Id; actorUserId: Id }
  /** Erased by the maintenance run after the grace period: no actor. */
  "org.purged": { orgId: Id }
  /** The actor joined the organization. */
  "invitation.accepted": { orgId: Id; actorUserId: Id }
  "member.removed": { orgId: Id; actorUserId: Id; userId: Id }
  /** The actor left the organization (also when erasing their account). */
  "member.left": { orgId: Id; actorUserId: Id }
  /** The account's data is erased; its memberships went with it. */
  "user.deleted": { actorUserId: Id }
}
export type DomainEventName = keyof DomainEvents

/** The events the core publishes. */
export const CORE_EVENTS = [
  "org.created",
  "org.deleted",
  "org.restored",
  "org.purged",
  "invitation.accepted",
  "member.removed",
  "member.left",
  "user.deleted",
] as const satisfies readonly DomainEventName[]

/** Announces a committed change. Called after the transaction, never inside one. A subscriber's
 *  failure is the dispatcher's to report: publish never fails a use case that has committed. */
export interface EventsPort {
  publish<N extends DomainEventName>(name: N, payload: DomainEvents[N]): Promise<void>
}

/** For use cases built without subscribers (scripts, tests). */
export const noEvents: EventsPort = { publish: async () => {} }
```

  `packages/domain/src/shared/index.ts` becomes:

```ts
export * from "./errors"
export * from "./events"
export * from "./ports"
export * from "./result"
export * from "./value-objects"
```

- [ ] **Step 4: Implement the fake** (`packages/testing/src/fakes.ts`)
  - Add `type DomainEventName,`, `type DomainEvents,` and `type EventsPort,` to the `@jairus/domain`
    type imports (alphabetical).
  - In the header, the line listing the fake providers becomes
    `//  - counts open transactions, and every fake PROVIDER (billing, auth admin, email, jobs, events)`.
  - At the end of the file, add:

```ts
export function fakeEvents(fake?: FakeDb) {
  const published: { name: DomainEventName; payload: DomainEvents[DomainEventName] }[] = []
  const port: EventsPort = {
    publish: async (name, payload) => {
      // Subscribers must never see a change that may still roll back.
      outsideTransaction(fake, "EventsPort.publish")
      published.push({ name, payload })
    },
  }
  return { port, published }
}
```

- [ ] **Step 5: Publish after commit** (`packages/application/src/tenancy/`)
  - `organizations.ts`:
    - The import becomes
      `import { personalOrgName, slugify, TENANCY_EVENTS, ValidationError, type DbPort, type EventsPort, type Repos, type Session } from "@jairus/domain"`.
    - `type Deps = { db: DbPort; newId: () => string }` becomes
      `type Deps = { db: DbPort; newId: () => string; events: EventsPort }`.
    - `makeCreateOrganization`'s last line `return deps.db.withUser(caller.userId, (repos) => create(repos, deps, caller, trimmed))` becomes:

```ts
    const organization = await deps.db.withUser(caller.userId, (repos) => create(repos, deps, caller, trimmed))
    await deps.events.publish("org.created", { orgId: organization.id, actorUserId: caller.userId })
    return organization
```

    - `makeEnsurePersonalOrg` becomes:

```ts
export function makeEnsurePersonalOrg(deps: Deps) {
  return (async (caller) => {
    const { organization, created } = await deps.db.withUser(caller.userId, async (repos) => {
      const [oldest] = await repos.orgs.listForUser(caller.userId)
      if (oldest) return { organization: oldest.organization, created: false }
      return { organization: await create(repos, deps, caller, personalOrgName(caller.name)), created: true }
    })
    if (created) await deps.events.publish("org.created", { orgId: organization.id, actorUserId: caller.userId })
    return organization
  }) satisfies EnsurePersonalOrg
}
```

  - `members.ts`:
    - The header's second paragraph gains a last line:
      `// Events are published after the transaction commits, so a subscriber never sees a rollback.`
    - Add `type EventsPort,` to the `@jairus/domain` type imports (after `type DbPort,`).
    - `makeAcceptInvitation` becomes:

```ts
export function makeAcceptInvitation(deps: { db: DbPort; events: EventsPort }) {
  return (async (caller, token) => {
    if (!token || token.length > MAX_TOKEN_LENGTH) throw new ValidationError("This invitation link is malformed")
    const orgId = await deps.db.withUser(caller.userId, async (repos) => {
      const joined = await repos.invitations.accept(caller.userId, token)
      if (!joined) throw new ValidationError("This invitation is invalid, expired, or for another email address")
      await repos.audit.record({
        orgId: joined,
        actorUserId: caller.userId,
        actorKind: "user",
        action: TENANCY_EVENTS.INVITATION_ACCEPTED,
        targetType: "membership",
        targetId: caller.userId,
      })
      return joined
    })
    await deps.events.publish("invitation.accepted", { orgId, actorUserId: caller.userId })
    return orgId
  }) satisfies AcceptInvitation
}
```

    - `makeRemoveMember(deps: { db: DbPort })` becomes `makeRemoveMember(deps: { db: DbPort; events: EventsPort })`,
      and after its `await deps.db.withOrg(…)` statement add:

```ts
    await deps.events.publish("member.removed", { orgId, actorUserId: caller.userId, userId: targetUserId })
```

    - `makeLeaveOrg` becomes:

```ts
export function makeLeaveOrg(deps: { db: DbPort; events: EventsPort }) {
  return (async (caller, orgId) => {
    await deps.db.withOrg(caller.userId, orgId, async (repos, ctx) => {
      if (ctx.role === "owner" && wouldLeaveNoOwner(await repos.orgs.listMembers(orgId), caller.userId)) {
        throw new ValidationError("You are the last owner. Transfer ownership or delete the organization first.")
      }
      // The audit row and the removal commit together, so a leave is never unaudited.
      await repos.audit.record({
        orgId,
        actorUserId: caller.userId,
        actorKind: "user",
        action: TENANCY_EVENTS.MEMBER_LEFT,
        targetType: "membership",
        targetId: caller.userId,
      })
      await repos.orgs.removeMember(orgId, caller.userId)
    })
    await deps.events.publish("member.left", { orgId, actorUserId: caller.userId })
  }) satisfies LeaveOrg
}
```

  - `lifecycle.ts`:
    - The header's last paragraph gains a last line:
      `// Events are published after each transaction commits.`
    - Add `type EventsPort,` to the `@jairus/domain` type imports (after `type DbPort,`).
    - `makeDeleteOrg(deps: { db: DbPort; billing: Billing; policy: … })` gains `events: EventsPort`
      in its deps type, and after its `await deps.db.withOrg(…)` statement add:

```ts
    await deps.events.publish("org.deleted", { orgId, actorUserId: caller.userId, soft: true })
```

    - `makeRestoreOrg` becomes:

```ts
export function makeRestoreOrg(deps: { db: DbPort; clock: Clock; policy: Pick<OrganizationPolicy, "deleteGraceDays">; events: EventsPort }) {
  return (async (caller, orgId) => {
    await deps.db.withUser(caller.userId, async (repos) => {
      const deleted = (await repos.orgs.listDeletedForUser(caller.userId)).find((d) => d.organization.id === orgId)
      if (!deleted) throw new NotFoundError("No deleted organization to restore")
      if (!canInOrg(deleted.role, "org:delete")) throw new ForbiddenError("Only an owner can restore the organization")
      if (purgeAt(deleted.deletedAt, deps.policy.deleteGraceDays) <= deps.clock.now()) {
        throw new ValidationError("The restore window has passed")
      }
      await repos.orgs.restore(orgId)
      await repos.audit.record({
        orgId,
        actorUserId: caller.userId,
        actorKind: "user",
        action: TENANCY_EVENTS.ORG_RESTORED,
        targetType: "organization",
        targetId: orgId,
      })
    })
    await deps.events.publish("org.restored", { orgId, actorUserId: caller.userId })
  }) satisfies RestoreOrg
}
```

    - `makeDeleteAccount(deps: { db: DbPort; billing: Billing; auth: Pick<AuthPort, "deleteOwnAccount"> })`
      gains `events: EventsPort` in its deps type. Step 3 of its doc comment becomes
      `3. One transaction: audit the departures and the deletion, delete the profile (memberships go with it), then announce them.`
      In the `for (const orgId of toDelete)` loop, after the `await deps.db.withOrg(…)` statement, add:

```ts
      await deps.events.publish("org.deleted", { orgId, actorUserId: caller.userId, soft: false })
```

      and after the `await deps.db.withUser(…)` statement that deletes the profile (before
      `const deleted = await deps.auth.deleteOwnAccount()`), add:

```ts
    // The data is gone whatever the auth service answers next, and a retry finds nothing to announce.
    for (const orgId of toLeave) await deps.events.publish("member.left", { orgId, actorUserId: caller.userId })
    await deps.events.publish("user.deleted", { actorUserId: caller.userId })
```

    - `makeRunMaintenance(deps: { admin: DbPort; clock: Clock; policy: … })` gains `events: EventsPort`
      in its deps type, and inside its `for (const orgId of ids)` loop, after the
      `await deps.admin.transaction(…)` statement, add:

```ts
      await deps.events.publish("org.purged", { orgId })
```

- [ ] **Step 6: Run them and see them pass**

```bash
pnpm --filter @jairus/domain exec vitest run src/shared
pnpm --filter @jairus/testing exec vitest run src/fakes.test.ts
pnpm --filter @jairus/application test
```

Expected: PASS, the whole application suite included.

- [ ] **Step 7: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/domain... --filter=@jairus/testing... --filter=@jairus/application...
```

Expected: all pass, coverage at 90% or more in each package (`@jairus/testing` at 100%).

- [ ] **Step 8: READMEs**
  - `packages/domain/README.md`, the `shared` section: "**Domain events.** `DomainEvents` is an open
    registry of what the core announces after a commit (`CORE_EVENTS`); `EventsPort.publish` is
    called after the transaction, never inside it, and never fails the use case (the dispatcher,
    `bindPlugins` in `@jairus/plugin-kit`, reports a subscriber's failure). `noEvents` is for scripts
    and tests." *Public API*, the `/shared` row: add `DomainEvents`, `DomainEventName`, `CORE_EVENTS`,
    `EventsPort`, `noEvents`. *How to extend*: "A new core event: its entry in `DomainEvents` and
    `CORE_EVENTS`, published by the use case after its transaction, with a test using `fakeEvents`."
  - `packages/application/README.md`:
    - *The shape of every use case*: add "A use case that changes an organization or an account
      publishes its event after the transaction commits (`deps.events`); nothing is published when
      it rolls back."
    - Catalogue: add the event to the rows of the nine use cases (the table in this task's
      *Interfaces*), and `events` to their dependencies.
    - *Rules*: add `- [test] **Events after commit.** \`fakeEvents\` refuses a publish inside a transaction, and the tenancy tests prove each event and that a rollback announces nothing.`
    - Header and *Testing*: the counts.
  - `packages/testing/README.md`: *Public API*, add
    `| \`fakeEvents(fake?)\` | \`EventsPort\`; records \`published\` in order; refuses to publish inside a transaction |`;
    *Coverage of the ports*: `EventsPort` covered. Header and *Testing*: the counts.

- [ ] **Step 9: Changeset**: `.changeset/domain-events.md`:

```md
---
"@jairus/domain": minor
"@jairus/application": minor
"@jairus/testing": minor
---

The core announces committed changes as domain events (decision 0003 `on`).

- `@jairus/domain`: `DomainEvents` (an open registry), `CORE_EVENTS`, `EventsPort` and `noEvents`.
- `@jairus/application`: **breaking**. `makeCreateOrganization`, `makeEnsurePersonalOrg`, `makeAcceptInvitation`, `makeRemoveMember`, `makeLeaveOrg`, `makeDeleteOrg`, `makeRestoreOrg`, `makeRunMaintenance` and `makeDeleteAccount` take a required `events: EventsPort` and publish `org.created`, `org.deleted`, `org.restored`, `org.purged`, `invitation.accepted`, `member.removed`, `member.left` and `user.deleted` after their transaction commits.
- `@jairus/testing`: `fakeEvents`, which refuses to publish inside a transaction.
```

- [ ] **Step 10: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the domain, application and testing reports changed, and they are staged).

### Task 24: Plugin repositories, and plan ids from the product's catalog (H-2)

**Files:**
- Modify: `packages/domain/src/persistence/ports.ts`, `src/billing/{entities,billing.test}.ts`, `packages/domain/README.md`
- Create: `packages/infra/db-postgres/src/repos/{plugins,plugins.test}.ts`
- Modify: `packages/infra/db-postgres/src/repos/index.ts`, `src/{ports,index,system,admin,ports.db.test}.ts`, `packages/infra/db-postgres/README.md`
- Modify: `packages/testing/src/{fakes,fakes.test}.ts`, `packages/testing/README.md`
- Modify: `packages/branding/src/{validate,branding.test}.ts`, `packages/branding/README.md`, `branding/README.md`
- Modify: `plugins/README.md`
- Create: `.changeset/plugin-repositories-and-plan-ids.md`
- Regenerated: `packages/domain/api/*.d.ts`, `packages/infra/db-postgres/api/*.d.ts`, `packages/testing/api/index.d.ts`, `packages/branding/api/index.d.ts`

**Interfaces:**
- Produces (`@jairus/domain/persistence`): `type SqlValue = string | number | boolean | null | Date`;
  `interface SqlExecutor { query<Row extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: readonly SqlValue[]): Promise<Row[]> }`;
  `interface PluginRepos { readonly [pluginId: string]: unknown }` (open registry);
  `type PluginRepoFactories = Readonly<Record<string, (sql: SqlExecutor) => unknown>>`.
  `Repos` and `ReadRepos` gain `plugins: PluginRepos` (**breaking** for anything implementing them).
- Changes (`@jairus/domain/billing`, **breaking**): `type PlanTier = string` (a plan id from the
  product's catalog); new `isPlanId(value: string): boolean`; `PLAN_TIERS` is removed.
- Changes (`@jairus/db-postgres`): `DbOptions.pluginRepos?: PluginRepoFactories`, used by
  `createDb`, `createAdminDb` and `createSystemDb`.
- Changes (`@jairus/testing`): `fakeDb(state?, clock?, newId?, options?: FakeDbOptions)` with
  `FakeDbOptions { plugins?: () => PluginRepos }`.
- Changes (`@jairus/branding`): a plan id is any `isPlanId` slug; `defaultPlanId` must be in the catalog (as before).

- [ ] **Step 1: Write the failing unit tests**
  - Create `packages/infra/db-postgres/src/repos/plugins.test.ts`:

```ts
import { ValidationError, type SqlValue } from "@jairus/domain"
import { PgDialect } from "drizzle-orm/pg-core"
import { describe, expect, it } from "vitest"
import { sqlOf } from "./plugins"

const compiled = (text: string, params?: readonly SqlValue[]) => new PgDialect().sqlToQuery(sqlOf(text, params))

describe("sqlOf (plugin SQL)", () => {
  it("binds each placeholder to its value, in any order and more than once", () => {
    expect(compiled("select * from app.invoicing_invoice where org_id = $1 and number > $2 and org_id = $1", ["o1", 7])).toEqual({
      sql: "select * from app.invoicing_invoice where org_id = $1 and number > $2 and org_id = $3",
      params: ["o1", 7, "o1"],
    })
    expect(compiled("select 1")).toEqual({ sql: "select 1", params: [] })
  })

  it("refuses a placeholder without a value and a value without a placeholder", () => {
    expect(() => sqlOf("select $2", ["a"])).toThrow(ValidationError)
    expect(() => sqlOf("select $0", ["a"])).toThrow(ValidationError)
    expect(() => sqlOf("select 1", ["a"])).toThrow(/needs a placeholder/)
  })
})
```

  - `packages/testing/src/fakes.test.ts`, inside `describe("fake unit of work", …)`, add:

```ts
  it("hands each plugin's fake repositories to every transaction", async () => {
    const notes: string[] = []
    const fake = fakeDb(undefined, undefined, undefined, { plugins: () => ({ notes: { add: async (note: string) => void notes.push(note) } }) })
    await fake.db.transaction((r) => (r.plugins.notes as { add(note: string): Promise<void> }).add("first"))
    await fake.read.withUser("u1", async (r) => expect(Object.keys(r.plugins)).toEqual(["notes"]))
    expect(notes).toEqual(["first"])
    expect(await fakeDb().db.transaction(async (r) => r.plugins)).toEqual({})
  })
```

  - `packages/domain/src/billing/billing.test.ts`:
    - The import becomes
      `import { effectivePlan, entitled, findPlan, isPlanId, limitOf, mergeProviderState, subscriptionStatusOf, upgradesFrom, type PlanDef } from "."`.
    - In `describe("findPlan", …)`, `PLAN_TIERS.map((id) => ({` becomes `(["free", "basic", "pro"] as const).map((id) => ({`.
    - Add:

```ts
describe("plan ids", () => {
  it("come from the product's catalog: any lowercase slug", () => {
    for (const id of ["free", "team", "pro-2026"]) expect(isPlanId(id)).toBe(true)
    for (const id of ["", "Pro", "2pro", "pro plan", "pro_plan"]) expect(isPlanId(id)).toBe(false)
  })
})
```

  - `packages/branding/src/branding.test.ts`:
    - In `describe("defineBranding", …)`, add as its second test:

```ts
  it("accepts the product's own plan ids", () => {
    const config = shipped()
    config.plans[2]!.id = "team"
    expect(defineBranding(config).plans.map((p) => p.id)).toEqual(["free", "basic", "team"])
  })
```

    - In the `"defineBranding rejects"` table, after the `"a duplicate plan id"` row, add:

```ts
    ["a malformed plan id", (c) => (c.plans[2]!.id = "Pro Plan"), /plans\.2\.id: must be a plan id/],
```

- [ ] **Step 2: Run them and see them fail**

```bash
pnpm --filter @jairus/db-postgres exec vitest run src/repos/plugins.test.ts
pnpm --filter @jairus/testing exec vitest run src/fakes.test.ts
pnpm --filter @jairus/domain exec vitest run src/billing
pnpm --filter @jairus/branding exec vitest run
```

Expected: FAIL. `./plugins` does not exist; the fake has no `plugins`; `isPlanId` is undefined;
branding refuses `"team"` (`z.enum(PLAN_TIERS)`).

- [ ] **Step 3: Implement the domain**
  - `packages/domain/src/persistence/ports.ts`: after the import block, add:

```ts
/** A value a plugin's SQL may bind. */
export type SqlValue = string | number | boolean | null | Date

/** Parameterised SQL ($1, $2, …) in the current transaction and its row-level-security scope, for a
 *  plugin's repositories: a plugin may not import a database driver. Never put a $n inside a string
 *  literal; bind the value instead. */
export interface SqlExecutor {
  query<Row extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: readonly SqlValue[]): Promise<Row[]>
}

/** Each enabled plugin's repositories, under its id (`repos.plugins.<id>`). A plugin types its own
 *  entry by declaration merging:
 *    declare module "@jairus/domain" { interface PluginRepos { invoicing: InvoicingRepos } } */
export interface PluginRepos {
  readonly [pluginId: string]: unknown
}

/** How a database provider builds them, in every transaction: plugin id → factory
 *  (composePlugins' `repos`). */
export type PluginRepoFactories = Readonly<Record<string, (sql: SqlExecutor) => unknown>>
```

    In `Repos`, after `billingEvents: BillingEventLedger`, add:

```ts
  /** Each enabled plugin's repositories, in this transaction and scope. */
  plugins: PluginRepos
```

    In `ReadRepos`, after `planOverrides: …`, add:

```ts
  /** Each enabled plugin's repositories (the transaction is read-only). */
  plugins: PluginRepos
```

  - `packages/domain/src/billing/entities.ts`: the first two declarations become:

```ts
/** A plan id from the product's catalog (@product/branding): lowercase letters, digits and "-",
 *  e.g. "free" or "team". The core never lists plans. */
export type PlanTier = string

/** True for a well-formed plan id (the catalog's validation). */
export function isPlanId(value: string): boolean {
  return /^[a-z][a-z0-9-]*$/.test(value)
}
```

- [ ] **Step 4: Implement `db-postgres`**
  - Create `packages/infra/db-postgres/src/repos/plugins.ts`:

```ts
// Plugin repositories (decision 0003): a plugin may not import a database driver, so its
// repositories get parameterised SQL bound to the current transaction, and so to its RLS scope.
import { ValidationError, type PluginRepoFactories, type PluginRepos, type SqlExecutor, type SqlValue } from "@jairus/domain"
import { sql, type SQL } from "drizzle-orm"
import type { Tx } from "../connection"

/** "… $1 … $2 …" and its values as one query. Every placeholder needs a value and every value a
 *  placeholder, so a mistake fails before the database sees it. */
export function sqlOf(text: string, params: readonly SqlValue[] = []): SQL {
  const query = sql.empty()
  const used = new Set<number>()
  text.split(/\$(\d+)/).forEach((part, i) => {
    if (i % 2 === 0) {
      if (part) query.append(sql.raw(part))
      return
    }
    const index = Number(part) - 1
    if (index < 0 || index >= params.length) throw new ValidationError(`SQL placeholder $${part} has no value`)
    used.add(index)
    query.append(sql`${params[index]}`)
  })
  if (used.size !== params.length) throw new ValidationError("Every SQL value needs a placeholder ($1, $2, …)")
  return query
}

function executor(tx: Tx): SqlExecutor {
  return {
    query: async <Row extends Record<string, unknown>>(text: string, params?: readonly SqlValue[]) =>
      Array.from(await tx.execute<Row>(sqlOf(text, params))),
  }
}

/** Each plugin's repositories over this transaction. */
export function pluginRepos(tx: Tx, factories: PluginRepoFactories): PluginRepos {
  const sqlFor = executor(tx)
  return Object.fromEntries(Object.entries(factories).map(([id, make]) => [id, make(sqlFor)]))
}
```

  - `src/repos/index.ts`: add `import type { PluginRepoFactories, Repos } from "@jairus/domain"`
    (replacing the `Repos`-only import) and `import { pluginRepos } from "./plugins"`;
    `makeRepos` becomes:

```ts
export function makeRepos(tx: Tx, view: DirectoryView, plugins: PluginRepoFactories = {}): Repos {
  return {
    profiles: profilesRepo(tx),
    orgs: orgsRepo(tx, view),
    invitations: invitationsRepo(tx),
    memberDirectory: memberDirectoryRepo(tx, view),
    roles: rolesRepo(tx),
    permissions: permissionsRepo(tx),
    audit: auditRepo(tx),
    subscriptions: subscriptionsRepo(tx),
    billingCustomers: billingCustomersRepo(tx),
    planOverrides: planOverridesRepo(tx),
    billingEvents: billingEventsRepo(tx),
    plugins: pluginRepos(tx, plugins),
  }
}
```

  - `src/ports.ts`: the domain import gains `type PluginRepoFactories,`; `makeDbPort` and
    `makeReadPort` become:

```ts
export function makeDbPort(run: RunScoped, view: DirectoryView, plugins: PluginRepoFactories = {}, readOnly = false): DbPort {
  const repos = (tx: Tx) => makeRepos(tx, view, plugins)
  return {
    withUser: (userId, fn) => run({ userId }, (tx) => fn(repos(tx)), { readOnly }),
    withOrg: (userId, orgId, fn) => run({ userId, orgId }, async (tx) => fn(repos(tx), { role: await roleIn(tx, userId, orgId) }), { readOnly }),
    transaction: (fn) => run({}, (tx) => fn(repos(tx)), { readOnly }),
  }
}

/** Pages read through BEGIN READ ONLY: a write is refused by the database, not just by the type. */
export function makeReadPort(run: RunScoped, view: DirectoryView, plugins: PluginRepoFactories = {}): ReadDbPort {
  const { withUser, withOrg } = makeDbPort(run, view, plugins, true)
  return { withUser, withOrg }
}
```

  - `src/index.ts`: the domain import becomes
    `import type { CatalogReadPort, DbPort, PluginRepoFactories, ReadDbPort } from "@jairus/domain"`;
    `DbOptions` becomes:

```ts
export interface DbOptions extends ConnectionOptions {
  /** Per-statement deadline in ms. Default 10 000. */
  statementTimeoutMs?: number
  /** The plugins' repositories (composePlugins' `repos`), built in every transaction as repos.plugins. */
  pluginRepos?: PluginRepoFactories
}
```

    and in `createDb`, `dbPort: makeDbPort(run, "member_directory", options.pluginRepos),` and
    `readPort: makeReadPort(run, "member_directory", options.pluginRepos),`.
  - `src/system.ts`: both `makeRepos(tx, "member_directory")` calls become
    `makeRepos(tx, "member_directory", options.pluginRepos)`.
  - `src/admin.ts`: `dbAdminPort: makeDbPort(run, "user_directory"),` becomes
    `dbAdminPort: makeDbPort(run, "user_directory", options.pluginRepos),`.

- [ ] **Step 5: Implement the fake** (`packages/testing/src/fakes.ts`)
  - Add `type PluginRepos,` to the `@jairus/domain` type imports.
  - Before `export function fakeDb(`, add:

```ts
export interface FakeDbOptions {
  /** Each plugin's fake repositories (repos.plugins), built for every transaction. Their state is the
   *  plugin's own: it is not rolled back with the core's. */
  plugins?: () => PluginRepos
}
```

  - `export function fakeDb(state: State = emptyState(), clock: Clock = fakeClock(), newId = idGenerator()): FakeDb {`
    becomes
    `export function fakeDb(state: State = emptyState(), clock: Clock = fakeClock(), newId = idGenerator(), options: FakeDbOptions = {}): FakeDb {`.
  - In `repos`, after the `billingEvents` entry, add `plugins: options.plugins?.() ?? {},`.

- [ ] **Step 6: Implement branding** (`packages/branding/src/validate.ts`)
  - The domain import becomes
    `import { isPlanId, PERMISSIONS, slugify, SOCIAL_PROVIDERS, type PlanDef, type PlanTier, type RoleSeed } from "@jairus/domain"`.
  - After `const key = …`, add:

```ts
const planId = z.string().refine(isPlanId, "must be a plan id (lowercase letters, digits and -)")
```

  - `id: z.enum(PLAN_TIERS),` becomes `id: planId,`, and `defaultPlanId: z.enum(PLAN_TIERS),` becomes `defaultPlanId: planId,`.

- [ ] **Step 7: Run them and see them pass**

```bash
pnpm --filter @jairus/db-postgres exec vitest run src/repos/plugins.test.ts
pnpm --filter @jairus/testing exec vitest run src/fakes.test.ts
pnpm --filter @jairus/domain exec vitest run src/billing
pnpm --filter @jairus/branding exec vitest run
```

Expected: PASS.

- [ ] **Step 8: Write the database test** (`packages/infra/db-postgres/src/ports.db.test.ts`)
  - The domain import gains `type SqlExecutor`.
  - After `const admin = createAdminDb(…)`, add:

```ts
// A plugin's repositories, as a plugin writes them: SQL only, no driver.
function probeRepos(sql: SqlExecutor) {
  return {
    scope: async () =>
      (await sql.query<{ user_id: string | null; org_id: string | null }>("select app.current_user_id()::text as user_id, app.current_org_id()::text as org_id"))[0]!,
    members: async (orgId: string) =>
      (await sql.query<{ user_id: string }>("select user_id::text as user_id from app.membership where org_id = $1 order by user_id", [orgId])).map((r) => r.user_id),
    note: (orgId: string, userId: string) =>
      sql.query("insert into app.audit_log (org_id, actor_user_id, actor_kind, action, target_type) values ($1, $2, 'user', 'verify.plugin', 'test')", [orgId, userId]),
  }
}
const probe = (repos: { plugins: unknown }) => (repos.plugins as { probe: ReturnType<typeof probeRepos> }).probe
const pluginDb = createDb({ url: env.DATABASE_URL!, pluginRepos: { probe: probeRepos } })
```

  - In `afterAll`, the closing `Promise.all([…])` gains `pluginDb.close()`.
  - At the end of the file, add:

```ts
describe("plugin repositories", () => {
  let org: Id
  beforeAll(async () => {
    org = (await pluginDb.dbPort.withUser(people.ana.id, (r) => r.orgs.create({ name: "Plugin", slug: `plugin-${run}`, ownerId: people.ana.id }))).id
    orgs.push(org)
  })

  it("run in the caller's transaction and scope, under row-level security", async () => {
    const seen = await pluginDb.dbPort.withOrg(people.ana.id, org, async (r) => ({ scope: await probe(r).scope(), members: await probe(r).members(org) }))
    expect(seen).toEqual({ scope: { user_id: people.ana.id, org_id: org }, members: [people.ana.id] })
    expect(await pluginDb.dbPort.withUser(people.cy.id, (r) => probe(r).members(org))).toEqual([])
  })

  it("commit and roll back with the use case's other writes, and stay read-only on the read port", async () => {
    await expect(
      pluginDb.dbPort.withOrg(people.ana.id, org, async (r) => {
        await probe(r).note(org, people.ana.id)
        throw new Error("rolled back")
      }),
    ).rejects.toThrow()
    await pluginDb.dbPort.withOrg(people.ana.id, org, (r) => probe(r).note(org, people.ana.id))
    const rows = await owner`select count(*)::int as n from app.audit_log where org_id = ${org} and action = 'verify.plugin'`
    expect(rows[0]!.n).toBe(1)
    await expect(pluginDb.dbPort.withUser(people.cy.id, (r) => probe(r).note(org, people.cy.id))).rejects.toBeInstanceOf(ForbiddenError)
    await expect(pluginDb.readPort.withOrg(people.ana.id, org, (r) => probe(r).note(org, people.ana.id))).rejects.toThrow()
  })
})
```

- [ ] **Step 9: Run the database tests**

```bash
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db
```

Expected: PASS with coverage at 90% or more. If the credentials file is missing, stop and ask for
it: H-2's plugin repositories cannot close without this run.

- [ ] **Step 10: Prove the closed lists are gone**

```bash
git grep -n "PLAN_TIERS" -- 'packages/*/src' 'packages/infra/*/src' 'branding/src' plugins
```

Expected: no output.

- [ ] **Step 11: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/domain... --filter=@jairus/db-postgres... --filter=@jairus/testing... --filter=@jairus/branding...
```

Expected: all pass, coverage at 90% or more in each package.

- [ ] **Step 12: READMEs**
  - `packages/domain/README.md`:
    - *Public API*: `/billing` drops `PLAN_TIERS` and gains `isPlanId`; `/persistence` gains
      `SqlExecutor`, `SqlValue`, `PluginRepos`, `PluginRepoFactories`. *Boundaries*, the branding
      runtime values: `isPlanId` replaces `PLAN_TIERS`.
    - The `billing` section: "Plan ids come from the product's catalog (`PlanTier` is a string,
      `isPlanId` checks the form); the core never lists plans."
    - The `persistence` section: "`Repos.plugins` and `ReadRepos.plugins` hold each enabled plugin's
      repositories (`PluginRepos`, typed by the plugin through declaration merging). A provider builds
      them per transaction from `PluginRepoFactories`, over `SqlExecutor`: parameterised SQL in the
      caller's transaction and scope."
  - `packages/infra/db-postgres/README.md`:
    - *Public API*, `DbOptions`: add `pluginRepos` ("the plugins' repositories, `composePlugins(…).repos`;
      built in every transaction of `createDb`, `createAdminDb` and `createSystemDb`").
    - *Where things go*: add `repos/plugins.ts   sqlOf and the plugins' SqlExecutor (+ plugins.test.ts)`.
    - *How to extend*: "A plugin's tables are read and written through its own repositories, built
      from `SqlExecutor` (parameterised SQL, `$1`, `$2`), so they run in the use case's transaction
      and RLS scope; this package never imports a plugin."
    - *Testing*: the counts; "plugin repositories: the caller's scope and RLS, commit and rollback
      with the use case, read-only on the read port".
  - `packages/testing/README.md`: *Public API*, `fakeDb(state?, clock?, newId?, options?)` with
    `options.plugins` (each plugin's fake repositories; their state is not rolled back with the core's).
  - `packages/branding/README.md`: *What validation guarantees*, the plan row: "plan ids are
    lowercase slugs (`isPlanId`) and unique"; *Boundaries*: `isPlanId` replaces `PLAN_TIERS`;
    *Maintenance*: delete the `A new PlanTier` row (a new plan is a catalog entry).
  - `branding/README.md` (the product's values), *Maintenance*: the row
    `A plan id the domain does not have | PLAN_TIERS in @jairus/domain (a starter change)` is deleted:
    any slug is a plan id.
  - `plugins/README.md`:
    - *Deferred*: delete the row "Database access to plugin tables" (`plugins-4162`).
    - *Rules*: add "- [review] Plugin tables are class `business` (org-scoped, RLS forced). Global
      plugin data would need a new RLS class whose policies only the core can define: raise it as a
      missing extension point." and "- [test] A plugin reads and writes its tables only through its
      repositories (`repos.plugins.<id>`, built from `SqlExecutor`), inside the use case's
      transaction."
    - *Where things go*: under `adapters/`, add `repos.ts  its repositories over SqlExecutor ($1, $2, …)`.

- [ ] **Step 13: Changeset**: `.changeset/plugin-repositories-and-plan-ids.md`:

```md
---
"@jairus/domain": minor
"@jairus/db-postgres": minor
"@jairus/testing": minor
"@jairus/branding": minor
---

Plugins reach their own tables, and plans come from the product's catalog (H-2).

- `@jairus/domain`: **breaking**. `Repos` and `ReadRepos` gain `plugins: PluginRepos`, an open registry each plugin types for itself; new `SqlExecutor`, `SqlValue` and `PluginRepoFactories`. `PlanTier` is a plan id string from the product's catalog (`isPlanId`); `PLAN_TIERS` is removed.
- `@jairus/db-postgres`: `DbOptions.pluginRepos` builds each plugin's repositories in every transaction, over parameterised SQL in the caller's scope.
- `@jairus/testing`: `fakeDb(…, { plugins })` hands each plugin's fake repositories to every transaction.
- `@jairus/branding`: a plan id is any lowercase slug.
```

- [ ] **Step 14: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the domain, db-postgres, testing and branding reports changed, and they are staged).

### Task 25: Plugin environment variables, validated with the core's (G3)

**Files:**
- Modify: `packages/config/src/{env,env.test}.ts`, `packages/config/README.md`
- Create: `.changeset/contributed-env.md`
- Regenerated: `packages/config/api/env.d.ts`

**Interfaces:**
- Produces (`@jairus/config/env`): `interface EnvSchema` (a Standard Schema: `"~standard": { version: 1; vendor; validate }`);
  `type ContributedEnv = Readonly<Record<string, EnvSchema>>`;
  `parseContributedEnv(contributed: ContributedEnv, env?: Source): Record<string, unknown>` (throws
  `EnvError` for the group `"plugins"`, listing every problem).
- Changes: `assertEnv(groups, env?, contributed?: ContributedEnv)` also validates the contributed
  variables and reports them with the groups' problems.

- [ ] **Step 1: Write the failing tests** (`packages/config/src/env.test.ts`)
  - The `"./env"` import becomes `import { assertEnv, EnvError, parseContributedEnv, parseEnv, priceIds, type EnvSchema } from "./env"`,
    and add `import { z } from "zod"`.
  - At the end of the file, add:

```ts
describe("contributed variables (plugins)", () => {
  const contributed = { INVOICING_PDF_URL: z.url(), INVOICING_RETRIES: z.coerce.number().int().min(0).default(3) }
  const asynchronous: EnvSchema = { "~standard": { version: 1, vendor: "test", validate: async (value) => ({ value }) } }

  it("validates a plugin's variables like the core's: a blank value counts as unset", () => {
    expect(parseContributedEnv(contributed, { INVOICING_PDF_URL: "https://pdf.test", INVOICING_RETRIES: " " })).toEqual({
      INVOICING_PDF_URL: "https://pdf.test",
      INVOICING_RETRIES: 3,
    })
  })

  it("reports every bad variable at once, by name", () => {
    expect(() => parseContributedEnv(contributed, { INVOICING_PDF_URL: "not a url", INVOICING_RETRIES: "-1" })).toThrow(
      /"plugins"[\s\S]*INVOICING_PDF_URL[\s\S]*INVOICING_RETRIES/,
    )
  })

  it("refuses a core variable and an asynchronous schema", () => {
    expect(() => parseContributedEnv({ DATABASE_URL: z.string() }, { DATABASE_URL: "postgres://x" })).toThrow(/DATABASE_URL: is a core variable/)
    expect(() => parseContributedEnv({ OTEL_SERVICE_NAME: z.string() }, {})).toThrow(/OTEL_SERVICE_NAME: is a core variable/)
    expect(() => parseContributedEnv({ INVOICING_KEY: asynchronous }, { INVOICING_KEY: "k" })).toThrow(/must validate synchronously/)
  })

  it("assertEnv checks them with the groups, and skips both for CI builds", () => {
    expect(() => assertEnv(["db"], { DATABASE_URL: pg }, contributed)).toThrow(/"plugins"[\s\S]*INVOICING_PDF_URL/)
    expect(() => assertEnv(["db"], { DATABASE_URL: pg, INVOICING_PDF_URL: "https://pdf.test" }, contributed)).not.toThrow()
    expect(() => assertEnv(["db"], { SKIP_ENV_VALIDATION: "1" }, contributed)).not.toThrow()
    expect(parseContributedEnv(contributed, { SKIP_ENV_VALIDATION: "1", INVOICING_PDF_URL: "x" })).toEqual({ INVOICING_PDF_URL: "x", INVOICING_RETRIES: undefined })
  })
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @jairus/config exec vitest run src/env.test.ts`
Expected: FAIL: `parseContributedEnv is not a function`.

- [ ] **Step 3: Implement** (`packages/config/src/env.ts`)
  - In the header comment, after the line about `SKIP_ENV_VALIDATION`, add:

```ts
//
// Plugins declare their own variables ("<PLUGIN_ID>_<NAME>", one Standard Schema each, e.g. a zod
// schema); the composition root passes them to assertEnv and parseContributedEnv.
```

  - After the `const schemas = { … } as const` block and its two types, add:

```ts
/** A Standard Schema (zod 4, valibot and arktype implement it), validating one variable. */
export interface EnvSchema {
  readonly "~standard": {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown,
    ) => { readonly value: unknown; readonly issues?: undefined } | { readonly issues: readonly { readonly message: string }[] } | Promise<unknown>
  }
}

/** The plugins' variables, name → schema (composePlugins' `env`). */
export type ContributedEnv = Readonly<Record<string, EnvSchema>>

/** Every variable a core group reads: a plugin may not declare one. */
const CORE_NAMES = new Set<string>(Object.values(schemas).flatMap((schema) => Object.keys(schema.shape)))
```

  - After `parseEnv`, add:

```ts
/** The plugins' validated values, name → value. A blank value counts as unset, as in the groups.
 *  Throws EnvError ("plugins") listing every problem; returns the raw values when validation is
 *  skipped (CI builds). */
export function parseContributedEnv(contributed: ContributedEnv, env: Source = process.env): Record<string, unknown> {
  if (skipped(env)) return Object.fromEntries(Object.keys(contributed).map((name) => [name, env[name]]))
  const issues: { path: string[]; message: string }[] = []
  const values: Record<string, unknown> = {}
  for (const [name, schema] of Object.entries(contributed)) {
    if (CORE_NAMES.has(name)) {
      issues.push({ path: [name], message: "is a core variable; a plugin names its own (<PLUGIN_ID>_<NAME>)" })
      continue
    }
    const raw = env[name]
    const result = schema["~standard"].validate(typeof raw === "string" && raw.trim() === "" ? undefined : raw)
    if (result instanceof Promise) {
      issues.push({ path: [name], message: "has an asynchronous schema; environment schemas must validate synchronously" })
      continue
    }
    const checked = result as { value: unknown; issues?: undefined } | { issues: readonly { message: string }[] }
    if (checked.issues) for (const issue of checked.issues) issues.push({ path: [name], message: issue.message })
    else values[name] = checked.value
  }
  if (issues.length) throw new EnvError("plugins", issues)
  return values
}
```

  - `assertEnv` becomes:

```ts
/** Boot-time check: validates every listed group, and the plugins' variables, reporting ALL problems
 *  at once. */
export function assertEnv(groups: readonly EnvGroup[], env: Source = process.env, contributed: ContributedEnv = {}): void {
  if (skipped(env)) return
  const errors: string[] = []
  for (const g of groups) {
    try {
      parseEnv(g, env)
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e))
    }
  }
  try {
    parseContributedEnv(contributed, env)
  } catch (e) {
    errors.push(e instanceof Error ? e.message : String(e))
  }
  if (errors.length) throw new Error(errors.join("\n"))
}
```

- [ ] **Step 4: Run them and see them pass**

Run: `pnpm --filter @jairus/config exec vitest run src/env.test.ts`
Expected: PASS. (If `schema.shape` is missing on the refined `observability` group, the type-check in
Step 5 says so; read its keys from `observability`'s inner object instead, and keep the
`OTEL_SERVICE_NAME` assertion.)

- [ ] **Step 5: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/config...
```

Expected: all pass, coverage at 90% or more.

- [ ] **Step 6: README** (`packages/config/README.md`)
  - *Public API*, the `@jairus/config/env` row: add "`assertEnv(groups, env?, contributed?)`
    (also the plugins' variables), `parseContributedEnv(contributed, env?)` (the plugins' validated
    values; `EnvError` for `"plugins"`), types `EnvSchema` (a Standard Schema) and `ContributedEnv`".
  - *Environment variables*: add a paragraph "**Plugin variables.** A plugin declares its own,
    named `<PLUGIN_ID>_<NAME>`, each with a Standard Schema (a zod schema works). The composition
    root passes `composePlugins(…).env` to `assertEnv` in `instrumentation.ts`, and
    `parseContributedEnv(composition.env)` to `bindPlugins`, which hands each plugin only its own
    values. A blank value counts as unset; a core variable's name and an asynchronous schema are
    refused."
  - *How to extend*: "A plugin's variable needs no change here (see `@jairus/plugin-kit`)."
  - Header and *Testing*: the counts.

- [ ] **Step 7: Changeset**: `.changeset/contributed-env.md`:

```md
---
"@jairus/config": minor
---

Plugins declare environment variables, validated at boot with the core's (decision 0003, G3). `assertEnv(groups, env, contributed)` also checks them, and `parseContributedEnv(contributed, env)` returns their values. Each is a Standard Schema (a zod schema works), named `<PLUGIN_ID>_<NAME>`; a core variable's name and an asynchronous schema are refused.
```

- [ ] **Step 8: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the config `env` report changed, and it is staged).

### Task 26: `@jairus/plugin-kit`: every contribution point, collisions refused, handlers bound (G4, G5, G3, events, permissions, audit actions, H-2)

**Files:**
- Modify: `packages/plugin-kit/package.json`, `pnpm-lock.yaml`
- Modify: `packages/plugin-kit/src/{plugin,plugin.test,index}.ts`, `packages/plugin-kit/README.md`
- Modify: `release-tools/architecture.mjs`, `release-tools/test/architecture.test.ts`, `eslint.config.mjs`
- Modify: `packages/config/README.md`, `README.md`, `plugins/README.md`, `dev-tools/tools/docs-map.mjs`
- Create: `.changeset/plugin-kit-contribution-points.md`
- Regenerated: `packages/plugin-kit/api/index.d.ts`, the repo map

**Interfaces** (`@jairus/plugin-kit`, **breaking**):
- `PluginManifest` gains `emails?: { [K in EmailTemplateId]?: EmailTemplate<K> }` (was a list of
  names), `jobs?: { [N in JobName]?: PluginJobHandler<N> }` (was a list of names),
  `on?: { [N in DomainEventName]?: PluginEventHandler<N> }`, `env?: Record<string, EnvSchema>`,
  `audit?: readonly string[]`, `orgActions?: OrgActionRoles`, `roles?: readonly RoleContribution[]`,
  `repos?: (sql: SqlExecutor) => unknown`.
- `composePlugins(manifests, enabled, reserved?: { roles?: readonly string[] })` → `Composition`, which
  gains `manifests`, `emails: EmailTemplateMap`, `jobs: readonly JobName[]`, `auditActions` (the
  core's, then the plugins'), `orgActions`, `roles: readonly RoleSeed[]`, `env`, `repos: PluginRepoFactories`.
- New `bindPlugins(composition, services: () => PluginServices, env?)` → `BoundPlugins { jobs: JobHandlerMap; events: EventsPort }`.
- New types `EnvSchema`, `RoleContribution`, `PluginServices`, `PluginContext`, `PluginJobHandler`,
  `PluginEventHandler`, `BoundPlugins`.
- The package depends on `@jairus/domain` (its registries type the contributions) and nothing else.

- [ ] **Step 1: Open the boundary, with a failing test first**
  - `release-tools/test/architecture.test.ts`: the test
    `"treats @jairus/plugin-kit as the contract it is, not as a plugin"` becomes:

```ts
  it("treats @jairus/plugin-kit as the contract it is, not as a plugin: typed by the domain only", () => {
    expect(check([ws("@jairus/plugin-kit", ["@jairus/domain"])])).toEqual([])
    expect(check([ws("@jairus/plugin-kit", ["@jairus/application"])])).toEqual([
      "@jairus/plugin-kit: depends on @jairus/application, which its boundary does not allow",
    ])
  })
```

  - Run: `pnpm --filter release-tools exec vitest run test/architecture.test.ts`.
    Expected: FAIL (the domain is refused).
  - `release-tools/architecture.mjs`: `"@jairus/plugin-kit": [],` becomes:

```js
  // The plugin contract: typed by the domain's open registries (decision 0003).
  "@jairus/plugin-kit": ["@jairus/domain"],
```

  - `eslint.config.mjs`: the plugin-kit block becomes:

```js
  // plugin-kit — the plugin contract, typed by the domain's open registries; nothing else internal.
  layer(["packages/plugin-kit/src/**/*.ts"], [
    vendorBan,
    pluginBan,
    onlyJairus(["@jairus/domain"], "@jairus/plugin-kit is the plugin contract: it imports @jairus/domain (the registries it types) and no other core package."),
  ]),
```

  - `packages/plugin-kit/package.json`: after `"exports"`, add
    `"dependencies": { "@jairus/domain": "workspace:*" },`. Then run `pnpm install`.
  - Run: `pnpm --filter release-tools exec vitest run test/architecture.test.ts` and
    `pnpm check:architecture`. Expected: PASS.

- [ ] **Step 2: Write the failing tests.** Replace `packages/plugin-kit/src/plugin.test.ts` with:

```ts
import { noEvents, noopTracer, type DbPort, type ReadDbPort, type SqlExecutor } from "@jairus/domain"
import { describe, expect, it, vi } from "vitest"
import { bindPlugins, composePlugins, definePlugin, PluginError, type EnvSchema, type PluginManifest, type PluginServices } from "."

// The fixtures' own registry entries, declared as a plugin package declares them.
declare module "@jairus/domain" {
  interface EmailTemplates {
    "invoicing.reminder": { invoiceId: string }
  }
  interface JobPayloads {
    "invoicing.send-reminders": { orgId: string }
  }
  interface DomainEvents {
    "invoicing.invoice_sent": { orgId: string; invoiceId: string }
  }
}

const schema = (): EnvSchema => ({ "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }) } })

const invoicing = (): PluginManifest => ({
  id: "invoicing",
  label: "Invoicing",
  permissions: [{ key: "invoicing:read" }, { key: "invoicing:write", label: "Create and send invoices" }],
  nav: {
    portal: [{ label: "Invoices", href: "/invoices", icon: "receipt", permission: "invoicing:read" }],
    admin: [{ label: "Invoices", href: "/admin-invoices", icon: "receipt", group: "Customers" }],
  },
  tables: [{ name: "invoicing_invoice", class: "business", appUser: ["SELECT", "INSERT", "UPDATE"] }],
  migrations: "/plugins/invoicing/migrations",
  emails: {
    "invoicing.reminder": ({ invoiceId }) => ({ subject: `Invoice ${invoiceId}`, preview: "Due soon", blocks: [{ kind: "paragraph", text: "Your invoice is due." }] }),
  },
  jobs: { "invoicing.send-reminders": async () => {} },
  on: { "org.deleted": async () => {} },
  env: { INVOICING_PDF_URL: schema() },
  audit: ["invoicing.invoice_sent"],
  orgActions: { "invoicing:send": ["owner", "admin"] },
  roles: [{ name: "invoicing_clerk", label: "Invoicing clerk", permissions: ["invoicing:read", "invoicing:write"] }],
  repos: (sql: SqlExecutor) => ({ count: async () => (await sql.query("select 1")).length }),
})
const timeTracking = (): PluginManifest => ({
  id: "time-tracking",
  label: "Time tracking",
  permissions: [{ key: "time-tracking:read" }],
  nav: { portal: [{ label: "Timesheets", href: "/timesheets", icon: "clock" }] },
})
const problemsOf = (fn: () => unknown) => {
  try {
    fn()
  } catch (e) {
    expect(e).toBeInstanceOf(PluginError)
    return (e as Error).message
  }
  throw new Error("expected a PluginError")
}

describe("definePlugin", () => {
  it("returns a valid manifest unchanged", () => {
    const m = invoicing()
    expect(definePlugin(m)).toBe(m)
  })

  it("types each handler from the registries the plugin augments", () => {
    const m = definePlugin({
      ...invoicing(),
      // @ts-expect-error: the "invoicing.send-reminders" payload has no invoiceId
      jobs: { "invoicing.send-reminders": async (payload) => void payload.invoiceId },
    })
    expect(Object.keys(m.jobs ?? {})).toEqual(["invoicing.send-reminders"])
  })

  it.each<[string, (m: PluginManifest) => void, RegExp]>([
    ["a non-kebab id", (m) => (m.id = "Invoicing"), /a plugin id is kebab-case/],
    ["an id the core uses as a namespace", (m) => (m.id = "billing"), /"billing": the core uses this namespace/],
    ["an empty label", (m) => (m.label = " "), /label is empty/],
    ["a permission outside its namespace", (m) => (m.permissions = [{ key: "admin:access" }]), /permission "admin:access" must be "invoicing:<action>"/],
    ["a permission declared twice", (m) => (m.permissions = [{ key: "invoicing:read" }, { key: "invoicing:read" }]), /permission "invoicing:read" is declared twice/],
    ["a relative nav href", (m) => (m.nav = { portal: [{ label: "X", href: "invoices", icon: "receipt" }] }), /needs an absolute href/],
    ["a nav icon that is not a lucide name", (m) => (m.nav = { portal: [{ label: "X", href: "/x", icon: "<svg>" }] }), /not a lucide icon name/],
    ["a nav item requiring an undeclared permission", (m) => (m.nav = { admin: [{ label: "X", href: "/x", icon: "x", permission: "invoicing:delete" }] }), /requires "invoicing:delete"/],
    ["a table outside its namespace", (m) => (m.tables = [{ name: "invoice", class: "business", appUser: [] }]), /must be named "invoicing_<name>"/],
    ["a table that is not org-scoped", (m) => (m.tables = [{ name: "invoicing_rate", class: "catalog" as never, appUser: [] }]), /must be class "business"/],
    ["an unknown privilege", (m) => (m.tables = [{ name: "invoicing_x", class: "business", appUser: ["TRUNCATE" as never] }]), /unknown privileges TRUNCATE/],
    ["tables without migrations", (m) => delete m.migrations, /tables need a migrations folder/],
    ["an email outside its namespace", (m) => (m.emails = { reminder: () => ({ subject: "s", preview: "p", blocks: [] }) } as never), /email "reminder" must be "invoicing.<name>"/],
    ["a job outside its namespace", (m) => (m.jobs = { "billing.retry": async () => {} } as never), /job "billing.retry" must be "invoicing.<name>"/],
    ["a job that is not a function", (m) => (m.jobs = { "invoicing.send-reminders": "run" } as never), /job "invoicing.send-reminders" needs a function/],
    ["a misspelt core event", (m) => (m.on = { "org.removed": async () => {} } as never), /event "org.removed" is not a core event/],
    ["an event handler that is not a function", (m) => (m.on = { "org.deleted": "purge" } as never), /event "org.deleted" needs a function/],
    ["a variable outside its namespace", (m) => (m.env = { PDF_URL: schema() }), /variable "PDF_URL" must be "INVOICING_<NAME>"/],
    ["a variable without a Standard Schema", (m) => (m.env = { INVOICING_PDF_URL: {} as EnvSchema }), /needs a Standard Schema/],
    ["an audit action outside its namespace", (m) => (m.audit = ["invoice.sent"]), /audit action "invoice.sent" must be "invoicing.<entity>_<verb>"/],
    ["an audit action declared twice", (m) => (m.audit = ["invoicing.invoice_sent", "invoicing.invoice_sent"]), /audit action "invoicing.invoice_sent" is declared twice/],
    ["an organization action outside its namespace", (m) => (m.orgActions = { "data:send": ["owner"] }), /organization action "data:send" must be "invoicing:<action>"/],
    ["an organization action for an unknown role", (m) => (m.orgActions = { "invoicing:send": ["accountant" as never] }), /needs roles from owner, admin, member/],
    ["a role outside its namespace", (m) => (m.roles = [{ name: "clerk", label: "Clerk", permissions: [] }]), /role "clerk" must be "invoicing_<name>"/],
    ["a role with an empty label", (m) => (m.roles = [{ name: "invoicing_clerk", label: " ", permissions: [] }]), /role "invoicing_clerk" has an empty label/],
    ["a role granting another plugin's permission", (m) => (m.roles = [{ name: "invoicing_clerk", label: "Clerk", permissions: ["crm:read"] }]), /grants permissions it may not: crm:read/],
    ["a role declared twice", (m) => (m.roles = [...(m.roles ?? []), ...(m.roles ?? [])]), /role "invoicing_clerk" is declared twice/],
    ["repos that are not a factory", (m) => (m.repos = {} as never), /repos needs a factory function/],
  ])("rejects %s", (_name, mutate, message) => {
    const m = invoicing()
    mutate(m)
    expect(problemsOf(() => definePlugin(m))).toMatch(message)
  })
})

describe("composePlugins", () => {
  it("merges the enabled plugins in the product's order, ignoring the rest", () => {
    const c = composePlugins([invoicing(), timeTracking()], ["time-tracking", "invoicing"])
    expect(c.plugins).toEqual(["time-tracking", "invoicing"])
    expect(c.manifests.map((m) => m.id)).toEqual(["time-tracking", "invoicing"])
    expect(c.permissions.map((p) => p.key)).toEqual(["time-tracking:read", "invoicing:read", "invoicing:write"])
    expect(c.nav.portal.map((n) => `${n.plugin}:${n.href}`)).toEqual(["time-tracking:/timesheets", "invoicing:/invoices"])
    expect(c.nav.admin).toEqual([expect.objectContaining({ plugin: "invoicing", group: "Customers" })])
    expect(c.tables.map((t) => t.name)).toEqual(["invoicing_invoice"])
    expect(c.migrationStreams).toEqual([{ name: "invoicing", folder: "/plugins/invoicing/migrations" }])
    expect(Object.keys(c.emails)).toEqual(["invoicing.reminder"])
    expect(c.jobs).toEqual(["invoicing.send-reminders"])
    expect(c.auditActions).toContain("org.created")
    expect(c.auditActions.at(-1)).toBe("invoicing.invoice_sent")
    expect(c.orgActions).toEqual({ "invoicing:send": ["owner", "admin"] })
    expect(c.roles).toEqual([
      {
        name: "invoicing_clerk",
        label: "Invoicing clerk",
        description: null,
        permissions: ["admin:access", "invoicing:read", "invoicing:write"],
        fullAccess: false,
        isSystem: false,
      },
    ])
    expect(Object.keys(c.env)).toEqual(["INVOICING_PDF_URL"])
    expect(Object.keys(c.repos)).toEqual(["invoicing"])

    expect(composePlugins([invoicing()], [])).toMatchObject({
      plugins: [],
      permissions: [],
      tables: [],
      migrationStreams: [],
      emails: {},
      jobs: [],
      orgActions: {},
      roles: [],
      env: {},
      repos: {},
    })
  })

  it("names a multi-word plugin's stream with underscores", () => {
    const m = { ...timeTracking(), tables: [{ name: "time_tracking_entry", class: "business" as const, appUser: ["SELECT" as const] }], migrations: "/m" }
    expect(composePlugins([m], ["time-tracking"]).migrationStreams).toEqual([{ name: "time_tracking", folder: "/m" }])
  })

  // Ids are unique and names carry the id, but prefixes can overlap: "time" and "time-tracking".
  const overlap = (extra: Partial<PluginManifest>) => () =>
    composePlugins([{ id: "time", label: "Time", ...extra }, { ...timeTracking(), ...extra }], ["time", "time-tracking"])

  it.each<[string, () => unknown, RegExp]>([
    ["an enabled plugin without a manifest", () => composePlugins([invoicing()], ["invoicing", "crm"]), /plugin "crm" is enabled but no manifest/],
    ["the same plugin given twice", () => composePlugins([invoicing(), invoicing()], ["invoicing"]), /plugin "invoicing" is given twice/],
    ["a nav href used by two plugins", () => composePlugins([invoicing(), { ...timeTracking(), nav: { admin: [{ label: "T", href: "/invoices", icon: "clock" }] } }], ["invoicing", "time-tracking"]), /nav href "\/invoices" is used twice/],
    ["an invalid manifest that skipped definePlugin", () => composePlugins([{ ...invoicing(), jobs: { oops: async () => {} } as never }], ["invoicing"]), /job "oops"/],
    ["another plugin's email", () => composePlugins([invoicing(), { ...timeTracking(), emails: invoicing().emails }], ["invoicing", "time-tracking"]), /email "invoicing.reminder" must be "time-tracking.<name>"/],
    ["a variable both prefixes cover", overlap({ env: { TIME_TRACKING_URL: schema() } }), /variable "TIME_TRACKING_URL" is declared by both "time" and "time-tracking"/],
    ["a table both prefixes cover", overlap({ tables: [{ name: "time_tracking_entry", class: "business", appUser: ["SELECT"] }], migrations: "/m" }), /table "time_tracking_entry" is declared by both "time" and "time-tracking"/],
    ["a role both prefixes cover", overlap({ roles: [{ name: "time_tracking_lead", label: "Lead", permissions: [] }] }), /role "time_tracking_lead" is declared by both "time" and "time-tracking"/],
    ["a plugin role named like one of the product's", () => composePlugins([invoicing()], ["invoicing"], { roles: ["invoicing_clerk"] }), /role "invoicing_clerk" is declared by both "the product" and "invoicing"/],
  ])("rejects %s", (_name, run, message) => {
    expect(problemsOf(run)).toMatch(message)
  })
})

function servicesFor() {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
  const reporter = { capture: vi.fn() }
  const services: PluginServices = {
    db: {} as DbPort,
    read: {} as ReadDbPort,
    email: { send: vi.fn(async () => {}) },
    jobs: { enqueue: vi.fn(async () => {}) },
    events: noEvents,
    clock: { now: () => new Date("2030-01-01T00:00:00Z") },
    logger,
    reporter,
    tracer: noopTracer,
  }
  return { services, logger, reporter }
}

describe("bindPlugins", () => {
  it("runs each plugin's jobs with its own variables and the services read when the job runs", async () => {
    const seen: unknown[] = []
    const m: PluginManifest = {
      ...invoicing(),
      jobs: { "invoicing.send-reminders": async (payload, context) => void seen.push([payload, context.env, context.idempotencyKey, context.clock.now().toISOString()]) },
    }
    let current: PluginServices | undefined
    const bound = bindPlugins(composePlugins([m, timeTracking()], ["invoicing", "time-tracking"]), () => current!, { INVOICING_PDF_URL: "https://pdf.test", OTHER_URL: "x" })
    current = servicesFor().services
    await bound.jobs["invoicing.send-reminders"]!({ orgId: "o1" }, { idempotencyKey: "k1" })
    expect(seen).toEqual([[{ orgId: "o1" }, { INVOICING_PDF_URL: "https://pdf.test" }, "k1", "2030-01-01T00:00:00.000Z"]])
    expect(Object.keys(bound.jobs)).toEqual(["invoicing.send-reminders"])
  })

  it("publishes to every subscriber in plugin order; a failing one is reported, never thrown, and the rest still run", async () => {
    const calls: string[] = []
    const listening: PluginManifest = { ...invoicing(), on: { "org.deleted": async (payload) => void calls.push(`invoicing:${payload.orgId}:${payload.soft}`) } }
    const failing: PluginManifest = {
      ...timeTracking(),
      on: {
        "org.deleted": async () => {
          calls.push("time-tracking")
          throw new TypeError("bug")
        },
      },
    }
    const crm: PluginManifest = {
      id: "crm",
      label: "CRM",
      on: {
        "invoicing.invoice_sent": async (payload) => void calls.push(`crm:${payload.invoiceId}`),
        "org.purged": async () => Promise.reject("not an error"),
      },
    }
    const { services, logger, reporter } = servicesFor()
    const bound = bindPlugins(composePlugins([listening, failing, crm], ["time-tracking", "invoicing", "crm"]), () => services)
    await expect(bound.events.publish("org.deleted", { orgId: "o1", actorUserId: "u1", soft: true })).resolves.toBeUndefined()
    await bound.events.publish("invoicing.invoice_sent", { orgId: "o1", invoiceId: "inv-1" })
    await bound.events.publish("org.purged", { orgId: "o1" })
    await bound.events.publish("user.deleted", { actorUserId: "u1" })
    expect(calls).toEqual(["time-tracking", "invoicing:o1:true", "crm:inv-1"])
    expect(logger.error.mock.calls).toEqual([
      ["event handler failed", { event: "org.deleted", plugin: "time-tracking", error: "TypeError" }],
      ["event handler failed", { event: "org.purged", plugin: "crm", error: "unknown" }],
    ])
    expect(reporter.capture).toHaveBeenCalledWith(expect.any(TypeError), { event: "org.deleted", plugin: "time-tracking" })
  })
})
```

- [ ] **Step 3: Run them and see them fail**

Run: `pnpm --filter @jairus/plugin-kit exec vitest run`
Expected: FAIL. `bindPlugins` is not exported; the manifest's new fields are not validated or merged.

- [ ] **Step 4: Implement.** Replace `packages/plugin-kit/src/plugin.ts` with:

```ts
// How a plugin extends the product without touching the core (decisions 0002 and 0003). A plugin
// declares what it contributes with definePlugin; each composition root merges the enabled plugins
// with composePlugins, hands every contribution to the part of the core that consumes it, as an
// option, and binds the handlers to the ports with bindPlugins. Every name is namespaced by the
// plugin id, and the composition refuses a name that two plugins, or a plugin and the core, share.
import {
  BILLING_EVENTS,
  CORE_EMAIL_TEMPLATES,
  CORE_EVENTS,
  CORE_JOBS,
  IDENTITY_EVENTS,
  ORG_ACTION_NAMES,
  ORG_ROLES,
  PERMISSIONS,
  RBAC_EVENTS,
  TENANCY_EVENTS,
  type Clock,
  type DbPort,
  type DomainEventName,
  type DomainEvents,
  type EmailPort,
  type EmailTemplate,
  type EmailTemplateId,
  type EmailTemplateMap,
  type ErrorReporterPort,
  type EventsPort,
  type JobHandlerMap,
  type JobName,
  type JobPayloads,
  type JobsPort,
  type LoggerPort,
  type OrgActionRoles,
  type PluginRepoFactories,
  type ReadDbPort,
  type RoleSeed,
  type SqlExecutor,
  type TracerPort,
} from "@jairus/domain"

/** A statement app_user may run on a plugin table (app_admin gets all four). */
export type TablePrivilege = "SELECT" | "INSERT" | "UPDATE" | "DELETE"

export interface PermissionContribution {
  /** "<plugin id>:<action>", e.g. "invoicing:read". */
  key: string
  /** Shown in the admin app; derived from the key when omitted. */
  label?: string
}

export interface NavContribution {
  label: string
  /** An absolute path, e.g. "/invoices". */
  href: string
  /** A lucide icon name ("receipt"); the app shell renders it. */
  icon: string
  /** Shown only to people holding this permission (one of the plugin's own). */
  permission?: string
  /** The nav group it joins; omit for the first, untitled group. */
  group?: string
}

export interface TableContribution {
  /** "<plugin id, with _>_<name>", e.g. "invoicing_invoice", in the app schema. */
  name: string
  /** Plugin tables are org-scoped business tables: org_id NOT NULL, RLS enabled and forced. */
  class: "business"
  /** The statements app_user may run (row-level security still decides which rows). */
  appUser: readonly TablePrivilege[]
}

/** A default staff role a plugin ships, seeded after the product's own (a role edited in the admin
 *  app is a row, and rows win). It always grants admin:access and never full access. */
export interface RoleContribution {
  /** "<plugin id, with _>_<name>", e.g. "invoicing_clerk". */
  name: string
  label: string
  description?: string
  /** The plugin's own permissions, or the core's. */
  permissions: readonly string[]
}

/** A Standard Schema (zod 4, valibot and arktype implement it), validating one variable. */
export interface EnvSchema {
  readonly "~standard": {
    readonly version: 1
    readonly vendor: string
    readonly validate: (
      value: unknown,
    ) => { readonly value: unknown; readonly issues?: undefined } | { readonly issues: readonly { readonly message: string }[] } | Promise<unknown>
  }
}

/** The ports a plugin's handlers run over, supplied by the composition root. */
export interface PluginServices {
  db: DbPort
  read: ReadDbPort
  email: EmailPort
  jobs: JobsPort
  events: EventsPort
  clock: Clock
  logger: LoggerPort
  reporter: ErrorReporterPort
  tracer: TracerPort
}

/** What a handler receives: the services, and its plugin's own variables, validated at boot. */
export interface PluginContext extends PluginServices {
  env: Readonly<Record<string, unknown>>
}

/** A job a plugin contributes, its payload as declared in JobPayloads. */
export type PluginJobHandler<N extends JobName> = (payload: JobPayloads[N], context: PluginContext & { idempotencyKey: string | undefined }) => Promise<void>

/** A subscriber to a domain event, its payload as declared in DomainEvents. */
export type PluginEventHandler<N extends DomainEventName> = (payload: DomainEvents[N], context: PluginContext) => Promise<void>

export interface PluginManifest {
  /** Kebab-case, unique, never a namespace of the core; the namespace for everything below. */
  id: string
  label: string
  permissions?: readonly PermissionContribution[]
  nav?: { portal?: readonly NavContribution[]; admin?: readonly NavContribution[] }
  tables?: readonly TableContribution[]
  /** The plugin's drizzle-kit output folder (absolute; resolve it from import.meta.url). */
  migrations?: string
  /** Email templates, "<plugin id>.<name>", each declared in EmailTemplates first. */
  emails?: { readonly [K in EmailTemplateId]?: EmailTemplate<K> }
  /** Job handlers, "<plugin id>.<name>", each declared in JobPayloads first. */
  jobs?: { readonly [N in JobName]?: PluginJobHandler<N> }
  /** Subscribers to domain events (the core's, or a plugin's declared in DomainEvents). They run in
   *  plugin order after the change commits; a failure is reported, never thrown. */
  on?: { readonly [N in DomainEventName]?: PluginEventHandler<N> }
  /** Environment variables, "<PLUGIN_ID>_<NAME>", each with its schema. */
  env?: Readonly<Record<string, EnvSchema>>
  /** The audit actions it records, "<plugin id>.<entity>_<past-tense verb>", for the admin filters. */
  audit?: readonly string[]
  /** Organization actions, "<plugin id>:<action>" → the roles allowed. */
  orgActions?: OrgActionRoles
  /** Default staff roles. */
  roles?: readonly RoleContribution[]
  /** Its repositories, over parameterised SQL in the caller's transaction: repos.plugins.<id>. */
  repos?: (sql: SqlExecutor) => unknown
}

/** Everything the enabled plugins contribute, merged and validated, for the composition roots. */
export interface Composition {
  plugins: readonly string[]
  /** The enabled manifests, in the product's order (bindPlugins reads their handlers). */
  manifests: readonly PluginManifest[]
  permissions: readonly PermissionContribution[]
  nav: { portal: readonly (NavContribution & { plugin: string })[]; admin: readonly (NavContribution & { plugin: string })[] }
  tables: readonly TableContribution[]
  /** In plugin order; pass to migrate({ streams }) after the product's own stream. */
  migrationStreams: readonly { name: string; folder: string }[]
  /** For the email provider (`templates`). */
  emails: EmailTemplateMap
  /** The contributed job names. */
  jobs: readonly JobName[]
  /** Every audit action, the core's then the plugins', for the admin audit filters. */
  auditActions: readonly string[]
  /** For the guards (`orgActions`) and canInOrg. */
  orgActions: OrgActionRoles
  /** Staff role seeds, for seedCatalog after the product's own. */
  roles: readonly RoleSeed[]
  /** For assertEnv and parseContributedEnv (@jairus/config/env). */
  env: Readonly<Record<string, EnvSchema>>
  /** For createDb, createAdminDb and createSystemDb (`pluginRepos`). */
  repos: PluginRepoFactories
}

/** What bindPlugins returns: `jobs` for the jobs provider (`contributed`), `events` for the use cases. */
export interface BoundPlugins {
  jobs: JobHandlerMap
  events: EventsPort
}

export class PluginError extends Error {
  constructor(problems: readonly string[]) {
    super(`Invalid plugin configuration:\n${problems.map((p) => `  - ${p}`).join("\n")}`)
    this.name = "PluginError"
  }
}

const PLUGIN_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const PRIVILEGES = new Set<TablePrivilege>(["SELECT", "INSERT", "UPDATE", "DELETE"])
const snake = (id: string) => id.replace(/-/g, "_")
const duplicates = (values: readonly string[]) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))]

const CORE_AUDIT_ACTIONS: readonly string[] = [IDENTITY_EVENTS, TENANCY_EVENTS, RBAC_EVENTS, BILLING_EVENTS].flatMap((events) => Object.values(events))
const CORE_PERMISSIONS = new Set<string>(Object.values(PERMISSIONS))
const CORE_EVENT_NAMES = new Set<string>(CORE_EVENTS)
/** The namespaces the core's own names use: no plugin id may shadow one. */
const RESERVED_IDS = new Set<string>([
  "app",
  "core",
  "jairus",
  "system",
  ...[...CORE_PERMISSIONS, ...CORE_AUDIT_ACTIONS, ...CORE_EMAIL_TEMPLATES, ...CORE_JOBS, ...CORE_EVENTS, ...ORG_ACTION_NAMES].map((name) => name.split(/[.:]/)[0]!),
])

function problemsOf(m: PluginManifest): string[] {
  const problems: string[] = []
  const at = (what: string, message: string) => problems.push(`${m.id}: ${what} ${message}`)
  const named = (kind: string, name: string, pattern: RegExp, shape: string) => {
    if (!pattern.test(name)) at(`${kind} "${name}"`, `must be "${shape}"`)
  }
  const twice = (kind: string, names: readonly string[]) => {
    for (const name of duplicates(names)) at(`${kind} "${name}"`, "is declared twice")
  }
  if (!PLUGIN_ID.test(m.id)) return [`"${m.id}": a plugin id is kebab-case (e.g. "invoicing")`]
  if (RESERVED_IDS.has(m.id)) return [`"${m.id}": the core uses this namespace; choose another plugin id`]
  if (!m.label.trim()) at("label", "is empty")

  const keys = (m.permissions ?? []).map((p) => p.key)
  for (const key of keys) named("permission", key, new RegExp(`^${m.id}:[a-z][a-z0-9_]*$`), `${m.id}:<action>`)
  twice("permission", keys)
  for (const [app, items] of Object.entries(m.nav ?? {})) {
    for (const item of items ?? []) {
      if (!/^\/[\w\-./]*$/.test(item.href)) at(`${app} nav "${item.label}"`, "needs an absolute href")
      if (!/^[a-z0-9-]+$/.test(item.icon)) at(`${app} nav "${item.label}"`, `has an icon "${item.icon}" that is not a lucide icon name`)
      if (item.permission && !keys.includes(item.permission)) at(`${app} nav "${item.label}"`, `requires "${item.permission}", which the plugin does not declare`)
    }
  }
  for (const table of m.tables ?? []) {
    if (!new RegExp(`^${snake(m.id)}_[a-z][a-z0-9_]*$`).test(table.name)) at(`table "${table.name}"`, `must be named "${snake(m.id)}_<name>"`)
    if (table.class !== "business") at(`table "${table.name}"`, 'must be class "business" (org-scoped, RLS forced)')
    const bad = table.appUser.filter((p) => !PRIVILEGES.has(p))
    if (bad.length > 0) at(`table "${table.name}"`, `grants unknown privileges ${bad.join(", ")}`)
  }
  if ((m.tables ?? []).length > 0 && !m.migrations) at("tables", "need a migrations folder that creates them")

  const dotted = new RegExp(`^${m.id}\\.[a-z][a-z0-9-]*$`)
  for (const [kind, contributions] of [["email", m.emails], ["job", m.jobs]] as const) {
    for (const [name, value] of Object.entries(contributions ?? {})) {
      named(kind, name, dotted, `${m.id}.<name>`)
      if (typeof value !== "function") at(`${kind} "${name}"`, "needs a function")
    }
  }
  for (const [event, handler] of Object.entries(m.on ?? {})) {
    // A core namespace must name a real core event; any other is a plugin's "<id>.<name>".
    const known = RESERVED_IDS.has(event.split(".")[0]!) ? CORE_EVENT_NAMES.has(event) : /^[a-z][a-z0-9-]*\.[a-z][a-z0-9_-]*$/.test(event)
    if (!known) at(`event "${event}"`, `is not a core event or a plugin's "<id>.<name>"`)
    if (typeof handler !== "function") at(`event "${event}"`, "needs a function")
  }
  const prefix = snake(m.id).toUpperCase()
  for (const [name, schema] of Object.entries(m.env ?? {})) {
    named("variable", name, new RegExp(`^${prefix}_[A-Z][A-Z0-9_]*$`), `${prefix}_<NAME>`)
    if (typeof schema?.["~standard"]?.validate !== "function") at(`variable "${name}"`, "needs a Standard Schema (a zod schema works)")
  }
  for (const action of m.audit ?? []) named("audit action", action, new RegExp(`^${m.id}\\.[a-z][a-z0-9_]*$`), `${m.id}.<entity>_<verb>`)
  twice("audit action", m.audit ?? [])
  for (const [action, roles] of Object.entries(m.orgActions ?? {})) {
    named("organization action", action, new RegExp(`^${m.id}:[a-z][a-z0-9_]*$`), `${m.id}:<action>`)
    if (roles.length === 0 || roles.some((r) => !(ORG_ROLES as readonly string[]).includes(r))) {
      at(`organization action "${action}"`, `needs roles from ${ORG_ROLES.join(", ")}`)
    }
  }
  for (const role of m.roles ?? []) {
    named("role", role.name, new RegExp(`^${snake(m.id)}_[a-z][a-z0-9_]*$`), `${snake(m.id)}_<name>`)
    if (!role.label.trim()) at(`role "${role.name}"`, "has an empty label")
    const foreign = role.permissions.filter((p) => !keys.includes(p) && !CORE_PERMISSIONS.has(p))
    if (foreign.length > 0) at(`role "${role.name}"`, `grants permissions it may not: ${foreign.join(", ")}`)
  }
  twice("role", (m.roles ?? []).map((r) => r.name))
  if (m.repos !== undefined && typeof m.repos !== "function") at("repos", "needs a factory function")
  return problems
}

/** A plugin declares its contributions with this. Throws PluginError listing every problem. */
export function definePlugin<const M extends PluginManifest>(manifest: M): M {
  const problems = problemsOf(manifest)
  if (problems.length > 0) throw new PluginError(problems)
  return manifest
}

/** Merges the enabled plugins (the product's `features.plugins`, in that order) for the composition
 *  roots. Every enabled id needs its manifest, and every name may be claimed once: across plugins,
 *  and against the product's own staff roles (`reserved.roles`). */
export function composePlugins(
  manifests: readonly PluginManifest[],
  enabled: readonly string[],
  reserved: { roles?: readonly string[] } = {},
): Composition {
  const problems: string[] = []
  const byId = new Map(manifests.map((m) => [m.id, m]))
  for (const id of duplicates(manifests.map((m) => m.id))) problems.push(`plugin "${id}" is given twice`)
  for (const id of enabled) if (!byId.has(id)) problems.push(`plugin "${id}" is enabled but no manifest was given`)
  const active = enabled.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
  for (const m of active) problems.push(...problemsOf(m))

  // Prefixes can overlap ("time" and "time-tracking" both own TIME_TRACKING_URL).
  const claimed = new Map<string, string>()
  const claim = (kind: string, name: string, by: string) => {
    const key = `${kind} "${name}"`
    const first = claimed.get(key)
    if (first === undefined) claimed.set(key, by)
    else if (first !== by) problems.push(`${key} is declared by both "${first}" and "${by}"`)
  }
  for (const role of reserved.roles ?? []) claim("role", role, "the product")
  for (const m of active) {
    for (const p of m.permissions ?? []) claim("permission", p.key, m.id)
    for (const t of m.tables ?? []) claim("table", t.name, m.id)
    for (const name of Object.keys(m.emails ?? {})) claim("email", name, m.id)
    for (const name of Object.keys(m.jobs ?? {})) claim("job", name, m.id)
    for (const name of Object.keys(m.env ?? {})) claim("variable", name, m.id)
    for (const action of m.audit ?? []) claim("audit action", action, m.id)
    for (const action of Object.keys(m.orgActions ?? {})) claim("organization action", action, m.id)
    for (const role of m.roles ?? []) claim("role", role.name, m.id)
  }

  const nav = (app: "portal" | "admin") => active.flatMap((m) => (m.nav?.[app] ?? []).map((item) => ({ ...item, plugin: m.id })))
  const composition: Composition = {
    plugins: active.map((m) => m.id),
    manifests: active,
    permissions: active.flatMap((m) => m.permissions ?? []),
    nav: { portal: nav("portal"), admin: nav("admin") },
    tables: active.flatMap((m) => m.tables ?? []),
    migrationStreams: active.flatMap((m) => (m.migrations ? [{ name: snake(m.id), folder: m.migrations }] : [])),
    emails: Object.assign({}, ...active.map((m) => m.emails ?? {})) as EmailTemplateMap,
    jobs: active.flatMap((m) => Object.keys(m.jobs ?? {}) as JobName[]),
    auditActions: [...CORE_AUDIT_ACTIONS, ...active.flatMap((m) => m.audit ?? [])],
    orgActions: Object.assign({}, ...active.map((m) => m.orgActions ?? {})) as OrgActionRoles,
    roles: active.flatMap((m) =>
      (m.roles ?? []).map(
        (r): RoleSeed => ({
          name: r.name,
          label: r.label,
          description: r.description ?? null,
          permissions: [PERMISSIONS.ADMIN_ACCESS, ...r.permissions.filter((p) => p !== PERMISSIONS.ADMIN_ACCESS)],
          fullAccess: false,
          isSystem: false,
        }),
      ),
    ),
    env: Object.assign({}, ...active.map((m) => m.env ?? {})) as Readonly<Record<string, EnvSchema>>,
    repos: Object.fromEntries(active.flatMap((m) => (m.repos ? [[m.id, m.repos]] : []))),
  }
  for (const href of duplicates([...composition.nav.portal, ...composition.nav.admin].map((n) => n.href))) problems.push(`nav href "${href}" is used twice`)
  if (problems.length > 0) throw new PluginError([...new Set(problems)])
  return composition
}

type AnyJob = (payload: unknown, context: PluginContext & { idempotencyKey: string | undefined }) => Promise<void>
type AnyEvent = (payload: unknown, context: PluginContext) => Promise<void>

/** Binds the plugins' job handlers and event subscribers to the services, which are read when a
 *  handler runs, so the jobs and events ports may themselves be built from this result. Each plugin
 *  sees only its own variables (`env`: parseContributedEnv's result). */
export function bindPlugins(composition: Composition, services: () => PluginServices, env: Readonly<Record<string, unknown>> = {}): BoundPlugins {
  const contextOf = (m: PluginManifest): PluginContext => ({
    ...services(),
    env: Object.fromEntries(Object.keys(m.env ?? {}).map((name) => [name, env[name]])),
  })

  const jobs: Record<string, (payload: unknown, meta: { idempotencyKey: string | undefined }) => Promise<void>> = {}
  for (const m of composition.manifests) {
    for (const [name, handler] of Object.entries(m.jobs ?? {})) {
      jobs[name] = (payload, meta) => (handler as AnyJob)(payload, { ...contextOf(m), idempotencyKey: meta.idempotencyKey })
    }
  }

  const subscribers = (event: string) =>
    composition.manifests.flatMap((m) => {
      const handler = (m.on as Readonly<Record<string, AnyEvent | undefined>> | undefined)?.[event]
      return handler ? [{ plugin: m, handler }] : []
    })
  const events: EventsPort = {
    async publish(name, payload) {
      for (const { plugin, handler } of subscribers(name)) {
        try {
          await handler(payload, contextOf(plugin))
        } catch (error) {
          // The use case has committed: a subscriber's failure is reported, never thrown back. The
          // payload is never logged.
          const { logger, reporter } = services()
          logger.error("event handler failed", { event: name, plugin: plugin.id, error: error instanceof Error ? error.name : "unknown" })
          reporter.capture(error, { event: name, plugin: plugin.id })
        }
      }
    },
  }
  return { jobs: jobs as JobHandlerMap, events }
}
```

  `packages/plugin-kit/src/index.ts` becomes:

```ts
export {
  bindPlugins,
  composePlugins,
  definePlugin,
  PluginError,
  type BoundPlugins,
  type Composition,
  type EnvSchema,
  type NavContribution,
  type PermissionContribution,
  type PluginContext,
  type PluginEventHandler,
  type PluginJobHandler,
  type PluginManifest,
  type PluginServices,
  type RoleContribution,
  type TableContribution,
  type TablePrivilege,
} from "./plugin"
```

- [ ] **Step 5: Run them and see them pass**

Run: `pnpm --filter @jairus/plugin-kit exec vitest run`
Expected: PASS.

- [ ] **Step 6: Prove the boundary with planted violations**
  - Add `import "@jairus/application"` as the first line of `packages/plugin-kit/src/plugin.ts`, and
    run `pnpm --filter @jairus/plugin-kit lint`. Expected: FAIL with the plugin-kit message. Remove the line.
  - Add `"@jairus/application": "workspace:*"` to plugin-kit's `dependencies`, and run
    `pnpm check:architecture`. Expected: FAIL (`depends on @jairus/application, which its boundary
    does not allow`). Remove it.

- [ ] **Step 7: Test, lint and type-check**

```bash
pnpm turbo run test lint type-check --filter=@jairus/plugin-kit... --filter=release-tools
```

Expected: all pass, plugin-kit coverage at 90% or more (statements and branches).

- [ ] **Step 8: READMEs**
  - `packages/plugin-kit/README.md`:
    - Header: "**Layer:** core — the plugin contract, typed by the domain's registries", and the
      test count and coverage from Step 7.
    - *Purpose*, first sentence: "How a product grows **without touching the core** (decisions 0002
      and 0003, extension model)." Add: "`bindPlugins` connects the plugins' jobs and event
      subscribers to the ports the composition root built."
    - *Boundaries*: **May import** `@jairus/domain` (its open registries type every contribution);
      **Must never import** any other `@jairus/*` package (including `@jairus/testing`), any
      `@product/*` or plugin package, any vendor SDK, anything under `dev-tools/`; **Enforced by**
      `ALLOWED_DEPENDENCIES["@jairus/plugin-kit"]` is `["@jairus/domain"]`, and the lint layer
      `onlyJairus(["@jairus/domain"])`.
    - *Public API*: rows for `definePlugin`, `composePlugins(manifests, enabled, reserved?)`
      ("`reserved.roles`: the product's own staff role names"), `bindPlugins(composition, services, env?)`
      ("→ `{ jobs, events }`: give `jobs` to the jobs provider as `contributed`, and `events` to the use
      cases"), `PluginError`, `PluginManifest` (every field), `Composition` (every field),
      `PluginServices`, `PluginContext`, `PluginJobHandler`, `PluginEventHandler`, `RoleContribution`,
      `EnvSchema`, and the existing contribution shapes.
    - *Contributions*: the table becomes:

      | Contribution | Named | Consumed by |
      |---|---|---|
      | `permissions` | `<id>:<action>` | `seedCatalog({ permissions })`; role seeds; the guards |
      | `nav.portal`, `nav.admin` | absolute `href`, lucide `icon`, optional own `permission` and `group` | the app shells |
      | `tables` | `<id_with_underscores>_<name>`, class `business` | `provision({ tables })`, `verifyRls({ tables })` |
      | `migrations` | the plugin's drizzle-kit folder | `migrate({ streams })` via `migrationStreams` |
      | `emails` | `<id>.<name>`, declared in `EmailTemplates`; a template returns `EmailContent` | `createResendEmail({ templates: composition.emails })` |
      | `jobs` | `<id>.<name>`, declared in `JobPayloads` | `createInlineJobs({ contributed: bound.jobs })` |
      | `on` | a core event (`CORE_EVENTS`) or a plugin's `<id>.<name>` declared in `DomainEvents` | the use cases' `events: bound.events` |
      | `env` | `<PLUGIN_ID>_<NAME>`, a Standard Schema each | `assertEnv(groups, env, composition.env)`; `parseContributedEnv` → `bindPlugins` |
      | `audit` | `<id>.<entity>_<verb>` | `composition.auditActions`: the admin audit filters |
      | `orgActions` | `<id>:<action>` → roles (`owner`, `admin`, `member`) | `createGuards({ orgActions })`; `canInOrg(role, action, manifest.orgActions)` |
      | `roles` | `<id_with_underscores>_<name>`; the plugin's own or core permissions; `admin:access` added | `seedCatalog({ roles: [...branding.roles, ...composition.roles] })` |
      | `repos` | `repos.plugins.<id>`, declared in `PluginRepos` | `createDb` / `createAdminDb` / `createSystemDb({ pluginRepos: composition.repos })` |

    - *What validation guarantees*: add rows for each new rule in the Step 2 table (reserved ids,
      declared twice, events, variables, audit actions, organization actions, roles, repos), and for
      the composition: "every name is claimed once, across plugins (overlapping prefixes) and against
      the product's staff roles".
    - *Rules*: the first bullet becomes "[lint] Imports `@jairus/domain` only: no other `@jairus/*`,
      no `@product/*`, no vendor SDKs." Add "[test] A subscriber's failure is reported (logger and
      error reporter, never the payload) and never reaches the use case; the next subscriber still runs."
    - *How to extend*: keep the steps for a new contribution kind as "### A new contribution kind",
      and add before them "### For a plugin author", with these recipes:

````md
### For a plugin author

Every recipe lives in the plugin's package (`plugins/<id>`, `@product/plugin-<id>`); none edits the
core. `<id>` is `invoicing` below.

**1. Declare the plugin's names** (`src/registry.ts`, imported first by `src/manifest.ts`): the data
of its emails, jobs and events, and its repositories, by declaration merging.

```ts
import type { Id } from "@jairus/domain"
import type { InvoicingRepos } from "./adapters/repos"

declare module "@jairus/domain" {
  interface EmailTemplates {
    "invoicing.reminder": { invoiceNumber: string; url: string }
  }
  interface JobPayloads {
    "invoicing.send-reminders": { orgId: Id; actorUserId: Id }
  }
  interface DomainEvents {
    "invoicing.invoice_sent": { orgId: Id; actorUserId: Id; invoiceId: Id }
  }
  interface PluginRepos {
    invoicing: InvoicingRepos
  }
}
```

**2. Its repositories** (`src/adapters/repos.ts`): parameterised SQL in the caller's transaction and
row-level-security scope; no database driver.

```ts
import type { SqlExecutor } from "@jairus/domain"

export function invoicingRepos(sql: SqlExecutor) {
  return {
    async listDue(orgId: string) {
      const rows = await sql.query<{ id: string; number: string; billing_email: string; link: string }>(
        "select id, number, billing_email, link from app.invoicing_invoice where org_id = $1 and paid_at is null and due_at < now()",
        [orgId],
      )
      return rows.map((r) => ({ id: r.id, number: r.number, billingEmail: r.billing_email, link: r.link }))
    },
    async createSettings(orgId: string) {
      await sql.query("insert into app.invoicing_settings (org_id) values ($1) on conflict do nothing", [orgId])
    },
  }
}
export type InvoicingRepos = ReturnType<typeof invoicingRepos>
```

**3. An email** (`src/application/reminder-email.ts`): content only; the email provider lays it out
with the brand.

```ts
import type { EmailTemplate } from "@jairus/domain"

export const reminderEmail: EmailTemplate<"invoicing.reminder"> = ({ invoiceNumber, url }, { brandName }) => ({
  subject: `Invoice ${invoiceNumber} is due`,
  preview: `Your ${brandName} invoice is due.`,
  blocks: [
    { kind: "paragraph", text: `Invoice ${invoiceNumber} is due.` },
    { kind: "action", label: "View invoice", url },
  ],
})
```

**4. A job and an event subscriber** (`src/application/handlers.ts`). A handler works in the scope of
the person who caused it (`actorUserId`), so row-level security still applies. A subscriber runs after
the change commits; for durable or slow work it enqueues a job.

```ts
import type { PluginEventHandler, PluginJobHandler } from "@jairus/plugin-kit"

export const sendReminders: PluginJobHandler<"invoicing.send-reminders"> = async ({ orgId, actorUserId }, { db, email }) => {
  const due = await db.withOrg(actorUserId, orgId, (repos) => repos.plugins.invoicing.listDue(orgId))
  for (const invoice of due) {
    await email.send({
      template: "invoicing.reminder",
      to: invoice.billingEmail,
      data: { invoiceNumber: invoice.number, url: invoice.link },
      idempotencyKey: `invoicing.reminder:${invoice.id}`,
    })
  }
}

export const setUpOrganization: PluginEventHandler<"org.created"> = async ({ orgId, actorUserId }, { db }) => {
  await db.withOrg(actorUserId, orgId, (repos) => repos.plugins.invoicing.createSettings(orgId))
}
```

**5. The manifest** (`src/manifest.ts`):

```ts
import "./registry"
import { fileURLToPath } from "node:url"
import { definePlugin } from "@jairus/plugin-kit"
import { z } from "zod"
import { invoicingRepos } from "./adapters/repos"
import { sendReminders, setUpOrganization } from "./application/handlers"
import { reminderEmail } from "./application/reminder-email"

export const manifest = definePlugin({
  id: "invoicing",
  label: "Invoicing",
  permissions: [{ key: "invoicing:read" }, { key: "invoicing:write", label: "Create and send invoices" }],
  nav: { portal: [{ label: "Invoices", href: "/invoices", icon: "receipt", permission: "invoicing:read" }] },
  tables: [
    { name: "invoicing_invoice", class: "business", appUser: ["SELECT", "INSERT", "UPDATE"] },
    { name: "invoicing_settings", class: "business", appUser: ["SELECT", "INSERT", "UPDATE"] },
  ],
  migrations: fileURLToPath(new URL("../migrations", import.meta.url)),
  emails: { "invoicing.reminder": reminderEmail },
  jobs: { "invoicing.send-reminders": sendReminders },
  on: { "org.created": setUpOrganization },
  env: { INVOICING_PDF_URL: z.url() },
  audit: ["invoicing.invoice_sent"],
  orgActions: { "invoicing:send": ["owner", "admin"] },
  roles: [{ name: "invoicing_clerk", label: "Invoicing clerk", permissions: ["invoicing:read", "invoicing:write"] }],
  repos: invoicingRepos,
})
```

**6. A use case** (`src/application/send-invoice.ts`): the core's checks and audit helpers, and the
plugin's own event after the commit.

```ts
import { recordUserAudit } from "@jairus/application/shared"
import { canInOrg, ForbiddenError, type DbPort, type EventsPort, type Session } from "@jairus/domain"
import { manifest } from "../manifest"

export function makeSendInvoice(deps: { db: DbPort; events: EventsPort }) {
  return async (caller: Session, orgId: string, invoiceId: string) => {
    await deps.db.withOrg(caller.userId, orgId, async (repos, { role }) => {
      if (!canInOrg(role, "invoicing:send", manifest.orgActions)) throw new ForbiddenError("Only owners and admins can send invoices")
      await recordUserAudit(repos.audit, caller, { orgId, action: "invoicing.invoice_sent", targetType: "invoice", targetId: invoiceId })
    })
    await deps.events.publish("invoicing.invoice_sent", { orgId, actorUserId: caller.userId, invoiceId })
  }
}
```

A page guards the same action with `requireOrg("invoicing:send")` (the guards get `orgActions`).

**7. Wire it** (each composition root; `apps/cli` passes `streams`, `tables`, `permissions` and
`roles` to `migrate`, `provision`, `verifyRls` and `seedCatalog`):

```ts
import { assertEnv, parseContributedEnv } from "@jairus/config/env"
import { bindPlugins, composePlugins, type PluginServices } from "@jairus/plugin-kit"
import { manifest as invoicing } from "@product/plugin-invoicing"

const plugins = composePlugins([invoicing], branding.features.plugins, { roles: branding.roles.map((r) => r.name) })
assertEnv(["db", "auth", "email"], process.env, plugins.env)
let services: PluginServices
const bound = bindPlugins(plugins, () => services, parseContributedEnv(plugins.env))
const { dbPort, readPort } = createDb({ url, pluginRepos: plugins.repos })
const email = createResendEmail({ from, brand, logger, templates: plugins.emails })
const jobs = createInlineJobs({ defer: after, handlers: coreJobHandlers, contributed: bound.jobs, reporter, logger })
services = { db: dbPort, read: readPort, email, jobs, events: bound.events, clock, logger, reporter, tracer }
const guards = createGuards({ ...guardOptions, orgActions: plugins.orgActions })
const createOrganization = makeCreateOrganization({ db: dbPort, newId, events: bound.events })
```

**8. Test it** with `@jairus/testing`: `fakeDb(state, clock, newId, { plugins: () => ({ invoicing: fakeInvoicingRepos() }) })`,
`fakeEvents`, `fakeEmail` and `fakeJobs` (each refuses to run inside a transaction).
````

    - *Testing*: the count; "every validation rule, the merge, every collision (within a plugin,
      across overlapping prefixes, against the product's roles), job binding with each plugin's own
      variables, and event dispatch in plugin order with failures reported".
    - *Deferred*: delete the row "Consumers for the `emails` and `jobs` contributions" (`plugin-kit-877b`).
    - *Maintenance*: add `| A new core email, job, event or audit action | nothing here: the reserved namespaces and \`auditActions\` derive from the domain's lists |`.
  - `plugins/README.md`:
    - *Where things go*: the `manifest.ts` line becomes `definePlugin({ id, label, permissions, nav, tables, migrations, emails, jobs, on, env, audit, orgActions, roles, repos }): data and handlers, no side effects`;
      add `registry.ts            its entries in the domain's registries (declaration merging): emails, jobs, events, repositories`.
    - *What a plugin contributes*: the same table as plugin-kit's *Contributions* above.
    - *Rules*: the namespace bullet becomes "[test] Everything it contributes is namespaced by its
      id: permissions and organization actions `<id>:<action>`; emails, jobs and its own events
      `<id>.<name>`; audit actions `<id>.<entity>_<verb>`; variables `<ID>_<NAME>`; tables and staff
      roles `<id_with_underscores>_<name>`; repositories `repos.plugins.<id>`. Its id may not be a
      core namespace (checked by `definePlugin` and `composePlugins`)."
    - *Enabling and mounting a plugin*, **Compose**: "see the wiring recipe in `@jairus/plugin-kit`'s README".
    - *Deferred*: the page-and-slot row stays; it now reads "Decision 0003 (accepted 2026-10-17): with the page packages".
  - `packages/config/README.md`, *Architecture lint rules*: remove `plugin-kit` from the
    "`plugin-kit`, `ui`, `config` (`src/`)" row, and add the row
    `| \`plugin-kit\` (\`src/\`) | \`@jairus/domain\` only; no vendor SDK |`.
  - `README.md` (root): the *Plugin kit* row becomes "`definePlugin`, `composePlugins`, `bindPlugins`:
    how a plugin declares permissions, nav, tables, migrations, emails, jobs, event subscribers,
    variables, audit actions, organization actions, staff roles and repositories | The contract,
    typed by the domain's open registries"; the dependency table's `plugin-kit` row becomes
    `| \`plugin-kit\` | \`domain\` | any other \`@jairus/*\`, \`@product/*\`, vendors |`.
  - `dev-tools/tools/docs-map.mjs`: the "Not drawn" item
    `"@jairus/plugin-kit (the plugin contract) is imported by the apps and plugins and imports nothing"`
    becomes `"@jairus/plugin-kit (the plugin contract) is imported by the apps and plugins and imports @jairus/domain only"`.

- [ ] **Step 9: Changeset**: `.changeset/plugin-kit-contribution-points.md`:

```md
---
"@jairus/plugin-kit": minor
---

**Breaking.** Every contribution point of decision 0003 is open to plugins.

- `PluginManifest`: `emails` and `jobs` are maps of templates and handlers (were lists of names), and it gains `on` (domain-event subscribers), `env` (one Standard Schema per variable), `audit`, `orgActions`, `roles` (staff role seeds) and `repos` (repositories over `SqlExecutor`).
- `composePlugins(manifests, enabled, reserved?)` validates every name against the plugin's namespace and the core's, refuses a name claimed twice (across plugins, or against the product's staff roles), and returns each contribution in the form its consumer takes.
- New `bindPlugins(composition, services, env?)`: the jobs for the jobs provider, and the events dispatcher for the use cases (subscribers in plugin order; a failure is reported, never thrown).
- The package depends on `@jairus/domain`, whose registries type the contributions.
```

- [ ] **Step 10: Reports, architecture, repo map, stage**

```bash
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check
```

Expected: `Public API reports match.` (the plugin-kit report changed, and it is staged with the lockfile and the repo map).

### Task 27: Register and gate

**Files:** `dev-tools/decisions/open-items.md`, `dev-tools/decisions/0003-extension-model.md`, and
whatever `pnpm docs:open-items` and `pnpm docs:map` regenerate.

- [ ] **Step 1: `test:db`, if Task 20 or 24 could not run it**

```bash
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db
```

Expected: PASS against the development branch, migrated to `0002_audit_append_scope`. If the
credentials are missing, stop and ask for them: neither the audit rules nor the plugin repositories
close without this run.

- [ ] **Step 2: Close the finding and record the decision's progress**
  - *Architecture audit findings*: H-2's *Status* becomes **Done (2026-10-18)**.
  - *Decision implementation progress*, the 0003 "Steps 1–4" row: its *Status* becomes "In progress
    (stage 1): G1 and G2 done (2026-10-18); open registries for emails, jobs, permissions and audit
    actions (G4, G5), `env` (G3) and domain events done (2026-10-18); port conformance suites in
    sub-plan 1f".
  - `dev-tools/decisions/0003-extension-model.md`, the *Context* table: the G3, G4 and G5 cells
    start with "(closed)", as G1's and G2's do.

- [ ] **Step 3: Closed log.** Append one row per item, dated `2026-10-18`:

| Item | How it was proven |
|---|---|
| G4 (decision 0003): plugins send their own emails. `EmailTemplates` is an open registry (`CORE_EMAIL_TEMPLATES` lists the core's); a plugin template returns `EmailContent`, which `@jairus/email-resend` lays out with the brand (`createResendEmail({ templates })`); a template may not replace a core one and its links are absolute. Closes `plugin-kit-877b` with G5 | email-resend tests (layout, escaping, unknown template, relative link, core replacement refused, send and devLogOnly paths); the domain test that the core list is complete; plugin-kit tests (namespace, function, merge) |
| G5 (decision 0003): plugins run their own jobs. `JobPayloads` is an open registry (`CORE_JOBS`); `createInlineJobs({ contributed })` runs `bindPlugins`' handlers, which receive the services and the plugin's own variables; a core job cannot be replaced | jobs-inline test (a contributed job runs after the response; replacement refused); plugin-kit `bindPlugins` test |
| Open permissions and audit actions (decision 0003 step 2). Permissions were already contributed (0002 phase D); plugins now also ship staff roles (`roles`, seeded after the product's, `admin:access` added, never full access) and declare audit actions (`composition.auditActions`, the core's first, for the admin filters). Every name is namespaced, declared once, and refused when two plugins or the product's roles claim it | plugin-kit tests: each naming rule, duplicates within a plugin, overlapping prefixes (`time` and `time-tracking`), a plugin role named like the product's |
| G3 (decision 0003): plugins declare environment variables (`<PLUGIN_ID>_<NAME>`, a Standard Schema each) validated at boot with the core's: `assertEnv(groups, env, contributed)` and `parseContributedEnv`; a blank value is unset, a core name and an asynchronous schema are refused; each plugin's handlers see only their own values | config tests (values and defaults, every problem reported, core names, async schema, CI skip); plugin-kit tests (namespace, schema check, per-plugin values in `bindPlugins`) |
| Domain-event hooks (decision 0003 `on`): `EventsPort` and the open `DomainEvents` registry; nine use cases publish `org.created`, `org.deleted`, `org.restored`, `org.purged`, `invitation.accepted`, `member.removed`, `member.left` and `user.deleted` after their transaction commits; `bindPlugins` dispatches to subscribers in plugin order and reports a failure without failing the use case | tenancy tests (each event once, after commit; nothing on rollback); `fakeEvents` refuses a publish inside a transaction; plugin-kit dispatch test (order, failures reported without the payload, plugin events) |
| H-2: no closed list forces a core edit. Plan ids come from the product's catalog (`PlanTier` is a string, `isPlanId`; `PLAN_TIERS` removed); plugins declare organization actions (`canInOrg(role, action, contributed)`, the guards' `orgActions`); plugins reach their tables in the unit of work (`Repos.plugins` over `SqlExecutor`, `DbOptions.pluginRepos`). Decided to stay closed, with the reason in the READMEs: the three organization roles (their meaning is in row-level security and a CHECK) and the `business` class of plugin tables (another class needs core policies). Closes `plugins-4162` | domain, branding and guards tests; `sqlOf` unit tests; `test:db`: plugin SQL runs in the caller's scope under RLS, commits and rolls back with the use case, and is read-only on the read port; the Task 24 `git grep` finds no `PLAN_TIERS` |
| 1d carries. Audit rows: `audit_log_append` (migration `0002_audit_append_scope`) accepts a user's row only for an organization the user belongs to, or none, and a system row only with no actor; every core use case already wrote in that order. `recordUserAudit` beside `recordStaffAudit`; `requireReason` public in `/shared` (`authFailure` stays internal: plugins never call the auth service); `ORG_ACTION_NAMES` and `OrgActionRoles` for plugin organization actions | `test:db` (member's organization or none, a departure recorded before the membership goes, a system row with no actor); the `@jairus/testing` fake refuses the same rows, and the application suite passes under it; `/shared` public-API test |

- [ ] **Step 4: Regenerate, stage, gate**

```bash
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
UI_BROWSER_CHANNEL=msedge pnpm gate
```

Expected: `gate:core` and `gate:dev` pass. That covers the architecture, publish settings, API
reports, builds, every package's tests at 90% coverage or more, the repo map and register being up
to date, and the design review. `plugin-kit-877b` and `plugins-4162` are gone from the generated
Deferred list.

---

## Sub-plan 1e — Runtime feature control (G6)

**Status:** Done (2026-10-18).

**Why:** Decision 0003 §6 lets the product owner switch a feature on and off at runtime, globally or
for one organization, without a redeploy. Today the only switches are build-time (`features.plugins`
in branding) and the plan's entitlements. 1e adds declared switches (core and plugin), one lookup
(`FeaturesPort`), the database tables behind it, enforcement on every surface a plugin contributes,
and the staff use cases the admin Features page will call. The page itself is built in the admin
stage (0003 step 7: "the port, table and enforcement come first").

**What the code shows (verified 2026-10-18, after 1d):**
- **G6 holds.** No `FeaturesPort`, no switch table, and no `features` field in `definePlugin`.
  `Entitlements.features` (`domain/src/billing/entities.ts:19`) and `entitled()` exist, but nothing
  calls `entitled` outside tests.
- **Table classes** (`db-postgres/src/schema/scope.ts`): `catalog` is "no RLS, read-only for
  app_user, written through app_admin". That fits a global switch exactly. `plan_override` is the
  model for a per-organization row that only staff write: class `business`, app_user `SELECT` only,
  read through `orgRead` (`org_id = current_org_id() and (select app.org_access())`), and
  `app.org_access()` is true in the system scope. FORCE RLS is hand-written (0001), because
  drizzle-kit only emits ENABLE.
- **The admin port is a plain `DbPort`.** `createAdminDb().dbAdminPort` and `createDb().dbPort` have
  the same type, so a composition root can pass the admin port as `PluginServices.db` and nothing
  stops it (1d review, finding 10).
- **Plugin repository factories take only `sql`** (`PluginRepoFactories`, `persistence/ports.ts`).
  `pluginRepos(tx, factories)` cannot tell them the scope, so they cannot be gated per organization.
- **Reserved ids are derived.** `RESERVED_IDS` in plugin-kit takes the namespace of every core
  permission, audit action, email, job, event and table prefix. Adding `features:read` reserves
  `features`, and adding the `feature.*` audit actions and the `feature_*` tables reserves `feature`.
  The core audit-action list is duplicated today (`plugin-kit/src/plugin.ts` and
  `application/src/shared/user-audit.ts`).
- **No migrate or verify-rls script exists.** `apps/cli` is a stub, so Tasks 20 and 24 called
  `migrate`, `provision` and `verifyRls` from `src/cli/index.ts` through `tsx`. 1e does the same.
- **Partly stale (0003's examples):**
  - `auth.google-sign-in` is not a runtime switch here. Social providers are a build-time branding
    policy (`policies.signIn.socialProviders`) that is configured into the auth provider.
  - `members.invitations`: `members` is not a core namespace. The key is `org.invitations`.
  - "One small table": it is two tables, because a global switch and a per-organization exception
    need different RLS classes.

**Design:**
- **Keys.** `<namespace>` or `<namespace>.<name>` (`/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$/`).
  - Core namespaces only for the core: `org.invitations` and `billing.self-serve`, both default on.
  - Each plugin has an implicit master switch `<id>`. Its label is the plugin's label and it is on
    by default. The plugin may declare it explicitly to set the description, the default or `plan`.
    It may also declare finer switches `<id>.<name>`.
  - A finer key is on only if its master is on (a parent that is not declared is ignored).
- **Three levels, one precedence** (pure, in the domain: `featureEnabled`):
  1. *Installed*: the key is in the composition's list. Unknown or not-installed keys → **off**
     (fail closed).
  2. *Switched on*: the staff's global setting, else the default (code, overridable in branding
     `features.defaults`). **Off here is off for every organization**: a per-organization exception
     can never enable a globally-off feature.
  3. *Available to the organization*: its per-organization exception, else (when the switch is
     `plan: true`) its effective plan's `entitlements.features` includes the key, else on. Without
     an organization (`orgId: null`), a plan-gated switch is off.
- **Defaults for new organizations:** no rows are written when an organization is created. A new
  organization gets the global state and its plan, so changing a default reaches every
  organization that has no exception. Rows for keys that are no longer declared are ignored.
- **Storage:**
  - `app.feature_switch`, class `catalog`. Global and not tenant data. app_user `SELECT`; only
    app_admin writes it.
  - `app.feature_org_override`, class `business`. `org_id` NOT NULL, RLS enabled and forced, read
    through `orgRead`. app_user `SELECT` only; only app_admin writes it.
  - Both rows carry `reason` and the acting staff member, and switching off never deletes plugin
    data.
- **Reading and caching: per request, no TTL.** `makeFeatures` loads one snapshot per organization
  per request:
  - the snapshot holds the switches, the organization's exceptions, its subscription and its plan
    override: one read-only transaction and three small queries;
  - the snapshot is memoised with `perRequest` (React `cache`, as the guards do);
  - jobs and subscribers have no memo, so they read fresh.
  - A switch therefore applies on the next request. A TTL is rejected: across serverless instances
    it would let a feature that was switched off keep running, and the guards already refuse to
    cache across requests (F8).
  - If the store fails, `isEnabled` rejects (`UnavailableError`). It never answers "on".
- **The store's scope.** `createDb().featureState.load(orgId)` reads in a READ ONLY transaction with
  `{ orgId, system: true }`, so `org_access()` lets it read exactly that organization's rows. This is
  internal to db-postgres: three fixed queries, and no plugin SQL. It answers booleans about any
  organization, so callers pass only an organization whose membership they verified (the guards and
  `withOrg` do).
- **Enforcement** (0003 "enforced in one place"). Nothing in a plugin checks by hand:

  | Surface | Where | Off → |
  |---|---|---|
  | routes and actions | guards `requireFeature(key)` / `checkFeature(key)` (portal: the verified active organization; admin: global) | `FeatureDisabledError` (pages render "not available") |
  | core use cases | invite, accept invitation, start checkout, open billing portal check `org.invitations` / `billing.self-serve` | `FeatureDisabledError` |
  | plugin use cases and repositories | `gatePlugins(…).repos`: every repository method checks `<id>` for the transaction's organization (from the factory's new `scope` argument) | `FeatureDisabledError`; the transaction rolls back |
  | nav | `gatePlugins(…).nav(app, { orgId })` filters by `item.feature ?? <id>` | hidden |
  | emails | `gatePlugins(…).email(port)` checks `<id>` for `data.orgId` | not sent (logged without data) |
  | jobs, subscribers | `bindPlugins` checks `<id>` for `payload.orgId` | skipped, never replayed (logged) |

  - **The `orgId` convention:** a contributed email, job or event payload that concerns an
    organization carries it as a top-level `orgId`. Without one, only the global switch applies.
  - **The admin connection is not gated:** staff may still read a switched-off feature's data.
- **Staff use cases** (`@jairus/application/features`, admin app, `dbAdminPort`):
  - `listFeatures` needs `features:read`. `setFeature` and `setOrgFeature` need `features:write`.
  - Each write requires a reason and writes a staff audit row in the same app_admin transaction
    (`feature.switch_set`, `feature.switch_cleared`, `feature.org_override_set`,
    `feature.org_override_cleared`).
  - An unknown key is a `ValidationError`.
- **Settled carries:**
  - *Table class*: global = `catalog`, per-organization = `business` (above).
  - *Reserved id*: `features` and `feature` become reserved plugin ids. **Breaking** for a product
    with a plugin of either id:
    - it must rename the plugin, its permissions, tables and variables;
    - its migration stream's tracking table (`drizzle.__migrations_features`) must be renamed by hand.
  - *RLS-bound port*: `RlsDbPort` / `RlsReadDbPort` carry `readonly rlsBound: true`.
    - `createDb` returns them, and `createAdminDb` does not.
    - `PluginServices.db` and `.read` require them, so passing the admin port does not compile.
    - `bindPlugins` also refuses an unmarked port at runtime.
    - **Breaking** for hand-built `PluginServices`.
  - *Upgrade order*: `0003_feature_switches` only adds (expand), so the order is **migrate →
    provision → deploy**, the opposite of 0002. If the code is deployed first, the feature store
    fails, routes answer 503 and jobs retry: it fails closed. A code rollback leaves the unused
    tables, which is harmless.
  - *`PluginServices.features`*: optional. When it is absent, `bindPlugins` uses the declared
    defaults: unknown keys are off, and plan-gated switches are off.
- **Changesets:** fixed `@jairus/*` group. Breaking changes are `minor` with "**breaking**" in the
  text.

### File map

| Action | Path | Responsibility | Task |
|---|---|---|---|
| Create | `packages/domain/src/features/{entities,ports,events,index,features.test}.ts`; modify `src/index.ts`, `package.json` (`./features`), `tsdown.config.ts`, `src/public-api.test.ts` | keys, `FeatureDef`, `CORE_FEATURES`, precedence, `FeaturesPort`, `FeatureStatePort`, `FEATURE_EVENTS` | 28 |
| Modify | `packages/domain/src/rbac/entities.ts`, `src/shared/errors.ts`, `src/audit/entities.ts`, `src/persistence/ports.ts` | `features:*` permissions, `FeatureDisabledError`, `CORE_AUDIT_ACTIONS`, `RlsDbPort`; then repos and `RepoScope` | 28, 29 |
| Modify | `packages/plugin-kit/src/{plugin,plugin.test,built-types.test}.ts`, `src/index.ts`; create `src/gate.ts`, `src/gate.test.ts` | reserved ids, RLS brand, `features`, `gatePlugins`, gated `bindPlugins` | 28, 31 |
| Modify | `packages/application/src/shared/{user-audit,index}.ts`; create `src/shared/feature.ts` | `CORE_AUDIT_ACTIONS` from the domain; `requireFeature` | 28, 30 |
| Modify | `packages/infra/db-postgres/src/schema/{features(new),index,scope}.ts`; create `migrations/0003_feature_switches.sql`, `meta/0003_snapshot.json`; modify `meta/_journal.json` | the two tables, policies, FORCE | 29 |
| Modify / create | `packages/infra/db-postgres/src/repos/{features(new),index,plugins,plugins.test}.ts`, `src/{ports,index,admin,system}.ts`, `src/features.ts` (new), `src/cli/{privileges,verify-rls}.ts`, `src/ports.db.test.ts` | repos, store, scope argument, matrix, proofs | 29 |
| Modify | `packages/testing/src/{fakes,fakes.test}.ts` | brand, feature tables, `featureState`, `fakeFeatures`, scope argument | 28, 29, 30 |
| Create | `packages/application/src/features/{features,ports,index,features.test}.ts`; modify `package.json` (`./features`), `tsdown.config.ts`, `src/public-api.test.ts` | `makeFeatures`, staff use cases | 30 |
| Modify | `packages/application/src/tenancy/{members,tenancy.test}.ts`, `src/billing/{checkout,billing.test}.ts` | core switches enforced | 30 |
| Modify | `packages/guards/src/{guards,guards.test,index}.ts` | `requireFeature`, `checkFeature` | 31 |
| Modify | `packages/branding/src/{features,validate,branding.test}.ts` | `features.defaults` | 31 |
| Modify | `release-tools/architecture.mjs` (subpaths, if listed), `dev-tools/tools/docs-map.mjs` (if it lists subpaths) | new `./features` entries | 28, 30 |
| Modify | every touched README; `plugins/README.md`; `.changeset/*.md` (one per task 28–31) | docs and versioning | 28–31 |
| Modify | `dev-tools/decisions/open-items.md`, `dev-tools/decisions/0003-extension-model.md` | register and decision | 32 |

**Every task** runs from the repository root, follows TDD (record the red run), and ends with the
same checks, without committing:

```bash
pnpm turbo run test lint type-check --filter=<each touched package>...
pnpm build:packages
pnpm check:architecture
pnpm docs:map
git add -A -- . ':!.env.example'
pnpm api:check          # "Public API reports match."
```

Database steps load the branch without printing a value. **DB-MIGRATE** is:

```bash
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm exec tsx -e '
import("./src/cli/index.ts").then(async (m) => {
  await m.migrate({ ownerUrl: process.env.DATABASE_URL_OWNER })
  await m.provision({ ownerUrl: process.env.DATABASE_URL_OWNER, appUserPassword: process.env.APP_USER_PASSWORD, appAdminPassword: process.env.APP_ADMIN_PASSWORD })
  const r = await m.verifyRls({ ownerUrl: process.env.DATABASE_URL_OWNER, appUserUrl: process.env.DATABASE_URL })
  console.log(r.ok ? "verify-rls: ok" : r.checks.filter((c) => !c.ok).map((c) => c.name).join("\n"))
})'
```

**DB-TEST** is `cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db`.

Tasks marked **Security/DB: yes** get a per-task review before the next task starts.

### Task 28: Feature switches in the domain; the RLS-bound port

**Security/DB:** yes (security: reserved ids, port brand). No migration.

**Files:**
- Create: `packages/domain/src/features/{entities,ports,events,index,features.test}.ts`
- Modify: `packages/domain/src/{index,public-api.test}.ts`, `package.json`, `tsdown.config.ts`, `rbac/entities.ts`, `shared/errors.ts`, `audit/entities.ts`, `persistence/ports.ts`, `README.md`
- Modify: `packages/plugin-kit/src/{plugin,plugin.test,built-types.test}.ts`, `README.md`
- Modify: `packages/application/src/shared/user-audit.ts`
- Modify: `packages/infra/db-postgres/src/index.ts` (return types only), `README.md`
- Modify: `packages/testing/src/{fakes,fakes.test}.ts`, `README.md`
- Create: `.changeset/feature-switches-domain.md` (minor, **breaking**: reserved `features`/`feature` ids, `PluginServices.db` must be RLS-bound)

**Interfaces** (`@jairus/domain`, also `@jairus/domain/features`):

```ts
export const FEATURE_KEY: RegExp                        // /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$/
export interface FeatureDef { key: string; label: string; description: string; default: boolean; plan?: boolean }
export const CORE_FEATURES: readonly FeatureDef[]       // org.invitations, billing.self-serve (default true)
export interface FeatureSnapshot {
  switches: Readonly<Record<string, boolean>>          // staff's global settings
  overrides: Readonly<Record<string, boolean>>         // this organization's exceptions ({} without one)
  entitlements: readonly string[] | null               // the effective plan's features; null without an organization
}
export function featureEnabled(defs: ReadonlyMap<string, FeatureDef>, key: string, snapshot: FeatureSnapshot): boolean
export interface FeaturesPort { isEnabled(key: string, context: { orgId: Id | null }): Promise<boolean> }
export interface FeatureStateRow { switches: Readonly<Record<string, boolean>>; overrides: Readonly<Record<string, boolean>>;
  subscription: Pick<Subscription, "tier" | "status"> | null; planOverride: Pick<PlanOverride, "plan" | "expiresAt"> | null }
export interface FeatureStatePort { load(orgId: Id | null): Promise<FeatureStateRow> }
export const FEATURE_EVENTS: { SWITCH_SET: "feature.switch_set"; SWITCH_CLEARED: "feature.switch_cleared";
  ORG_OVERRIDE_SET: "feature.org_override_set"; ORG_OVERRIDE_CLEARED: "feature.org_override_cleared" }
export const CORE_AUDIT_ACTIONS: readonly string[]      // identity, tenancy, rbac, billing, feature events
// PERMISSIONS gains FEATURES_READ: "features:read", FEATURES_WRITE: "features:write"
export class FeatureDisabledError extends DomainError    // code "FEATURE_DISABLED", message "This feature is not available"
export interface RlsDbPort extends DbPort { readonly rlsBound: true }
export interface RlsReadDbPort extends ReadDbPort { readonly rlsBound: true }
```

`createDb` returns `dbPort: RlsDbPort` and `readPort: RlsReadDbPort` (`{ ...makeDbPort(…), rlsBound: true }`).
`PluginServices.db: RlsDbPort` and `.read: RlsReadDbPort`. `fakeDb().db` and `.read` carry the mark;
`.admin` does not. plugin-kit and `recordUserAudit` read `CORE_AUDIT_ACTIONS` from the domain, which
removes the two local copies. `CORE_TABLE_PREFIXES` gains `"feature"`.

**The precedence** (`features/entities.ts`, in full):

```ts
const own = (record: Readonly<Record<string, boolean>>, key: string) => (Object.hasOwn(record, key) ? record[key] : undefined)

/** Installed → switched on → available to the organization. Unknown keys are off (fail closed);
 *  globally off is off for every organization, whatever its exception says. */
export function featureEnabled(defs: ReadonlyMap<string, FeatureDef>, key: string, snapshot: FeatureSnapshot): boolean {
  const def = defs.get(key)
  if (!def) return false
  const dot = key.indexOf(".")
  if (dot > 0 && defs.has(key.slice(0, dot)) && !featureEnabled(defs, key.slice(0, dot), snapshot)) return false
  if (!(own(snapshot.switches, key) ?? def.default)) return false
  if (snapshot.entitlements === null) return def.plan !== true
  const exception = own(snapshot.overrides, key)
  if (exception !== undefined) return exception
  return def.plan !== true || snapshot.entitlements.includes(key)
}
```

**Tests:**
- `domain features.test.ts`:
  - `"unknown and not-installed keys are off"`: the result is false for a missing key, for
    `"constructor"`, and when the switches say `{ x: true }` but `x` is not declared.
  - `"a per-organization exception cannot enable a globally-off feature"`: the switch is off (or
    the default is false and nothing is set), the exception is true → false.
  - `"globally on: the exception wins, then the plan"`: the matrix of default / switch / exception /
    `plan` / entitlements → expected, as `it.each` over the whole table (the precedence is
    documented here).
  - `"no organization: plan-gated switches are off"`.
  - `"a finer switch needs its master"`: `invoicing.reminders` is on, `invoicing` is off → false.
  - `"keys are namespaced"`: `FEATURE_KEY` accepts `org.invitations` and refuses `Org`, `a.b.c`
    and `a..b`. Every `CORE_FEATURES` key matches it and uses a core namespace.
  - `"CORE_AUDIT_ACTIONS lists every core event"`: equal to the union of the `*_EVENTS` objects.
- `domain public-api.test.ts`: the export list includes the new names.
- plugin-kit `plugin.test.ts`:
  - `"the ids features and feature are reserved"`: `definePlugin({ id: "features" })` and
    `{ id: "feature" }` throw PluginError.
  - The `CORE_TABLE_PREFIXES` test still passes once `feature_*` exists, which happens in Task 29.
- plugin-kit `built-types.test.ts`: `"the admin port is not an RLS-bound port"`: assigning a
  `DbPort` to `PluginServices["db"]` fails with `@ts-expect-error`.
- application `user-audit.test.ts`: `"refuses a core audit action"` now also refuses
  `feature.switch_set`.
- testing `fakes.test.ts`: `"db and read are RLS-bound; admin is not"`.

**Steps:**
- [ ] Write the tests above. Run `pnpm turbo run test --filter=@jairus/domain --filter=@jairus/plugin-kit --filter=@jairus/application --filter=@jairus/testing` and record the red run.
- [ ] Implement the interfaces and the precedence, then update the READMEs:
  - domain: Public API, the precedence table, "How to extend: declare a switch";
  - plugin-kit: Rules, reserved ids;
  - db-postgres: Public API (the brand);
  - testing.
- [ ] Write the changeset, run the common checks for domain, plugin-kit, application, testing, db-postgres, guards and branding (all are dependents), then stage.

### Task 29: The feature tables, their store, and scoped plugin repositories

**Security/DB:** yes (new tables, RLS, privileges, verify-rls, migration).

**Files:**
- Create: `packages/infra/db-postgres/src/schema/features.ts`, `src/repos/features.ts`, `src/features.ts`
- Generated, then extended by hand: `migrations/0003_feature_switches.sql`, `meta/0003_snapshot.json`, `meta/_journal.json`
- Modify: `src/schema/index.ts` (`TABLE_CLASSES`), `src/repos/{index,plugins,plugins.test}.ts`, `src/{ports,index,admin,system}.ts`, `src/cli/{privileges,verify-rls}.ts`, `src/ports.db.test.ts`, `README.md` (tables, classes, matrix, migrations with the upgrade order, Testing count)
- Modify: `packages/domain/src/persistence/ports.ts`, `src/features/ports.ts`, `README.md`
- Modify: `packages/testing/src/{fakes,fakes.test}.ts`, `README.md`
- Modify: `packages/plugin-kit/src/plugin.test.ts` (the prefix test now sees `feature_switch`)
- Create: `.changeset/feature-switch-tables.md` (minor; "run `migrate` and `provision` **before** deploying")

**Interfaces:**

```ts
// @jairus/domain
export interface FeatureSwitch { key: string; enabled: boolean; reason: string; updatedBy: Id | null; updatedAt: Date }
export interface FeatureOverride { orgId: Id; key: string; enabled: boolean; reason: string; setBy: Id | null; createdAt: Date }
export interface FeatureSwitchRepo {
  list(): Promise<FeatureSwitch[]>
  set(row: Omit<FeatureSwitch, "updatedAt">): Promise<void>        // upsert
  remove(key: string): Promise<boolean>
}
export interface FeatureOverrideRepo {
  listForOrg(orgId: Id): Promise<FeatureOverride[]>
  set(row: Omit<FeatureOverride, "createdAt">): Promise<void>       // upsert on (org_id, key)
  remove(orgId: Id, key: string): Promise<boolean>
}
// Repos gains featureSwitches, featureOverrides; AdminReadRepos gains Pick<…, "list"> and Pick<…, "listForOrg">.
export interface RepoScope { userId: Id | null; orgId: Id | null; privileged: boolean }  // privileged: app_admin
export type PluginRepoFactories = Readonly<Record<string, (sql: SqlExecutor, scope: RepoScope) => unknown>>
// @jairus/db-postgres
export interface Db { …; featureState: FeatureStatePort }
// @jairus/testing
export interface FakeDb { …; featureState: FeatureStatePort }
// FakeDbOptions.plugins: (scope: RepoScope) => PluginRepos
```

The second factory argument is backward compatible: existing factories ignore it.
`makeDbPort(run, view, plugins, readOnly, privileged)` passes the scope: `withUser` →
`{ userId, orgId: null }`, `withOrg` → both, `transaction` → neither. `createAdminDb` passes
`privileged: true`. `createSystemDb` passes `{ orgId, userId: null }`.

**Schema** (`src/schema/features.ts`, in full):

```ts
// Runtime feature switches (decision 0003 §6). Two classes: a global switch is product-wide catalog
// data; a per-organization exception is that organization's business data. app_user reads both
// (grants: SELECT only); only app_admin writes them, behind features:write and an audit row.
import { sql } from "drizzle-orm"
import { boolean, check, index, pgPolicy, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { userProfile } from "./identity"
import { organization } from "./tenancy"
import { app, currentOrgId } from "./scope"

const KEY = sql`'^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)?$'`

export const featureSwitch = app.table(
  "feature_switch",
  {
    key: text("key").primaryKey(),
    enabled: boolean("enabled").notNull(),
    reason: text("reason").notNull(),
    updatedBy: uuid("updated_by").references(() => userProfile.userId, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check("feature_switch_key_check", sql`${t.key} ~ ${KEY}`), index("feature_switch_updated_by_idx").on(t.updatedBy)],
)

export const featureOrgOverride = app
  .table(
    "feature_org_override",
    {
      orgId: uuid("org_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
      key: text("key").notNull(),
      enabled: boolean("enabled").notNull(),
      reason: text("reason").notNull(),
      setBy: uuid("set_by").references(() => userProfile.userId, { onDelete: "set null" }),
      createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.orgId, t.key] }),
      check("feature_org_override_key_check", sql`${t.key} ~ ${KEY}`),
      index("feature_org_override_set_by_idx").on(t.setBy),
      // Members (and the system scope) read their active organization's exceptions; nobody writes through app_user.
      pgPolicy("feature_org_override_org_read", {
        for: "select",
        to: "public",
        using: sql`${t.orgId} = ${currentOrgId} and (select app.org_access())`,
      }),
    ],
  )
  .enableRLS()
```

`TABLE_CLASSES` gains `feature_switch: "catalog"` and `feature_org_override: "business"`.

**Migration.** Run `cd packages/infra/db-postgres && pnpm db:generate --name feature_switches`.
Check that the generated SQL matches the following, then append the hand-written block (drizzle-kit
emits ENABLE only):

```sql
CREATE TABLE "app"."feature_org_override" (
	"org_id" uuid NOT NULL,
	"key" text NOT NULL,
	"enabled" boolean NOT NULL,
	"reason" text NOT NULL,
	"set_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_org_override_org_id_key_pk" PRIMARY KEY("org_id","key"),
	CONSTRAINT "feature_org_override_key_check" CHECK ("app"."feature_org_override"."key" ~ '^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$')
);
--> statement-breakpoint
ALTER TABLE "app"."feature_org_override" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."feature_switch" (
	"key" text PRIMARY KEY NOT NULL,
	"enabled" boolean NOT NULL,
	"reason" text NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_switch_key_check" CHECK ("app"."feature_switch"."key" ~ '^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$')
);
--> statement-breakpoint
ALTER TABLE "app"."feature_org_override" ADD CONSTRAINT "feature_org_override_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "app"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feature_org_override" ADD CONSTRAINT "feature_org_override_set_by_user_profile_user_id_fk" FOREIGN KEY ("set_by") REFERENCES "app"."user_profile"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feature_switch" ADD CONSTRAINT "feature_switch_updated_by_user_profile_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."user_profile"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feature_org_override_set_by_idx" ON "app"."feature_org_override" USING btree ("set_by");--> statement-breakpoint
CREATE INDEX "feature_switch_updated_by_idx" ON "app"."feature_switch" USING btree ("updated_by");--> statement-breakpoint
CREATE POLICY "feature_org_override_org_read" ON "app"."feature_org_override" AS PERMISSIVE FOR SELECT TO public USING ("app"."feature_org_override"."org_id" = app.current_org_id() and (select app.org_access()));--> statement-breakpoint
-- ── Hand-written ─────────────────────────────────────────────────────────────────────
-- Every non-catalog table forces RLS (0001), so the table owner is bound by the policy too.
ALTER TABLE "app"."feature_org_override" FORCE ROW LEVEL SECURITY;
```

`migrate.test.ts`: `"ships in the package, in journal order"` now includes 0003. The destructive scan
finds nothing, and `CONTRACT_MIGRATIONS` stays empty.

**Privileges** (`cli/privileges.ts`): `APP_USER_PRIVILEGES` gains `feature_switch: ["SELECT"]` and
`feature_org_override: ["SELECT"]`. app_admin gets every statement on both, through `TABLE_CLASSES`.

**The store** (`src/features.ts`):

```ts
/** One organization's switch state, in one READ ONLY transaction. The system flag lets org_access()
 *  admit exactly `orgId`'s rows; the queries are fixed (no plugin SQL). Callers pass only an
 *  organization whose membership they verified. */
export function featureStateStore(run: RunScoped): FeatureStatePort {
  return {
    load: (orgId) =>
      run(orgId === null ? {} : { orgId, system: true }, async (tx) => ({
        switches: Object.fromEntries((await tx.select().from(featureSwitch)).map((r) => [r.key, r.enabled])),
        overrides: orgId === null ? {} : Object.fromEntries((await tx.select().from(featureOrgOverride).where(eq(featureOrgOverride.orgId, orgId))).map((r) => [r.key, r.enabled])),
        subscription: orgId === null ? null : /* subscription where org_id = orgId: tier, status */,
        planOverride: orgId === null ? null : /* plan_override where org_id = orgId: plan, expiresAt */,
      }), { readOnly: true }),
  }
}
```

**verify-rls** (behaviour, with fixture exceptions for A and B written by the owner; the
organization cascade deletes them):
- `"feature_switch is read-only for app_user"`: an insert as app_user is refused with 42501.
- `"feature_org_override: a member of A claiming B sees nothing"`: 0 rows.
- `"feature_org_override: app_user cannot write, even for its own organization"`: an insert as
  A's owner, in A, is refused with 42501.
- The class and RLS checks already cover the new tables: catalog → RLS off; business → enabled,
  forced, `org_id` NOT NULL; the matrix is exact; with no scope, there are no rows.

**Tests:**
- `ports.db.test.ts`, `describe("feature switches")`:
  - `"staff write switches and exceptions through the admin port"`: they round-trip through
    `featureState.load`.
  - `"a member cannot toggle"`: `dbPort.withOrg(owner, org, r => r.featureOverrides.set(…))` and
    `withUser(… r.featureSwitches.set(…))` reject (insufficient privilege), and nothing changed.
  - `"the store reads one organization's state only"`: B's exception is absent from `load(A)`.
    `load(null)` has no overrides and no plan. The store's transaction is read-only.
  - `"an exception goes with its organization"`: a hard delete of the organization leaves no rows.
- `ports.db.test.ts`, `describe("plugin repositories")`:
  - `"factories receive the transaction's scope"`: `withUser` → `{ userId, orgId: null }`,
    `withOrg` → both, admin → `privileged: true`, `asOrgSystem` → `{ orgId }`.
- `repos/plugins.test.ts`: `pluginRepos(tx, factories, scope)` passes the scope.
- testing `fakes.test.ts`:
  - `"feature repos and featureState mirror the database"`;
  - `"app_user ports cannot write feature rows"`: the fake throws ForbiddenError on
    `db`/`read`/`system` and allows `admin`.

**Steps:**
- [ ] Write the failing unit tests and the fake tests, and record the red run.
- [ ] Implement:
  - the domain types;
  - the schema, generate the migration and append FORCE;
  - repos, the store and the scope argument;
  - privileges and verify-rls;
  - the fakes.
- [ ] DB-MIGRATE (expect `verify-rls: ok`), then DB-TEST (expect PASS, coverage ≥ 90%). If the
  credentials are missing, stop and report BLOCKED: this task does not close without both runs.
- [ ] Update the READMEs and write the changeset (upgrade order). Run the common checks for
  db-postgres, domain, testing and plugin-kit, then stage.

### Task 30: The feature lookup, the staff use cases, and the core switches

**Security/DB:** yes (authorization of staff writes, audit rows, core use cases refusing).

**Files:**
- Create: `packages/application/src/features/{features,ports,index,features.test}.ts`, `src/shared/feature.ts`
- Modify: `packages/application/package.json` (`./features` in `exports` and `publishConfig`), `tsdown.config.ts`, `src/{index,public-api.test}.ts`, `src/shared/index.ts`, `README.md`
- Modify: `packages/application/src/tenancy/{members,tenancy.test}.ts`, `src/billing/{checkout,billing.test}.ts`
- Modify: `packages/testing/src/{fakes,fakes.test}.ts` (`fakeFeatures`), `README.md`
- Modify: `release-tools/architecture.mjs` and `dev-tools/tools/docs-map.mjs`, only if they list subpaths
- Create: `.changeset/feature-use-cases.md` (minor, **breaking**: four core use cases need `features`)

**Interfaces:**

```ts
// @jairus/application/features
export function makeFeatures(deps: {
  store: FeatureStatePort; features: readonly FeatureDef[]; plans: readonly PlanDef[]; clock: Clock
  perRequest?: <A extends unknown[], R>(fn: (...args: A) => R) => (...args: A) => R
}): FeaturesPort
export interface FeatureView {
  key: string; label: string; description: string; default: boolean; plan: boolean
  global: boolean | null            // staff's setting; null: the default applies
  on: boolean                       // effective with no organization
  org?: { exception: boolean | null; on: boolean }
}
export type ListFeatures = (actor: Session, input: { orgId?: Id }) => Promise<FeatureView[]>
export type SetFeature = (actor: Session, input: { key: string; enabled: boolean | null; reason: string }) => Promise<void>
export type SetOrgFeature = (actor: Session, input: { orgId: Id; key: string; enabled: boolean | null; reason: string }) => Promise<void>
export function makeListFeatures(deps: { adminRead: AdminReadPort; features: readonly FeatureDef[]; plans: readonly PlanDef[]; clock: Clock }): ListFeatures
export function makeSetFeature(deps: { admin: DbPort; features: readonly FeatureDef[] }): SetFeature
export function makeSetOrgFeature(deps: { admin: DbPort; features: readonly FeatureDef[] }): SetOrgFeature
// @jairus/application/shared
export async function requireFeature(features: FeaturesPort, key: string, orgId: Id | null): Promise<void> // FeatureDisabledError
// @jairus/testing
export function fakeFeatures(on?: Readonly<Record<string, boolean | ((orgId: Id | null) => boolean)>>): FeaturesPort & { calls: { key: string; orgId: Id | null }[] }  // unlisted → false
```

`makeFeatures`:
- `load = memo(store.load)`;
- `isEnabled(key, { orgId })` loads the snapshot;
- it computes `entitlements` from `effectivePlan(subscription, planOverride, null, clock.now())`
  and then `findPlan(plans, tier)?.features ?? []` (an unknown plan grants nothing);
- it returns `featureEnabled(defs, key, …)`.

`setFeature`:
- `requireStaffPermission(actor, FEATURES_WRITE)`; an unknown key → `ValidationError`;
  `requireReason`;
- then, in one `admin.transaction`: set (or remove when `enabled === null`) and
  `recordStaffAudit` (`feature.switch_set` / `feature.switch_cleared`, `orgId: null`,
  `targetType: "feature"`, `targetId: key`, metadata `{ enabled, before, reason }`).

`setOrgFeature` is the same, plus:
- the organization must exist (`NotFoundError`);
- the audit row has `orgId` set and uses `feature.org_override_*`.

`listFeatures` needs `FEATURES_READ` and reads through `adminRead`.

Core switches: these factories gain `features: FeaturesPort`:
- `makeInviteMember` checks `org.invitations` for `orgId` before anything else.
- `makeAcceptInvitation` checks it for the organization the invitation resolves to, inside the
  `withUser` callback, so a refusal rolls back the acceptance.
- `makeStartCheckout` and `makeOpenBillingPortal` check `billing.self-serve` for `orgId`.

**Tests** (`features.test.ts`, with `seeded()` and the fake):
- `"a member cannot toggle"`: `setFeature` and `setOrgFeature` with `memberSession()` → ForbiddenError;
  staff without `features:write` → ForbiddenError; no row and no audit.
- `"staff with features:write set a switch, with a reason and one audit row"`: the row and the
  audit (`actorKind: "staff"`, `orgId: null`, metadata before/after) are written in one
  transaction. `failNextAudit()` leaves no row.
- `"an exception is audited against its organization; an unknown organization is NotFound"`.
- `"unknown keys fail closed"`:
  - `setFeature({ key: "nope" })` → ValidationError;
  - `makeFeatures(...).isEnabled("nope", …)` → false;
  - a stored row for an undeclared key does not change any answer.
- `"a per-organization exception cannot enable a globally-off feature"`, end to end through the
  fake: staff switch it off globally and set the exception on → `isEnabled` false.
  `listFeatures` shows `org.exception: true, on: false`.
- `"plan-gated: the effective plan, a comp plan, or an exception"`: the subscription tier,
  `planOverride`, an expired override, an unknown plan → expected.
- `"one load per organization per request"`: with `perRequest` memo, two keys → one `store.load`;
  without it, two loads.
- `"a failing store rejects; it never answers on"`.
- `"listFeatures needs features:read"`.
- `tenancy.test.ts`: `"invitations switched off: invite and accept refuse, nothing written or enqueued"`.
- `billing.test.ts`: `"self-serve billing switched off: checkout and portal refuse before the provider is called"`.
- `public-api.test.ts`: the `/features` export list; `/shared` now includes `requireFeature`.

**Steps:**
- [ ] Write the tests and record the red run.
- [ ] Implement them; update the use-case wiring examples in the application README (Features
  page use cases, the core switches) and the testing README.
- [ ] Write the changeset. Run the common checks for application, testing and their dependents,
  then stage.

### Task 31: Enforcement on every surface: guards, plugin-kit, branding defaults

**Security/DB:** yes (the enforcement wrapper; the security tests for "every surface").

**Files:**
- Create: `packages/plugin-kit/src/{gate,gate.test}.ts`
- Modify: `packages/plugin-kit/src/{plugin,plugin.test,built-types.test,index}.ts`, `README.md` (recipe: declare a switch, wire the gate)
- Modify: `packages/guards/src/{guards,guards.test,index}.ts`, `README.md`
- Modify: `packages/branding/src/{features,validate,branding.test}.ts`, `README.md`
- Modify: `plugins/README.md` (the `orgId` convention, switches)
- Create: `.changeset/feature-enforcement.md` (minor)

**Interfaces:**

```ts
// @jairus/plugin-kit
export interface FeatureContribution { key: string; label: string; description: string; default?: boolean; plan?: boolean } // key: "<id>" or "<id>.<name>"
// PluginManifest gains: features?: readonly FeatureContribution[]
// NavContribution gains: feature?: string   (the plugin's own key; default "<id>")
// PluginServices: db: RlsDbPort; read: RlsReadDbPort; features?: FeaturesPort
// Composition gains: features: readonly FeatureDef[]   (core, then each plugin's master and finer switches, defaults applied)
export function composePlugins(manifests, enabled, reserved: { roles: readonly string[] },
  options?: { featureDefaults?: Readonly<Record<string, boolean>> }): Composition
export interface GatedPlugins {
  /** For createDb and createSystemDb (`pluginRepos`); the admin port takes composition.repos ungated. */
  repos: PluginRepoFactories
  /** The email provider, wrapped: a plugin's template is sent only while its plugin is on. */
  email(port: EmailPort): EmailPort
  /** The nav items to render for this context. */
  nav<A extends "portal" | "admin">(app: A, context: { orgId: Id | null }): Promise<Composition["nav"][A]>
}
export function gatePlugins(composition: Composition, features: FeaturesPort, logger?: LoggerPort): GatedPlugins
// bindPlugins: jobs and subscribers skip when the plugin is off (services().features, else the declared defaults)

// @jairus/guards — GuardDeps gains features?: FeaturesPort
checkFeature(key: string): Promise<boolean>   // pages; false when off or unknown
requireFeature(key: string): Promise<void>    // routes/actions; FeatureDisabledError
// portal: the active organization, membership verified (as requireOrg), else orgId null; admin: orgId null.
// Called without GuardDeps.features: Error("requireFeature needs GuardDeps.features").

// @jairus/branding: Features gains defaults?: Readonly<Record<string, boolean>>
// (keys match FEATURE_KEY; namespace is a core one or an enabled plugin; checked again by composePlugins)
```

`definePlugin` validates:
- `features` keys are `<id>` or `<id>.<name>`, declared once, with non-empty labels;
- a nav `feature` is declared (or is `<id>`).

`composePlugins`:
- adds the implicit `<id>` master when the plugin does not declare one;
- applies `featureDefaults`, refusing an unknown key;
- claims each key once.

**The wrapper** (`gate.ts`, in full apart from the nav and email bodies):

```ts
// Enforcement of runtime switches (decision 0003 §6): the composition root wraps every contribution
// once, so a plugin never checks by hand. Off means refused, hidden, skipped or not sent; never deleted.
import { FeatureDisabledError, type EmailPort, type FeaturesPort, type Id, type LoggerPort, type PluginRepoFactories } from "@jairus/domain"
import type { Composition } from "./plugin"

/** The organization a payload concerns: the top-level orgId convention for emails, jobs and events. */
export const orgOf = (payload: unknown): Id | null =>
  typeof payload === "object" && payload !== null && typeof (payload as { orgId?: unknown }).orgId === "string" ? (payload as { orgId: Id }).orgId : null

/** Every method (at any depth) first awaits `check`. Repositories are objects of async methods. */
function gated<T>(target: T, check: () => Promise<void>): T {
  if (typeof target !== "object" || target === null) return target
  return new Proxy(target, {
    get(object, property, receiver) {
      const value: unknown = Reflect.get(object, property, receiver)
      if (typeof value === "function") {
        return async (...args: unknown[]) => {
          await check()
          return (value as (...a: unknown[]) => unknown).apply(object, args)
        }
      }
      return typeof value === "object" && value !== null ? gated(value, check) : value
    },
  })
}

export function gatePlugins(composition: Composition, features: FeaturesPort, logger?: LoggerPort): GatedPlugins {
  const repos: PluginRepoFactories = Object.fromEntries(
    Object.entries(composition.repos).map(([id, make]) => [
      id,
      (sql, scope) => {
        const repositories = make(sql, scope)
        // Staff tooling (app_admin) still reads a switched-off feature's data.
        if (scope.privileged) return repositories
        let allowed: Promise<boolean> | undefined
        return gated(repositories, async () => {
          allowed ??= features.isEnabled(id, { orgId: scope.orgId })
          if (!(await allowed)) throw new FeatureDisabledError()
        })
      },
    ]),
  )
  const pluginOf = (name: string) => composition.plugins.find((id) => name.startsWith(`${id}.`))
  return {
    repos,
    email: (port) => ({
      async send(message) {
        const id = pluginOf(message.template)
        if (id && !(await features.isEnabled(id, { orgId: orgOf(message.data) }))) {
          logger?.info("email skipped: feature off", { plugin: id, template: message.template })
          return
        }
        await port.send(message)
      },
    }),
    nav: async (app, { orgId }) => {
      const items = composition.nav[app]
      const on = await Promise.all(items.map((item) => features.isEnabled(item.feature ?? item.plugin, { orgId })))
      return items.filter((_, i) => on[i]) as Composition["nav"][typeof app]
    },
  }
}
```

In `bindPlugins`:
- before a plugin's job or subscriber runs, it evaluates
  `await allowed(m.id, orgOf(payload))`, where
  `allowed = (id, orgId) => (services().features ?? defaultsOnly(composition)).isEnabled(id, { orgId })`;
- off → `logger.info("job skipped: feature off" | "event skipped: feature off", { plugin, name })`,
  and it returns normally (no retry);
- a rejected check is reported like a handler failure;
- `contextOf` throws `PluginError` when `services().db.rlsBound !== true`.

**Tests:**
- `gate.test.ts`, `describe("a switched-off feature")`:
  - `"refuses every surface"`: with the plugin `invoicing` off for org A only (an exception):
    - a repository method in A → FeatureDisabledError, and in B it runs;
    - its nav item is hidden in A and shown in B;
    - `email.send` of `invoicing.reminder` with `data.orgId = A` is not sent, and B's is;
    - the bound job and the subscriber with payload `orgId = A` do not run, and B's do;
    - the core email passes through.
  - `"a finer switch hides only its nav item and leaves the plugin's repos on"`.
  - `"the admin scope is not gated"`: `privileged: true` → the method runs while the plugin is off.
  - `"globally off beats an exception on every surface"`: a fake `FeaturesPort` built with
    `makeFeatures` over `featureState` from `fakeDb`.
  - `"unknown keys fail closed"`: a nav item whose `feature` is undeclared → `definePlugin` throws;
    `features.isEnabled` for a key outside the composition → false, so the item is hidden.
  - `"the check runs once per transaction"`: two repository calls → one `isEnabled`.
  - `"without services.features, the declared defaults apply"`: a plugin switch with default false
    → its job is skipped.
- `plugin.test.ts`:
  - `"features: namespaced, declared once, labelled; the master is implicit"`;
  - `"composePlugins applies featureDefaults and refuses an unknown key"`;
  - `"bindPlugins refuses a services.db that is not RLS-bound"`.
- `guards.test.ts`:
  - `"requireFeature refuses a switched-off feature for the verified active organization"`:
    FeatureDisabledError. A non-member's cookie → ForbiddenError, before any feature read.
  - `"checkFeature answers false for off and unknown keys, and never throws"`.
  - `"the admin app checks the global switch"` (`orgId: null`).
  - `"requireFeature without features configured throws"`.
- `branding.test.ts`: `"features.defaults: well-formed keys of a core namespace or an enabled plugin"`.

**Steps:**
- [ ] Write the tests and record the red run.
- [ ] Implement them. Update the plugin-kit README (recipe step: `features`, `gatePlugins`, the
  `orgId` convention, the admin port takes ungated `composition.repos`), the guards README (Public
  API, Rules), the branding README, and `plugins/README.md`.
- [ ] Write the changeset. Run the common checks for plugin-kit, guards and branding and their
  dependents, then stage.

### Task 32: Register and gate

**Security/DB:** no.

**Files:** `dev-tools/decisions/open-items.md`, `dev-tools/decisions/0003-extension-model.md`, and
whatever `pnpm docs:open-items` and `pnpm docs:map` regenerate.

- [ ] **Step 1: DB-MIGRATE and DB-TEST, if Task 29 could not run them.** Expect `verify-rls: ok`
  and PASS. If the credentials are missing, stop and ask for them: G6 does not close without both.
- [ ] **Step 2: The register.**
  - *Decision implementation progress*: the 0003 "Step 7: runtime feature control" row's *Status*
    becomes **"Done (2026-10-18): switches, `FeaturesPort`, tables, enforcement, permissions, staff
    use cases; the Features page is built in the admin stage"**.
  - Add a *Deferred* row: the admin Features page (uses `listFeatures`, `setFeature`,
    `setOrgFeature`), for the admin stage.
  - `0003-extension-model.md`:
    - the G6 cell starts with "(closed)";
    - §6 notes the decided precedence (globally off wins over an exception);
    - §6 notes the two tables, and that the core switches are `org.invitations` and
      `billing.self-serve` (`auth.google-sign-in` stays a build-time policy).
- [ ] **Step 3: Closed log.** One row, dated `2026-10-18`:

| Item | How it was proven |
|---|---|
| G6 (decision 0003 §6, step 7): runtime feature control. The core and each plugin declare switches (`CORE_FEATURES`, `definePlugin({ features })`, an implicit `<id>` master); `FeaturesPort.isEnabled(key, { orgId })` combines installed → switched on → available (plan or per-organization exception), unknown keys off and globally off beating any exception; `app.feature_switch` (catalog) and `app.feature_org_override` (business, RLS forced) in migration `0003_feature_switches`, written only through app_admin; read once per request (no TTL); enforced by the guards (`requireFeature`), four core use cases, and `gatePlugins` (repositories via the new factory scope, nav, emails) and `bindPlugins` (jobs, subscribers, by the `orgId` convention); staff use cases behind `features:read` / `features:write`, each audited in the same admin transaction. Also: `RlsDbPort` brand (the admin port cannot reach plugins); `features` and `feature` reserved ids | domain precedence table test; application tests (a member cannot toggle, unknown keys fail closed, an exception cannot enable a globally-off feature, audit atomicity, one load per request); plugin-kit `gate.test.ts` "refuses every surface"; guards tests; built-types (admin port refused); `test:db` (staff write, a member cannot toggle, the store reads one organization, cascade, factory scope); `verify-rls` ok (classes, forced RLS, exact matrix, read-only and cross-organization checks) |

- [ ] **Step 4: Regenerate, stage, gate.**

```bash
pnpm docs:open-items
pnpm docs:map
git add -A -- . ':!.env.example'
UI_BROWSER_CHANNEL=msedge pnpm gate
```

Expected: `gate:core` and `gate:dev` pass (architecture, API reports, builds, ≥ 90% coverage in every
package, repo map and register up to date, design review).

---

## Sub-plan 1f — Test doubles, port conformance suites, labelled actions (done 2026-10-18)

**Status:** Done (2026-10-18). Part 1 (Tasks 33–35) and part 2 (Task 36, D-5: labelled primary actions in
`@jairus/ui`) are done.

**Why:** H-9 says `@jairus/testing` lacks doubles for five ports and that a fake ignores its filter.
Decision 0003 step 4 asks for one behavioural suite per port, so a provider a product writes (another
email vendor, another database) proves itself against the same tests as the core's own. A suite run
against both the fake and the real provider also proves the fake is faithful.

**What the code shows (verified 2026-10-18, after 1e):**
- **H-9 is still accurate.** No fake for `AuthPort`, `RateLimitPort`, `TracerPort`, `LoggerPort` or
  `ErrorReporterPort` (README *Coverage of the ports*); `AuditRepo.listRecent(limit)` ignores
  `filter`, while `db-postgres` filters on `action`, `actorKind`, `orgId`, `from` (inclusive) and
  `to` (exclusive). The 1b–1e changes to the fakes (feature state, events, plugin scopes) left these
  untouched.
- **Fidelity gaps the suites expose** (fake vs real provider):
  - `fakeEmail` accepts any template; `@jairus/email-resend` refuses an id with no template.
  - `fakeJobs` accepts any job name; `@jairus/jobs-inline` refuses a name with no handler.
  - `fakeBilling.parseWebhook` throws a plain `Error` for an unknown body; the port says a bad
    signature is a `ValidationError` (answered 400), which `billing-stripe` throws.
  - `fakeEmail` and `fakeBilling` cannot simulate an outage; the real ones turn one into
    `UnavailableError`.
- **Boundaries allow the suites in `@jairus/testing`:** every provider may devDepend on it
  (`TEST_AND_TOOLING`), and its lint layer bans only vendors, plugins and other `@jairus/*`.
  `vitest` is neither, so the suites import it; it is a peer dependency, and the suites sit on their
  own entry point (`@jairus/testing/conformance`) so the fakes never load it.
- **The flaky test** (`packages/ui/src/components/components.test.tsx`, ConfirmDialog): `finish()`
  resolves `onConfirm` outside `act`, so `setOpen(false)` after the `await` is left to React's
  scheduler, and `waitFor` polls it against a 1 s wall clock. Under load the scheduler can miss it.

**Design:**
- **New fakes** (`fakes.ts`, *Providers*), each recording what it was asked:
  - `fakeAuth(fake?)`: accounts (email → identity and password), one session, `failNext(reason)`,
    `outage()`. Sign-up writes the `directory` (the auth service's user table). Emails compare
    through `normalizeEmail`. In an outage `getIdentity` throws `UnavailableError`, `signOut`
    resolves, and every other call returns `err("unavailable")`, as `auth-neon` does.
  - `fakeRateLimit(clock?)`: a fixed window per key over the `Clock`, through `assertRateLimitRequest`.
  - `fakeTracer()`: spans `{ name, attrs, error }`, nested; rethrows.
  - `fakeLogger()`: lines `{ level, message, attrs }`; email-like values are recorded `[redacted]`.
  - `fakeErrorReporter()`: records only what counts as a failure (an outage, or anything not a
    `DomainError`), as `errors-sentry` does.
- **Fidelity fixes:** `listRecent` filters and orders as the real one; `fakeEmail(fake?, { templates })`
  and `fakeJobs(fake?, { jobs })` refuse an unknown id (the core's plus the contributed ones);
  `fakeBilling.parseWebhook` throws `ValidationError`; `failNext(error)` on `fakeEmail` and
  `fakeBilling`.
- **Conformance suites** (`src/conformance/*.ts`, entry `@jairus/testing/conformance`): one function
  per port, `<port>Conformance(name, setup)`. `setup()` builds a fresh harness per test: the port
  plus the few levers and observations the suite needs, each documented. The suite states only what
  the port's contract says; vendor wording stays in the provider's harness.

| Suite | Harness (beyond `port`) | Behaviours |
|---|---|---|
| `emailPortConformance` | `delivered()`, `outage()` | every core template sends; recipient and idempotency key reach the service; an unknown template is refused, nothing delivered; an outage rejects with `UnavailableError` or `TimeoutError` |
| `jobsPortConformance` | `settle()` → delivered jobs | each job is delivered with its payload; a repeated key once; jobs without a key each time; an unknown job is refused |
| `rateLimitPortConformance` | `advance(ms)` | `limit` hits then refused with `retryAfterSec ≥ 1`; keys independent; a new window after `windowSec`; an email key or bad rule is a `ValidationError` |
| `tracerPortConformance` | `spans()` → names | returns the value; rethrows the same error; `set` and `annotate` accept attributes, also outside a span; nested spans |
| `loggerPortConformance` | `output()` → text | each level writes its message; null and undefined attributes are accepted; an email address is never written |
| `errorReporterPortConformance` | `reported()` → count | never throws (any value, any context); expected domain failures are not reported; outages and unknown errors are |
| `billingPortConformance` | `signed(id)`, `noLiveSubscription()`, `outage()` | customer id and https URLs; cancel at period end true, false with no live subscription; delete twice; a signed event parses with its id; a bad signature is a `ValidationError`; an outage is `UnavailableError` |
| `authPortConformance` | `account(identity, password)`, `refuseNext(reason)`, `outage()` | signed out → null; sign-in, then the identity; wrong password → `invalid-credentials`; sign-out; sign-up, and `email-taken`; each refusal reason maps to itself; a reset for an unknown email is answered alike; an outage → `UnavailableError` / `unavailable` |
| `authAdminPortConformance` | `refuseNext(reason)`, `outage()` | `createUser` returns an id; refusals and outages are values, never throws |
| `repositoryConformance` | `db`, `admin`, `users` (two existing accounts), `unique` | rollback on throw; owner on create, soft delete and restore; `withOrg` refuses a non-member; `ensureMember` once; the billing ledger once; `listRecent` order, limit and every filter |

- **Who runs them:** `@jairus/testing` against its fakes (`conformance.test.ts`); each provider in a
  `*.conformance.test.ts` with its SDK mocked as its own tests already do; `db-postgres` in
  `conformance.db.test.ts` (fixture users as in `ports.db.test.ts`), so it runs under `test:db`.
  Observability and errors only where the provider implements the port: `observability-otel`
  (tracer, logger), `errors-sentry` (reporter).
- **Not in a suite:** `FeaturesPort` (its precedence is `makeFeatures`, tested in application),
  `EventsPort` (only plugin-kit implements it), the RLS policies (`verify-rls`).

### Task 33: H-9, the missing test doubles and the fidelity fixes

**Files:** `packages/testing/src/fakes.ts`, `fakes.test.ts`, `repos.test.ts`, `README.md`;
`packages/plugin-kit/src/gate.test.ts` (passes its plugin template to `fakeEmail`);
`.changeset/testing-doubles.md`.

- [ ] Red: tests for `listRecent` (order, limit, each filter, `from` inclusive, `to` exclusive), the
  five new fakes, the unknown template and job, `ValidationError` from `parseWebhook`, `failNext`.
- [ ] Green: the fakes and fixes above. Run `@jairus/application` and `@jairus/plugin-kit` tests.

### Task 34: The conformance suites (0003 step 4)

**Files:** create `packages/testing/src/conformance/{index,email,jobs,rate-limit,observability,errors,billing,auth,repositories}.ts`
and `packages/testing/src/conformance.test.ts`; `packages/testing/package.json` (entry
`./conformance`, `vitest` peer); create in each provider `src/<port>.conformance.test.ts`
(`email-resend`, `jobs-inline`, `rate-limit-memory`, `observability-otel`, `errors-sentry`,
`billing-stripe`, `auth-neon`) and `db-postgres/src/conformance.db.test.ts`; add `@jairus/testing`
as a devDependency of each; every touched README (*Public API*, *How to extend*: "Prove a new
provider", *Testing*); `.changeset/port-conformance-suites.md`.

- [ ] Red: `conformance.test.ts` runs every suite against the fakes before Task 33's fixes land
  (the unknown template, job and webhook cases fail).
- [ ] Each provider's conformance file builds its harness over the stand-in its tests already use
  (`emailOn` with a client stand-in; `billingOn` with resources mocked and the real signer;
  a stateful `createNeonAuth` stand-in; the in-memory OpenTelemetry exporter; an injected clock).
- [ ] Recipe in `packages/testing/README.md` and `packages/infra/README.md`: a new provider adds
  `@jairus/testing` as a devDependency, writes `setup()` over its SDK stand-in, and calls the suite.

### Task 35: The flaky ConfirmDialog test, and the register

**Files:** `packages/ui/src/components/components.test.tsx`; `dev-tools/decisions/open-items.md`;
`dev-tools/decisions/0003-extension-model.md`.

- [ ] Resolve `onConfirm` inside `await act(async () => finish())`, so React applies the close
  before the assertion, which becomes synchronous (no wall-clock polling). Prove it with the file
  run repeatedly in parallel with other package tests.
- [ ] Register: H-9 Done; the 0003 steps 1–4 row: suites done; a closed-log row each.

### Acceptance tests

- `listRecent(2, { action })` returns the two newest of that action; `from` = a row's time includes
  it, `to` = the same time excludes it (fake and Postgres, through `repositoryConformance`).
- Every suite passes against the fakes and against its provider; a fake made to accept an unknown
  template fails the email suite.
- The ConfirmDialog test passes 20 runs under parallel load.

### Commands

```bash
pnpm turbo run test lint type-check --filter=@jairus/testing... --filter=@jairus/ui... \
  --filter=@jairus/email-resend --filter=@jairus/jobs-inline --filter=@jairus/rate-limit-memory \
  --filter=@jairus/observability-otel --filter=@jairus/errors-sentry --filter=@jairus/billing-stripe \
  --filter=@jairus/auth-neon --filter=@jairus/db-postgres
cd packages/infra/db-postgres && set -a && . ../../../apps/cli/.env.local && set +a && pnpm test:db
pnpm build:packages && git add -A -- . ':!.env.example' && pnpm api:check
pnpm check:architecture && pnpm docs:open-items && pnpm docs:map
git add -A -- . ':!.env.example'
```

The full browser gate runs once, at the end of 1f, by the controller.

### Task 36 (part 2): D-5, labelled primary actions in `@jairus/ui`

Done (2026-10-18): the lint rule, `IconButton` `showLabel`, `PageHeader` and `ChangePasswordForm`; see D-5 in the register.
