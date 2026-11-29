# Phase A — integration skeleton and smoke test: implementation plan

> **Status:** planned (2026-10-21). Sits between stage 2 (`apps/cli`, done) and stage 3 (portal).
> One pass: plan, then build. Strict review only for the tasks marked **Security: yes** or **DB: yes**
> (speed over ceremony).

**Goal:** before the full screens, prove that every package integration, reference and hook works
end to end as the architecture designs it, and surface loopholes and limitations early. Portal and
admin get their real wiring (composition roots, instrumentation, proxy, guards) and **one thin real
flow per integration**; no full screen is built. A smoke command (`pnpm smoke`) runs the real apps
against a throwaway child of the Neon dev branch and writes a findings report; every gap becomes a
register row. Stages 3 and 4 build the full portal and admin screens on this skeleton.

**May close (only when the smoke run proves it, decided in A9):** `plugin-kit-4484` (composition in
the apps), `plugin-kit-8fb0` (nav icon resolver), `guards-7dda` (wiring), `jobs-inline-2981`
(`after()`), `rate-limit-memory-9a47`, `errors-sentry-8f66` (`onRequestError`), `email-resend-fe71`
(brand accent), `branding-e50b` and H-12 (logos part), V-5 (`recordUserAudit` on the real `dbPort`).
**Narrowed, not closed:** `auth-neon-78d5`, `auth-neon-bd4a`, `guards-fdc1`, `cli-2995`, `admin-89c2`
(global switches only), `portal-1592`, `admin-1592`, `portal-a45b`, `admin-e20f`.
**Stays open:** H-18 and `auth-neon-7885`/`ui-9388` (no `AuthPort.verifyEmail` yet), H-20, H-21,
`portal-bce1`, `portal-c20f`, everything in stage 5.

## User decisions (2026-10-21) — these override the text below

- **Temporary Neon branches: approved.** Each smoke run creates a child of the dev branch and always deletes it (D-A2/D-A3 as written). The user provides `NEON_API_KEY`, `NEON_PROJECT_ID` and `SMOKE_PARENT_BRANCH` in the git-ignored `dev-tools/smoke/.env.local`.
- **D-A5 (development email outbox) is DROPPED.** Email is validated by the user at the end (stage 5). Do not build `devOutbox` or `.dev-mail/`; keep `devLogOnly` as it is. Every check that needs an emailed link or code (the reset link flow in I-7, invite-accept through the email link in I-10, the plugin email in I-15) is reported **blocked: email validated at the end (user decision)**; the rest of each check still runs. S-1 stays as a register row for stage 5.
- Focus of Phase A: architecture, package integrations and (in phase C) version bumps.

## Constraints (binding; from `.superpowers/sdd/stage-2/rules.md`, CONTRIBUTING.md, the READMEs)

- Read CONTRIBUTING.md, AGENTS.md and the README of every folder a task touches; follow *Where things
  go*, *Boundaries*, *How to extend*. TDD: the failing test first, red run recorded.
- Lint is the boundary (D-10): never `eslint-disable`, never weaken a test. Every import declared.
- Vendor SDKs only in `packages/infra/<provider>`; the apps import providers only in wiring files
  (`src/server/**`, `src/instrumentation.ts`, `src/proxy.ts`). Pages, layouts and `_components/`
  import from `@/server/composition` only `…ReadPort` names. `@jairus/guards` only in
  `src/server/guards.ts`. `process.env` only in wiring files.
- Core package changes (A1 only) carry a changeset; coverage stays ≥ 90% per package; READMEs stay
  true (header count and coverage, *Where things go* ✓ marks, *Public API*, *Deferred*).
- No secret is printed, echoed, logged or written to a tracked file. The smoke harness redacts every
  value it loaded from an env file in everything it writes.
- Never open a database connection while a transaction holds another (pool deadlock): switches are
  asked before transactions (`gatePlugins` does it), never inside.
- The shipped template carries **no demo product code** (D-4, D-11): the fixture plugin lives in
  `dev-tools/smoke/` and exists only inside the smoke's throwaway workspace.
- Git: stage with `git add -A -- . ':!.env.example'`; do not commit or push (the controller commits
  locally after each green task). `.env.example` changes go to the controller as text.
- Each task ends gate-green on its own: `pnpm turbo run test lint type-check --force --filter=<pkg>...`
  for what it touched, `pnpm --filter <app> lint type-check build` for an app, then
  `pnpm docs:open-items` and `pnpm docs:map`. A9 runs the full `pnpm gate`.

## Decisions

### D-A1. Where the fixture plugin lives: smoke-only, outside the shipped template

- **Source:** `dev-tools/smoke/fixture/plugin/` (an `@product/plugin-smoke` package that is **not** a
  workspace package of the starter: the workspace glob `dev-tools/*` is one level deep). It is removed
  with `dev-tools/` before production (D-8) and never reaches a product (D-4, D-11).
- **Where it runs:** each smoke run builds a **throwaway workspace** outside the repository
  (`<os tmp>/jairus-smoke/ws`): a copy of the tracked and untracked-but-not-ignored files
  (`git ls-files -co --exclude-standard`), **without `dev-tools/`** (so the run also proves the
  template works without it), plus an **overlay**:
  1. `fixture/plugin/` → `ws/plugins/smoke/`;
  2. whole-file replacements: `apps/{portal,admin}/src/server/plugins.ts`, `apps/cli/src/plugins.ts`
     (the plugin lists, see A1/A2), `branding/src/features.ts` (`plugins: ["smoke"]`);
  3. route files added: `apps/portal/src/app/(workspace)/notes/{page.tsx,actions.ts}` (the plugin
     page) and `apps/portal/src/app/(workspace)/smoke-boom/page.tsx` (throws, for `onRequestError`);
  4. structured edits, each asserting exactly one match or failing the run: `"@product/plugin-smoke":
     "workspace:*"` added to the three apps' `package.json`; `requireEmailVerification: true` →
     `false` in `branding/src/policies.ts` (see D-A4);
  5. generated `.env.local` files (D-A3), then `pnpm install --no-frozen-lockfile --prefer-offline`.
- **Why not `plugins/notes` in the template:** D-4/D-11 forbid demo product code; a sample plugin is
  what `jairus-plugin` generates in `jairus-sandbox`. **Why not a workspace package under
  `dev-tools/`:** the apps would have to declare it, so the template would not install without
  `dev-tools/`. The overlay also exercises the real "add a plugin" recipe (the edits a product makes),
  and every edit it needs is itself evidence (S-2 below).

### D-A2. One throwaway Neon branch per run, a child of the dev branch

The smoke creates `smoke-<yyyymmdd-hhmmss>` from the dev branch through the Neon API, derives its
connection strings and auth URL exactly as `.github/workflows/db.yml` does, runs `db:setup` and
`auth:setup` on it, and **always deletes it** (also on Ctrl-C; `--keep-branch` keeps it for
debugging). Reasons: the fixture plugin's table would stay on the dev branch and make every later
`db:verify-rls` without the plugin fail ("every table in app is classified"); `auth:setup` changes
the branch's auth settings and creates the first admin, which stage 2 kept off the dev branch; runs
cannot pollute each other. The parent must not be production (`main`/`production` refused, as in
`db.yml`).

### D-A3. Credentials and environment files (names only; values never printed)

| File | Names | Who writes it |
|---|---|---|
| `apps/portal/.env.local` | `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `AUTH_APP=portal`, `APP_URL=http://localhost:3001`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_BASIC`, `STRIPE_PRICE_PRO`, optional `RESEND_API_KEY`, `EMAIL_FROM`, `OBSERVABILITY_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, and each enabled plugin's `<ID>_<NAME>` | you (local dev) |
| `apps/admin/.env.local` | `DATABASE_URL`, `DATABASE_URL_ADMIN`, `NEON_AUTH_BASE_URL`, its own `NEON_AUTH_COOKIE_SECRET`, `AUTH_APP=admin`, `APP_URL=http://localhost:3002`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_*`, the optional email, observability and error names, plugin variables; `CRON_SECRET` when the cron route lands (stage 4) | you |
| `apps/cli/.env.local` | unchanged: `DATABASE_URL`, `DATABASE_URL_ADMIN`, `DATABASE_URL_OWNER`, `APP_USER_PASSWORD`, `APP_ADMIN_PASSWORD` (+ `TARGET_ENV` per command) | you |
| `dev-tools/smoke/.env.local` | **required:** `NEON_API_KEY`, `NEON_PROJECT_ID`, `SMOKE_PARENT_BRANCH` (the dev branch id); **optional:** `SMOKE_PUBLIC_URL` (an https tunnel to `http://localhost:3001`, e.g. `cloudflared tunnel --url http://localhost:3001`) | you |

The smoke reads `APP_USER_PASSWORD`/`APP_ADMIN_PASSWORD` from `apps/cli/.env.local` and, if present,
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_BASIC`, `STRIPE_PRICE_PRO` from `apps/portal/.env.local`; the
process environment wins (CI). It **generates** per run: both cookie secrets, a `whsec_smoke_…`
webhook secret (it signs Stripe events itself), the first admin's email and password, member
emails (`@verify.test`), `SMOKE_GREETING`. It writes the workspace's `apps/{portal,admin,cli}/.env.local`
(ignored by git, outside the repo). `NEON_API_KEY` is kept out of `apps/cli/.env.local` so nobody
runs `auth:setup` against the dev branch by accident.

**Missing credentials degrade, never pass:**

| Missing | Effect |
|---|---|
| `NEON_API_KEY` / `NEON_PROJECT_ID` / `SMOKE_PARENT_BRANCH` | the run stops before any step; every check is **blocked** ("no Neon API credentials"); exit 1 |
| Stripe test key or price ids | placeholders that pass the env schema (`sk_test_smoke_unset`, `price_smoke_unset`) let the apps boot; checkout and the applied-event checks are **blocked** ("no Stripe test key"); the signature checks still run (they are local HMAC) |
| `SMOKE_PUBLIC_URL` | Neon webhooks stay off; the live auth-webhook, forgot/reset-by-email checks are **blocked** ("needs a public https URL") |
| `RESEND_API_KEY` | not used by the smoke (development mails go to the dev outbox, D-A5); real delivery is stage 5 (`email-resend-94f3`), reported **blocked** |
| `SENTRY_DSN`, OTLP endpoint | errors and traces are checked in the structured log only; delivery is **blocked** (stage 5) |

A blocked check is a Playwright `test.skip(cond, "blocked: <reason>")` taken **before** any action;
the reporter counts it as blocked, never as pass.

### D-A4. Smoke profile deviations (printed in the report header)

`requireEmailVerification: false` on the throwaway branch: the core has no `AuthPort.verifyEmail`
(`auth-neon-7885`) and a code Neon emails to `@verify.test` is unreadable. The verify-email check is
reported **blocked** (H-18, `auth-neon-7885`, `ui-9388`); everything else runs with the product's
policies.

### D-A5. Development outbox for emails (security: yes)

`devLogOnly` logs only the template id, so no invitation link, reset link or code is reachable in
development: the invite-and-accept flow cannot complete locally. A1 adds an opt-in **dev outbox** to
`@jairus/email-resend`: with `devLogOnly` and `devOutbox: <dir>`, each rendered message
(`to`, `template`, `subject`, `text`, `sentAt`) is written to `<dir>/<sha256(idempotencyKey)>.json`
(one file per key: idempotent). The composition roots pass it only when
`NODE_ENV === "development"` and `RESEND_API_KEY` is unset; `.dev-mail/` is git-ignored. The secrets
written are development-branch secrets on the developer's own disk. **Your veto applies** (open
question 2).

### D-A6. Ports, hosts and run modes

Portal `http://localhost:3001`, admin `http://localhost:3002` (both `next dev`, existing scripts).
The apps run in development mode in the smoke (production mode needs real email; register row).
Playwright uses one browser context per person (separate cookie jars); one extra check signs into
both apps in **one** context to detect a session-cookie collision on `localhost` (cookies ignore
ports; the SDK owns the cookie names).

### D-A7. How it runs

- **Locally:** fill `dev-tools/smoke/.env.local`, free ports 3001 and 3002, then `pnpm smoke`
  (`--keep-branch`, `--keep-workspace`, `--only <group>`, `--strict` makes blocked fail). Exit 0 when
  no check failed; 1 otherwise. Output: `dev-tools/smoke/findings.md` (tracked, overwritten each run:
  date, commit, mode, deviations, one row per check) and `dev-tools/smoke/.runs/<stamp>/`
  (git-ignored: `findings.json`, redacted app logs, Playwright traces).
- **In CI:** `.github/workflows/smoke.yml`, `workflow_dispatch` and a nightly schedule (no pull
  request trigger: a run costs a branch and minutes). Environment `smoke`: secrets `NEON_API_KEY`,
  `NEON_PROJECT_ID`, `APP_USER_PASSWORD`, `APP_ADMIN_PASSWORD`, optional `STRIPE_SECRET_KEY`,
  `STRIPE_PRICE_BASIC`, `STRIPE_PRICE_PRO`; variable `SMOKE_PARENT_BRANCH`. Uploads `.runs/` and
  `findings.md`; a last `if: always()` step deletes `smoke-${{ github.run_id }}` by name. Dormant
  until the remote exists (A-2): its first run is a register verification.

## Integration matrix (what the smoke proves)

| ID | Integration | Thin real flow and check | Live credential |
|---|---|---|---|
| I-1 | Boot: `assertEnv` (core + plugin vars, price ids), OTel and Sentry registration, `onRequestError` | both apps answer; a missing variable fails boot (workspace started once with one variable removed); `/smoke-boom` logs `unexpected error` with the route | Neon API |
| I-2 | `proxy.ts` session middleware | signed-out `/dashboard` → `/sign-in`; public pages and webhooks not intercepted; a revoked session is cleared, not crashing | Neon API |
| I-3 | Auth route handler + capabilities | portal `POST /api/auth/sign-up/email` reachable; admin `sign-up/email`, `sign-in/social`, `organization/*` → 404 | Neon API |
| I-4 | Sign-up → profile → personal org | new member lands on `/dashboard` in "<name>'s organization"; profile via `ensureMemberProfile` (no webhook) | Neon API |
| I-5 | Sign-in/out, rate limits | wrong password → `SIGN_IN_FAILED`; repeated → "Too many attempts. Try again in …"; sign-out clears the session | Neon API |
| I-6 | Audience isolation | portal account refused by admin (wrong-password message); staff refused by portal; one-context cookie probe | Neon API |
| I-7 | Password reset | portal and admin `reset-password` with a bogus token → the form's error from the live `AuthPort.resetPassword`; full link flow (both apps) via the outbox **with tunnel** | Neon API (+ public URL) |
| I-8 | Verify email | **blocked**: no `AuthPort.verifyEmail` (H-18, `auth-neon-7885`) | — |
| I-9 | Shell + org switcher | `AppShell` with brand logo, nav, `WorkspaceSwitcher` listing personal org; after I-10 also the inviter's org; switching sets the active org | Neon API |
| I-10 | Members invite → job in `after()` → email → accept | owner invites B; the response returns before the outbox file appears; B signs up, opens the link, accepts, sees the org | Neon API |
| I-11 | Feature switches | admin turns `smoke` off → portal nav loses "Notes", `/notes` shows "switched off", the job is skipped; admin turns `org.invitations` off → invite refused; both restored | Neon API |
| I-12 | Billing checkout | owner's "Upgrade to Basic" → redirect to `checkout.stripe.com`; audit `checkout.started` in admin | Stripe test key + prices |
| I-13 | Stripe webhook | no/bad signature → 400; signed unknown type → 200 `ignored`; subscription created through Stripe's test API then a signed `customer.subscription.created` → `applied`, billing page shows Basic; replay → `duplicate`, one audit row | signature checks: none; applied/duplicate: Stripe test key |
| I-14 | Neon auth webhook | missing headers, malformed, stale, unknown `kid` → 400; live `user.before_create`/`user.created` → profile with `provider` metadata | negative: none; live: public URL |
| I-15 | Plugin, every contribution | migration stream + `verify-rls` (in `db:setup`); role `smoke_viewer` seeded; nav "Notes" for owner/admin only (orgAction); note created under RLS (another org cannot see it); audit `smoke.note_created` listed in admin; job → `smoke.note-created` email in outbox; `org.created` subscriber writes a welcome note containing `SMOKE_GREETING` | Neon API |
| I-16 | Staff action + audit | admin suspends member B → B's next request is signed out; audit row; reinstate; `providerSynced` true (live `AuthAdminPort`) | Neon API |
| I-17 | Admin Features list + toggle | `makeListFeatures` shows core + plugin switches; `makeSetFeature` with reason → audit row | Neon API |
| I-18 | Observability | every app log line is JSON with `level`, `msg`, `time`; no email address or secret in logs; OTel export **blocked** without endpoint | — |
| I-19 | Plugin boundaries on a real plugin | in the workspace: `pnpm --filter @product/plugin-smoke lint type-check test`, apps `lint type-check` with the overlay | — |
| I-20 | `db:setup` with a plugin stream, twice | second run changes nothing; `auth:setup` creates the first admin, second skips | Neon API |

## Known before the run (filed in A9 with the run's findings)

| # | Finding | Proposed change | Stage |
|---|---|---|---|
| S-1 | In development no emailed secret is observable (`devLogOnly` logs the template id only) | dev outbox (D-A5, built in A1) | A |
| S-2 | Adding a plugin edits five places: three plugin lists (portal, admin, cli), three `package.json`, the branding id | one product-zone plugin list consumed by the three roots | 3 |
| S-3 | `readOnlyComposition` covers only `@/server/composition`: a page may import write use cases from any other `@/server/*` module | extend the render-file rule to every `@/server/*` except `guards` and `composition`'s read ports | 3 |
| S-4 | A plugin removed from a product leaves its tables; `db:verify-rls` then fails ("unclassified") | an uninstall path (keep classification of disabled plugins' tables, or a documented drop migration) | 3 |
| S-5 | The application layer has no "my organizations" read (the switcher) | `makeListMyOrganizations` (built in A1) | A |
| S-6 | `@jairus/ui/theme` exposes no accent colour, so emails cannot use the palette | `accentColor(palette)` (built in A1) | A |
| S-7 | The two composition roots duplicate most wiring | decide in stage 4 whether a shared app-wiring helper is worth a package | 4 |
| S-8 | A plugin page cannot be contributed (`plugins-e40f`); the app binds the plugin's API through `src/server/plugins.ts` | page packages with slots (0003 step 5) | 3 |

## Tasks

### A1 — Core prerequisites — Security: yes · DB: no

**Files:** `packages/infra/email-resend/src/{email.ts,dev-outbox.ts}` + tests;
`packages/application/src/tenancy/{organizations.ts,ports.ts}` + tests; `packages/ui/src/themes/brand.ts`
+ test; the three READMEs and changesets; `apps/cli/src/{plugins.ts,index.ts}`; root `.gitignore`
(`.dev-mail/`, `dev-tools/smoke/.runs/`). **Interfaces:**

```ts
// @jairus/email-resend — new option; refused without devLogOnly (throws at construction)
export interface ResendEmailOptions {
  /* …existing… */
  /** Development only, with devLogOnly: each rendered message is also written as
   *  <devOutbox>/<sha256(idempotencyKey)>.json { to, template, subject, text, sentAt }, once per key. */
  devOutbox?: string
}

// @jairus/application/tenancy
export type ListMyOrganizations = (caller: Session) => Promise<Membership[]>
export function makeListMyOrganizations(deps: { read: ReadDbPort }): ListMyOrganizations
//   = (caller) => deps.read.withUser(caller.userId, (r) => r.orgs.listForUser(caller.userId))

// @jairus/ui/theme
/** The palette's primary colour in light mode, as hex: buttons and links in emails. */
export function accentColor(palette: string | BrandSeedInput): string   // formatHex(tokens.light.primary)

// apps/cli/src/plugins.ts (index.ts imports PLUGINS from here; the overlay replaces this file)
export const PLUGINS: readonly PluginManifest[] = []
```

**Acceptance:**
- email-resend: a send writes one file with `to`, `subject`, `text` (the link visible), no `html`;
  the same key twice → one file; `devOutbox` without `devLogOnly` → throws; the log line stays
  "email not sent (devLogOnly)" without recipient or link; the email conformance suite still passes.
- application: returns the caller's memberships oldest first (fake db); `public-api.test.ts` lists
  the new export.
- ui: `accentColor` of every curated palette equals its `primary` token; an unknown id throws; a seed
  works; `@jairus/ui` README *Public API* updated; `email-resend-fe71` text narrowed to "wire it".
- cli: existing tests unchanged and green; README *Where things go* lists `src/plugins.ts`.
- Three changesets (minor; email-resend's option is additive).

**Commands:** `pnpm turbo run test lint type-check --force --filter=@jairus/email-resend... --filter=@jairus/application... --filter=@jairus/ui... --filter=cli`; `pnpm docs:open-items`; `pnpm docs:map`.

### A2 — App foundations, composition roots, instrumentation, proxy, guards — Security: yes · DB: no

**Foundations (both apps):** declare `@jairus/plugin-kit`, `zod`, `lucide-react` in `dependencies`,
move `@jairus/config` to `dependencies`; `next.config.ts` computes `transpilePackages` from the
`@jairus/*` and `@product/*` dependencies in `package.json` (no edit per new plugin); `globals.css`
imports `@jairus/ui/styles.css` only; `layout.tsx` drops Geist and sets the `@jairus/ui` theme
attributes from `@product/branding` (`data-palette`, …; admin never sets `data-mobile`);
`public/brand/logo.svg` and `logo-dark.svg` placeholders (H-12 logos, `branding-e50b`), token-free
SVGs with `currentColor`; vitest (`test` script, node environment) for `src/server/**` and `src/lib/**`.

**Wiring files.** `observability.ts` (`createObservability({ enabled, serviceName: "portal" })`),
`auth.ts` (shared by the composition root and the proxy), `product.ts` (the composed plugins, pure),
`plugins.ts` (the overlay's seam), `composition.ts`, `guards.ts`.

```ts
// apps/portal/src/server/auth.ts — the auth provider, built once; proxy.ts imports it without the
// rest of the composition root.
import { createAuth } from "@jairus/auth-neon"
import { getEnv } from "@jairus/config/env"
import { obs } from "./observability"

const env = getEnv("auth")
export const auth = createAuth({
  baseUrl: env.NEON_AUTH_BASE_URL,
  cookieSecret: env.NEON_AUTH_COOKIE_SECRET,
  sameSite: "lax",          // admin: "strict"
  sessionDataTtl: 300,      // admin: 60
  logger: obs.logger,
})
```

```ts
// apps/portal/src/server/plugins.ts — the product's plugins for this app. The template ships it
// empty; a product lists each @product/plugin-<id> manifest and binds its API here.
import type { PluginManifest, PluginServices } from "@jairus/plugin-kit"

export const PLUGINS: readonly PluginManifest[] = []

/** Each plugin's reads (pages) and use cases (actions), over the composition root's services. */
export function bindPluginApi(_services: () => PluginServices) {
  return { readPort: {}, useCases: {} }
}
```

```ts
// apps/portal/src/server/product.ts — the enabled plugins merged once; pure (no env, no I/O), so
// instrumentation.ts can validate the plugins' variables before anything is built.
import { composePlugins } from "@jairus/plugin-kit"
import { branding } from "@product/branding"
import { PLUGINS } from "./plugins"

export const product = composePlugins(
  PLUGINS,
  branding.features.plugins,
  { roles: branding.roles.map((r) => r.name) },
  { featureDefaults: branding.features.defaults },
)
```

```ts
// apps/portal/src/server/composition.ts — COMPOSITION ROOT. Values are validated at boot
// (instrumentation.ts); during `next build` getEnv returns the raw environment, so nothing here may
// parse a value or reach a network eagerly: every provider is lazy.
import { after } from "next/server"
import { cache } from "react"
import { AUTH_CAPABILITIES, type Clock } from "@jairus/domain"
import {
  makeAcceptInvitation, makeEnsureMemberProfile, makeEnsurePersonalOrg, makeGetMembersOverview,
  makeGetSubscription, makeHandleAuthEvent, makeHandleBillingEvent, makeInviteMember,
  makeListMyOrganizations, makeRequestPasswordReset, makeSendInvitationEmail, makeStartCheckout,
} from "@jairus/application"
import { makeFeatures } from "@jairus/application/features"
import { getEnv, parseContributedEnv, priceIds } from "@jairus/config/env"
import { createWebhookVerifier } from "@jairus/auth-neon/webhook"
import { createStripeBilling } from "@jairus/billing-stripe"
import { createDb } from "@jairus/db-postgres"
import { createSystemDb } from "@jairus/db-postgres/system"
import { createResendEmail } from "@jairus/email-resend"
import { createErrorReporter } from "@jairus/errors-sentry"
import { lazy } from "@jairus/infra-kit"
import { createInlineJobs } from "@jairus/jobs-inline"
import { createMemoryRateLimit } from "@jairus/rate-limit-memory"
import { bindPlugins, gatePlugins, type PluginServices } from "@jairus/plugin-kit"
import { accentColor } from "@jairus/ui/theme"
import { branding } from "@product/branding"
import { auth } from "./auth"
import { obs } from "./observability"
import { bindPluginApi } from "./plugins"
import { product } from "./product"
import { authWebhookRoute, billingWebhookRoute } from "./webhooks"   // A5

const db = getEnv("db")
const authEnv = getEnv("auth")
const mail = getEnv("email")
const origin = String(authEnv.APP_URL).replace(/\/$/, "")
const { logger, tracer } = obs
const clock: Clock = { now: () => new Date() }
const newId = () => crypto.randomUUID()
const perRequest = cache as <A extends unknown[], R>(fn: (...args: A) => R) => (...args: A) => R

export const reporter = createErrorReporter({ logger })
export const absoluteUrl = (path: string) => `${origin}${path}`

// Database: RLS-bound ports, gated by the plugins' switches (asked before each transaction).
const database = createDb({ url: db.DATABASE_URL, pluginRepos: product.repos })
const features = makeFeatures({
  store: database.featureState, features: product.features, plans: branding.plans,
  defaultPlanId: branding.defaultPlanId, clock, perRequest,
})
const gated = gatePlugins(product, features, logger)
const dbPort = gated.db(database.dbPort)
const readPort = gated.read(database.readPort)
// Verified webhooks only. Plugin repositories stay off the system scope (privilegedPluginRepos unset).
const systemDb = gated.system(createSystemDb({ url: db.DATABASE_URL }).systemDbPort)

// Email: Resend, or in development without a key the log plus the dev outbox (D-A5).
const devMail = process.env.NODE_ENV === "development" && !mail.RESEND_API_KEY
const brand = branding.brand
const email = gated.email(
  createResendEmail({
    apiKey: mail.RESEND_API_KEY,
    from: mail.EMAIL_FROM ?? `${brand.name} <onboarding@resend.dev>`,
    brand: {
      name: brand.name,
      logoUrl: absoluteUrl(brand.logo.light),
      accentColor: accentColor(brand.palette === "custom" ? brand.seed! : brand.palette),
      supportEmail: brand.supportEmail,
      termsUrl: absoluteUrl(brand.legal.terms),
      privacyUrl: absoluteUrl(brand.legal.privacy),
    },
    logger,
    devLogOnly: devMail,
    devOutbox: devMail ? ".dev-mail" : undefined,
    templates: product.emails,
  }),
)

// Jobs after the response; plugin jobs and subscribers read the services when they run.
const bound = bindPlugins(product, () => services, parseContributedEnv(product.env))
const jobs = createInlineJobs({
  defer: after,
  handlers: { "email.invitation": makeSendInvitationEmail({ email, features, logger }) },
  contributed: bound.jobs,
  reporter,
  logger,
})
const services: PluginServices = { db: dbPort, read: readPort, email, jobs, events: bound.events, clock, logger, reporter, tracer, features }

// Billing: plan id → price id from the plans' priceEnv names (checked at boot in instrumentation.ts).
const priceEnv = branding.plans.flatMap((p) => (p.priceEnv ? [[p.id, p.priceEnv] as const] : []))
const prices = lazy(() => {
  const ids = priceIds(priceEnv.map(([, name]) => name))
  return Object.fromEntries(priceEnv.map(([plan, name]) => [plan, ids[name]]))
})
const billing = lazy(() =>
  obs.instrumentPort("billing", createStripeBilling({
    secretKey: getEnv("billing").STRIPE_SECRET_KEY,
    webhookSecret: getEnv("billingWebhook").STRIPE_WEBHOOK_SECRET,
    prices: prices(),
  })),
)

// Auth.
export const authPort = obs.instrumentPort("auth", auth.authPort)
export const authRoutes = auth.routeHandler(AUTH_CAPABILITIES.portal)
export const requestPasswordReset = makeRequestPasswordReset({ auth: authPort })

// Reads for pages (…ReadPort only, lint).
export const orgReadPort = { mine: makeListMyOrganizations({ read: readPort }) }
export const membersReadPort = { overview: makeGetMembersOverview({ read: readPort }) }
export const billingReadPort = { subscription: makeGetSubscription({ read: readPort, clock }), plans: branding.plans }
export const navReadPort = { items: (orgId: string) => gated.nav("portal", { orgId }) }
const pluginApi = bindPluginApi(() => services)
export const pluginReadPort = pluginApi.readPort

// Use cases for actions.
export const ensurePersonalOrg = makeEnsurePersonalOrg({ db: dbPort, newId, events: bound.events })
export const inviteMember = makeInviteMember({ db: dbPort, jobs, clock, policy: branding.policies.organization, features })
export const acceptInvitation = makeAcceptInvitation({ db: dbPort, events: bound.events, features })
export const startCheckout: ReturnType<typeof makeStartCheckout> = (...args) =>
  makeStartCheckout({ db: dbPort, billing: billing(), catalog: { priceIds: prices() }, newId, features })(...args)
export const pluginUseCases = pluginApi.useCases

// Webhooks (A5): raw body → verify → use case → 2xx.
const verifyAuthWebhook = lazy(() => createWebhookVerifier({ baseUrl: authEnv.NEON_AUTH_BASE_URL }))
export const neonAuthWebhook = authWebhookRoute({
  verify: (raw, headers) => verifyAuthWebhook()(raw, headers),
  handle: makeHandleAuthEvent({ system: systemDb, email, policy: branding.policies.signUp }),
  reporter,
})
export const stripeWebhook = billingWebhookRoute({
  parse: (raw, signature) => billing().parseWebhook(raw, signature),
  handle: makeHandleBillingEvent({ system: systemDb, tracer }),
  reporter,
})

// The guards' dependencies; @jairus/guards itself is imported only by guards.ts.
export const guardDeps = {
  auth: authPort,
  read: readPort,
  db: dbPort,
  ensureMemberProfile: makeEnsureMemberProfile({ db: dbPort }),
  catalog: database.catalogReadPort,
  rateLimit: createMemoryRateLimit(),
  orgActions: product.orgActions,
  features,
  perRequest,
}
```

```ts
// apps/portal/src/server/guards.ts — the only importer of @jairus/guards.
import { cookies } from "next/headers"
import { createGuards } from "@jairus/guards"
import { guardDeps } from "./composition"

export const ORG_COOKIE = "active_org"
export const guards = createGuards({
  app: "portal",
  ...guardDeps,
  // Membership is verified by requireOrg, never trusted from the cookie.
  activeOrgId: async () => (await cookies()).get(ORG_COOKIE)?.value ?? null,
  actionLimits: { invite: { limit: 20, windowSec: 3600 }, checkout: { limit: 10, windowSec: 3600 }, plugin: { limit: 60, windowSec: 60 } },
})
export const { getSession, requireUser, requireOrg, checkFeature, checkSignIn, admitSignedIn, actionLimit, authLimit } = guards
```

```ts
// apps/portal/src/instrumentation.ts — fails boot on any missing or invalid variable.
import type { Instrumentation } from "next"

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { assertEnv, getEnv, priceIds } = await import("@jairus/config/env")
  const { branding } = await import("@product/branding")
  const { product } = await import("./server/product")
  assertEnv(["db", "auth", "billing", "billingWebhook", "email", "errors", "observability"], process.env, product.env)
  priceIds(branding.plans.flatMap((p) => (p.priceEnv ? [p.priceEnv] : [])))
  const obsEnv = getEnv("observability")
  const { registerObservability } = await import("@jairus/observability-otel")
  await registerObservability({ enabled: obsEnv.OBSERVABILITY_ENABLED === "true", serviceName: obsEnv.OTEL_SERVICE_NAME ?? "portal" })
  const errEnv = getEnv("errors")
  const { registerErrors } = await import("@jairus/errors-sentry")
  await registerErrors({ dsn: errEnv.SENTRY_DSN, environment: errEnv.SENTRY_ENVIRONMENT, release: process.env.VERCEL_GIT_COMMIT_SHA })
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const [{ createRequestErrorHandler }, { reporter }] = await Promise.all([import("@jairus/errors-sentry"), import("./server/composition")])
  await createRequestErrorHandler(reporter)(error, request, context)
}
```

```ts
// apps/portal/src/proxy.ts — MANDATORY: validates, refreshes and clears sessions (decision 0001 F6).
// Authenticates only; the (workspace) layout and every action authorise through @/server/guards.
import { sessionMiddleware } from "@jairus/auth-neon/proxy"
import { auth } from "./server/auth"

export default sessionMiddleware(auth, { loginUrl: "/sign-in" })

// Everything except static files, the auth routes, the webhooks and the public pages. A plugin's
// pages are covered without editing this list.
export const config = {
  matcher: ["/((?!_next/|api/auth/|api/webhooks/|api/stripe/|brand/|favicon\\.ico|robots\\.txt|sign-in|sign-up|forgot-password|reset-password|invite/|$).*)"],
}
```

**Admin differences** (`apps/admin/src/server/*`): `sameSite: "strict"`, `sessionDataTtl: 60`,
`AUTH_CAPABILITIES.admin`; `createGuards({ app: "admin", …, activeOrgId: async () => null })` without
`ensureMemberProfile`; `assertEnv(["db", "dbAdmin", "auth", "billing", "email", "errors", "observability"], …)`;
no webhooks, no invitation job (its `createInlineJobs` gets the same core handler, so plugin jobs run
the same way); and the privileged ports, never gated:

```ts
import { createAuthAdmin } from "@jairus/auth-neon/admin"
import { createAdminDb } from "@jairus/db-postgres/admin"
import { makeListFeatures, makeSetFeature } from "@jairus/application/features"
import { makeSuspendUser, makeUnsuspendUser } from "@jairus/application/identity"

const adminDb = createAdminDb({ url: getEnv("dbAdmin").DATABASE_URL_ADMIN, pluginRepos: product.repos })
const authAdmin = createAuthAdmin(auth)
/** Cross-tenant reads: every importer calls a permission guard first (lint: admin-port-guard). */
export const adminReadPort = adminDb.adminReadPort
export const featuresReadPort = {
  list: makeListFeatures({ adminRead: adminDb.adminReadPort, features: product.features, plans: branding.plans, defaultPlanId: branding.defaultPlanId, clock }),
}
export const navReadPort = { items: () => gated.nav("admin", { orgId: null }) }
export const setFeature = makeSetFeature({ admin: adminDb.dbAdminPort, features: product.features })
export const suspendUser = makeSuspendUser({ admin: adminDb.dbAdminPort, authAdmin, clock })
export const unsuspendUser = makeUnsuspendUser({ admin: adminDb.dbAdminPort, authAdmin })
export const auditActions = product.auditActions   // the audit filter list
```

Admin also wires `createStripeBilling` (no `webhookSecret`) for stage 4; no admin billing flow in Phase A.

**Acceptance:**
- `pnpm --filter portal build` and `pnpm --filter admin build` pass **with no `.env.local`** (the
  gate's case): importing the composition roots touches no env value and no network.
- vitest: `product.ts` composes the empty list with branding; `safe-redirect.ts` (same-origin paths
  only: `//evil`, `https://…`, `/\evil` refused); `instrumentation.register` throws naming every
  missing group (`SKIP_ENV_VALIDATION` unset, empty env); the proxy `config.matcher` excludes the
  public and machine paths and includes `/dashboard`, `/notes` (a plugin path).
- Lint proves: a planted `import { inviteMember } from "@/server/composition"` in a `page.tsx` is
  refused; a planted `@jairus/db-postgres/admin` import in the portal is refused (then removed).
- READMEs: ✓ for each entry built; *Boundaries* "declared today" sentence updated; admin README
  states the billing port is wired without a flow.

**Commands:** `pnpm --filter portal --filter admin lint type-check test build`; `pnpm docs:map`.

### A3 — Auth in both apps — Security: yes · DB: no

**Files:** `src/app/api/auth/[...path]/route.ts` (`export const { GET, POST, PUT, DELETE, PATCH } =
authRoutes`, Node runtime); `(auth)/layout.tsx` with `AuthLayout` and the brand; pages and
`actions.ts`: portal `sign-in`, `sign-up`, `forgot-password`, `reset-password`, `verify-email`
(placeholder stating it is unavailable until `AuthPort.verifyEmail`); admin `sign-in`,
`forgot-password`, `reset-password` (the page the first admin's and new staff's emailed link lands on,
`?token=`). Sign-out: `(workspace)/sign-out/actions.ts` in each app (`authPort.signOut()`, then
`/sign-in`), passed to `UserMenu`'s `signOutAction`.

**Interfaces** (forms from `@jairus/ui`: `SignInForm({ action, forgotPasswordHref, social? })`,
`SignUpForm({ action, minPasswordLength?, social? })`, `ForgotPasswordForm({ action, signInHref? })`,
`ResetPasswordForm({ action, token, minPasswordLength?, signInHref? })`; `action: (state, form) =>
Promise<AuthFormState>`). Portal sign-in action, in order (decision 0001 F9):
1. `authLimit("sign-in", { ip, email })` (ip: first `x-forwarded-for` entry, else `"local"`; `guards-603d` stays open);
2. `checkSignIn(email)` false → `SIGN_IN_FAILED`, the provider never called;
3. `authPort.signInWithEmail` → `AuthError` mapped to a message;
4. `admitSignedIn(identity)` false → `SIGN_IN_FAILED` (it signed out);
5. `ensurePersonalOrg(session)`, set `active_org` (httpOnly, `sameSite: "lax"`, secure outside
   development), `redirect(safeNext ?? "/dashboard")`.
Sign-up: `authLimit("sign-up", …)` → `signUpWithEmail` → the same steps 4–5. Forgot: `requestPasswordReset({
email, redirectTo: absoluteUrl("/reset-password") })` → the same notice for every email. Reset:
`authPort.resetPassword({ token, newPassword })`. Admin sign-in: steps 1–4, then `/overview`. Social
sign-in stays in stage 3 (V-4).

**Acceptance:** action tests over `@jairus/testing` fakes (`fakeAuth`, `fakeRateLimit`, `fakeDb`):
order of calls; a wrong-app account never reaches the provider; a refused admit signs out; the
limit's message; `next` is same-origin only. Manual on the dev branch is **not** required (the smoke
proves the live path, I-3 to I-7).

**Commands:** `pnpm --filter portal --filter admin lint type-check test build`.

### A4 — Portal workspace skeleton — Security: yes · DB: no

**Files:** `(workspace)/layout.tsx` (in `<Suspense>`: `requireOrg()`; no session → `/sign-in`; no
active org → `/org/personal`), `src/components/shell.tsx` (`AppShell` + `Brand` with
`/brand/logo.svg`, `WorkspaceSwitcher` from `orgReadPort.mine`, core nav + `navReadPort.items(orgId)`
mapped through `nav-icons.tsx`, `UserMenu` with sign-out), `src/app/org/[orgId]/route.ts`
(`GET`: membership checked by `requireOrg` semantics, sets the cookie, redirects; `personal` →
`ensurePersonalOrg`), `dashboard/page.tsx` (heading + org name), `settings/members/{page.tsx,actions.ts}`
(members list from `membersReadPort.overview`; invite form, owners/admins only),
`invite/[token]/{page.tsx,actions.ts}` (signed out → `/sign-in?next=/invite/<token>`; accept →
`acceptInvitation(session, token)` → switch to the org), `billing/{page.tsx,actions.ts}` (plan from
`billingReadPort.subscription`; "Upgrade to <plan>" → `startCheckout(session, orgId, plan, {
successUrl, cancelUrl })` → `redirect(url)`), `src/components/nav-icons.tsx` (lucide name →
component; unknown → a neutral icon and a log line).

Actions follow the README: guard → zod → `actionLimit(session, bucket)` → use case →
`revalidatePath`/`redirect`; `inviteMember(session, orgId, { email, role }, (t) => absoluteUrl(`/invite/${t}`))`.
`pluginReadPort`/`pluginUseCases` are mounted by plugin route files (the overlay's `notes/`).

**Acceptance:** vitest for `nav-icons` (every icon name used by the core nav and by the fixture
manifest resolves; unknown falls back), for the org route (non-member id → 404, cookie unchanged),
and for each action's guard order over fakes; member-space lint (icon buttons, no raw colours) green;
READMEs ✓ updated. The page specification is `dev-tools/design` `portal.html`, **shell only**.

**Commands:** `pnpm --filter portal lint type-check test build`.

### A5 — Webhooks (portal) — Security: yes · DB: no (existing system-scope writes, already db-tested)

```ts
// apps/portal/src/server/webhooks.ts — machine endpoints: raw body → verify → use case → 2xx fast.
// A bad signature is 400 (never retried); an unreachable provider or a "retry" outcome is non-2xx,
// so the sender redelivers; every handler is idempotent (event id), so redelivery is safe.
import { beforeCreateResponse } from "@jairus/auth-neon/webhook"
import type { HandleAuthEvent, HandleBillingEvent } from "@jairus/application"
import { ValidationError, type AuthProviderEvent, type BillingEvent, type ErrorReporterPort } from "@jairus/domain"

const status = (code: number, body?: object) => (body ? Response.json(body, { status: code }) : new Response(null, { status: code }))

export function authWebhookRoute(deps: {
  verify: (rawBody: string, headers: Pick<Headers, "get">) => Promise<AuthProviderEvent>
  handle: HandleAuthEvent
  reporter: ErrorReporterPort
}) {
  return async (request: Request): Promise<Response> => {
    const rawBody = await request.text()
    let event: AuthProviderEvent
    try {
      event = await deps.verify(rawBody, request.headers)
    } catch (error) {
      if (error instanceof ValidationError) return status(400)
      deps.reporter.capture(error, { route: "webhooks/neon-auth", step: "verify" })
      return status(503)
    }
    try {
      const outcome = await deps.handle(event)
      if (outcome.kind === "allowed") return beforeCreateResponse({ allowed: true })
      if (outcome.kind === "rejected") return beforeCreateResponse({ allowed: false, message: outcome.message })
      return status(200, { outcome: outcome.kind })
    } catch (error) {
      deps.reporter.capture(error, { route: "webhooks/neon-auth", kind: event.kind })
      return status(500)
    }
  }
}

export function billingWebhookRoute(deps: {
  parse: (rawBody: string, signature: string) => Promise<BillingEvent>
  handle: HandleBillingEvent
  reporter: ErrorReporterPort
}) {
  return async (request: Request): Promise<Response> => {
    const signature = request.headers.get("stripe-signature")
    if (!signature) return status(400)
    const rawBody = await request.text()
    let event: BillingEvent
    try {
      event = await deps.parse(rawBody, signature)
    } catch (error) {
      if (error instanceof ValidationError) return status(400)
      deps.reporter.capture(error, { route: "stripe/webhook", step: "parse" })
      return status(503)
    }
    try {
      const outcome = await deps.handle(event)
      return outcome === "retry" ? status(409, { outcome }) : status(200, { outcome })
    } catch (error) {
      deps.reporter.capture(error, { route: "stripe/webhook", kind: event.kind })
      return status(500)
    }
  }
}
```

```ts
// apps/portal/src/app/api/webhooks/neon-auth/route.ts (stripe/webhook/route.ts is the same with stripeWebhook)
import { neonAuthWebhook } from "@/server/composition"
export const runtime = "nodejs"
export const POST = neonAuthWebhook
```

Route segments are dynamic by nature (POST, reads the body); no `dynamic` export (Cache Components).

**Acceptance (vitest, fakes):** missing signature → 400 without reading further; `ValidationError` →
400 and nothing captured; another verify error → 503 and captured; `allowed`/`rejected` →
`beforeCreateResponse` bodies; billing `retry` → 409, `duplicate` → 200; a throwing handler → 500,
captured with the route and kind only (never the body). Live proof: I-13, I-14.

**Commands:** `pnpm --filter portal lint type-check test build`.

### A6 — Admin skeleton — Security: yes · DB: no

**Files:** `(workspace)/layout.tsx` (in `<Suspense>`: `checkPermission("admin:access")` else
`/sign-in`), `src/components/shell.tsx` (`AppShell`, `Brand` with tag "Admin", the core nav plus
`navReadPort.items()`), `overview/page.tsx` (signed-in staff and role), `features/{page.tsx,actions.ts}`
(table from `featuresReadPort.list(session, {})`: key, label, default, global, on; one switch per row
posting `setFeature(session, { key, enabled, reason })` with a required reason; `features:write`
checked by the use case and by `requirePermission` first), `subscribers/page.tsx`
(`checkPermission` → `adminReadPort.read((r) => r.subscribers.listAll())`),
`subscribers/[orgId]/{page.tsx,actions.ts}` (members via `r.orgs.listMembers(orgId)` and each
member's `r.profiles.get` suspension; Suspend (reason) / Reinstate → `suspendUser`/`unsuspendUser`,
showing `providerSynced: false` as a warning), `audit/page.tsx` (`r.audit.listRecent(50)`: time,
actor kind, action, target).

**Acceptance:** lint `jairus/admin-port-guard` passes for every file importing `adminReadPort` (a
planted file without a guard is refused, then removed); action tests over fakes (permission first,
reason required, the use case's error surfaced); the admin never renders `data-mobile`
(`admin-7d89`: a layout test). READMEs: `admin-89c2` narrowed (per-org exceptions remain, stage 4).

**Commands:** `pnpm --filter admin lint type-check test build`.

### A7 — Fixture plugin and the throwaway workspace — Security: no · DB: yes (a plugin migration with RLS)

**Fixture** (`dev-tools/smoke/fixture/plugin/`, copied to `plugins/smoke/`; follows `plugins/README.md`):

```ts
// src/registry.ts — the plugin's names in the domain's open registries.
import type { Id } from "@jairus/domain"
import type { SmokeRepos } from "./adapters/repos"

declare module "@jairus/domain" {
  interface EmailTemplates { "smoke.note-created": { orgId: Id; title: string; url: string } }
  interface JobPayloads { "smoke.notify": { orgId: Id; actorUserId: Id; noteId: Id; to: string; title: string; url: string } }
  interface DomainEvents { "smoke.note_created": { orgId: Id; actorUserId: Id; noteId: Id } }
  interface PluginRepos { smoke: SmokeRepos }
}
export {}
```

```ts
// src/adapters/repos.ts — parameterised SQL in the caller's transaction and RLS scope.
import type { SqlExecutor } from "@jairus/domain"

export function smokeRepos(sql: SqlExecutor) {
  return {
    async create(orgId: string, title: string, createdBy: string): Promise<string> {
      const [row] = await sql.query<{ id: string }>(
        "insert into app.smoke_note (org_id, title, created_by) values ($1, $2, $3) returning id", [orgId, title, createdBy])
      return row!.id
    },
    list: (orgId: string) =>
      sql.query<{ id: string; title: string; created_at: string }>(
        "select id, title, created_at from app.smoke_note where org_id = $1 order by created_at desc limit 50", [orgId]),
  }
}
export type SmokeRepos = ReturnType<typeof smokeRepos>
```

```ts
// src/manifest.ts — one of every contribution kind.
import "./registry"
import { fileURLToPath } from "node:url"
import { definePlugin } from "@jairus/plugin-kit"
import { z } from "zod"
import { smokeRepos } from "./adapters/repos"
import { notify, welcomeNote } from "./application/handlers"
import { noteCreatedEmail } from "./application/note-created-email"

export const manifest = definePlugin({
  id: "smoke",
  label: "Smoke notes",
  permissions: [{ key: "smoke:read", label: "Read notes" }],
  nav: { portal: [{ label: "Notes", href: "/notes", icon: "notebook-pen", orgAction: "smoke:write" }] },
  tables: [{ name: "smoke_note", class: "business", appUser: ["SELECT", "INSERT"] }],
  migrations: fileURLToPath(new URL("../migrations", import.meta.url)),
  emails: { "smoke.note-created": noteCreatedEmail },
  jobs: { "smoke.notify": notify },
  on: { "org.created": welcomeNote },
  env: { SMOKE_GREETING: z.string().min(1) },
  audit: ["smoke.note_created"],
  orgActions: { "smoke:write": ["owner", "admin"] },
  roles: [{ name: "smoke_viewer", label: "Notes viewer", permissions: ["smoke:read"] }],
  repos: smokeRepos,
  features: [{ key: "smoke.notify", label: "Note emails", description: "Emails the author when a note is created." }],
})
```

```ts
// src/application/notes.ts — use cases: the core's checks and audit helper, the event after commit.
import { recordUserAudit } from "@jairus/application/shared"
import { canInOrg, ForbiddenError, ValidationError, type DbPort, type EventsPort, type Id, type JobsPort, type ReadDbPort, type Session } from "@jairus/domain"
import { manifest } from "../manifest"

export function makeCreateNote(deps: { db: DbPort; jobs: JobsPort; events: EventsPort }) {
  return async (caller: Session, orgId: Id, input: { title: string }, noteUrl: (id: Id) => string): Promise<Id> => {
    const title = input.title.trim()
    if (!title || title.length > 120) throw new ValidationError("Give the note a title (up to 120 characters)")
    const noteId = await deps.db.withOrg(caller.userId, orgId, async (repos, { role }) => {
      if (!canInOrg(role, "smoke:write", manifest.orgActions)) throw new ForbiddenError("Only owners and admins can add notes")
      const id = await repos.plugins.smoke.create(orgId, title, caller.userId)
      await recordUserAudit(repos.audit, caller, { orgId, action: "smoke.note_created", targetType: "smoke_note", targetId: id })
      return id
    })
    await deps.jobs.enqueue("smoke.notify", { orgId, actorUserId: caller.userId, noteId, to: caller.email, title, url: noteUrl(noteId) }, { idempotencyKey: `smoke.notify:${noteId}` })
    await deps.events.publish("smoke.note_created", { orgId, actorUserId: caller.userId, noteId })
    return noteId
  }
}

export const makeListNotes = (deps: { read: ReadDbPort }) => (caller: Session, orgId: Id) =>
  deps.read.withOrg(caller.userId, orgId, (repos) => repos.plugins.smoke.list(orgId))
```

```ts
// src/application/handlers.ts — a job (with a finer switch the plugin asks itself) and a subscriber.
import type { PluginEventHandler, PluginJobHandler } from "@jairus/plugin-kit"

export const notify: PluginJobHandler<"smoke.notify"> = async ({ orgId, noteId, to, title, url }, { email, features }) => {
  if (!(await features.isEnabled("smoke.notify", { orgId }))) return
  await email.send({ template: "smoke.note-created", to, data: { orgId, title, url }, idempotencyKey: `smoke.note-created:${noteId}` })
}

export const welcomeNote: PluginEventHandler<"org.created"> = async ({ orgId, actorUserId }, { db, env }) => {
  await db.withOrg(actorUserId, orgId, (repos) => repos.plugins.smoke.create(orgId, String(env.SMOKE_GREETING), actorUserId))
}
```

```ts
// src/index.ts — the manifest and the API the apps bind (read at call time, so services are ready).
import type { PluginServices } from "@jairus/plugin-kit"
import { makeCreateNote, makeListNotes } from "./application/notes"
export { manifest } from "./manifest"

export function makeSmokeApi(services: () => PluginServices) {
  return {
    read: { notes: (...a: Parameters<ReturnType<typeof makeListNotes>>) => makeListNotes({ read: services().read })(...a) },
    write: { createNote: (...a: Parameters<ReturnType<typeof makeCreateNote>>) => makeCreateNote({ db: services().db, jobs: services().jobs, events: services().events })(...a) },
  }
}
```

`migrations/0000_smoke_note.sql`: the standard business table from `plugins/README.md` with
`title text not null check (char_length(title) between 1 and 120)`, `created_by uuid not null`,
`created_at timestamptz not null default now()`, RLS enabled and forced, the `_org_read` and
`_org_create` policies only (the grant is SELECT, INSERT); `migrations/meta/_journal.json` in the
shape of `packages/infra/db-postgres/migrations/meta/_journal.json` (tag `0000_smoke_note`).
`package.json`: `@product/plugin-smoke`, `type: module`, exports `./src/index.ts`, dependencies
`@jairus/domain`, `@jairus/application`, `@jairus/plugin-kit`, `zod`; devDependencies
`@jairus/testing`, `@jairus/config`, vitest; scripts `lint`, `type-check`, `test`. Unit tests with
`fakeDb(…, { plugins: () => ({ smoke: fakeSmokeRepos() }) })`, `fakeJobs`, `fakeEvents`: owner creates
(audit row, job, event in that order after commit), member refused, blank title refused, `notify`
skips while `smoke.notify` is off.

**Overlay** (`dev-tools/smoke/fixture/overlay/`):

```ts
// apps/portal/src/server/plugins.ts (overlay)
import type { PluginServices } from "@jairus/plugin-kit"
import { makeSmokeApi, manifest as smoke } from "@product/plugin-smoke"

export const PLUGINS = [smoke] as const

export function bindPluginApi(services: () => PluginServices) {
  const api = makeSmokeApi(services)
  return { readPort: { smoke: api.read }, useCases: { smoke: api.write } }
}
```

Admin's overlay lists the manifest and binds nothing; cli's sets `PLUGINS = [smoke]`;
`branding/src/features.ts` sets `plugins: ["smoke"]`. `notes/page.tsx`: `requireOrg()` →
`pluginReadPort.smoke.notes(session, orgId)` (a `FeatureDisabledError` renders "Notes are switched
off"); `notes/actions.ts`: `requireOrg("smoke:write")` → zod → `actionLimit(session, "plugin")` →
`pluginUseCases.smoke.createNote(session, orgId, { title }, (id) => absoluteUrl(`/notes#${id}`))`.

**Workspace builder** (`dev-tools/smoke/src/workspace.ts`):

```ts
export interface WorkspaceOptions { repoRoot: string; dir: string; env: GeneratedEnv; keep: boolean }
/** Copies the template (no dev-tools/), applies the overlay, writes the apps' .env.local files and
 *  installs. Throws naming the edit when an expected anchor is missing (never a silent no-op). */
export async function buildWorkspace(options: WorkspaceOptions): Promise<{ dir: string; outbox: { portal: string; admin: string } }>
```

**Acceptance:** `pnpm --filter smoke exec tsx src/run.ts --prepare-only` (no Neon: builds the
workspace, installs, then runs I-19: `pnpm --filter @product/plugin-smoke lint type-check test`,
`pnpm --filter portal --filter admin --filter cli lint type-check`) passes; a planted vendor import in
the fixture is refused by the workspace's plugin lint layer (proves the layer applies); unit tests of
the anchor edits (a missing anchor fails with its name). The migration is proven on the branch in
A9 (`db:setup` → `verify-rls` with the plugin's table classified and its policies scoped).

**Commands:** `pnpm --filter smoke test lint type-check`; the prepare-only run above.

### A8 — Smoke harness, Playwright suite, CI workflow — Security: yes · DB: yes (creates and deletes Neon branches)

**Package** `dev-tools/smoke` (`smoke`, private; devDependencies `@playwright/test` 1.64.1 (as the
design review), `tsx`, `vitest`, `@types/node`; imports no `@jairus/*`: it talks HTTP and runs
commands). Root script `"smoke": "pnpm --filter smoke smoke"`. `dev-tools/README.md` table gains the
row; `dev-tools/smoke/README.md` documents inputs (names), modes and outputs.

```ts
// src/neon.ts — Neon API v2 (fetch only), the db.yml recipe in TypeScript.
export async function createBranch(api: NeonApi, parent: string, name: string): Promise<{ branchId: string }>
export async function deleteBranch(api: NeonApi, branchId: string): Promise<void>        // idempotent: 404 is fine
export async function connectionUri(api: NeonApi, branchId: string, pooled: boolean): Promise<URL>
export async function authBaseUrl(api: NeonApi, branchId: string): Promise<string>     // GET …/branches/{id}/auth; verify the field name on the first run
// src/env.ts
export function loadInputs(repoRoot: string, processEnv: NodeJS.ProcessEnv): { inputs: Inputs; missing: string[]; redact: (text: string) => string }
export function generateEnv(inputs: Inputs, branch: BranchInfo): GeneratedEnv           // secrets via crypto.randomBytes
// src/sign.ts — Stripe's documented scheme, no SDK: t=<unix>,v1=hex(HMAC-SHA256(secret, `${t}.${body}`))
export function stripeSignature(body: string, secret: string, at?: number): string
// src/stripe.ts — test mode only (refuses a key not starting with sk_test_ or rk_test_)
export async function subscribeCustomer(key: string, customerId: string, priceId: string, orgId: string): Promise<{ subscriptionId: string }>
// src/apps.ts
export async function startApps(ws: string, logsDir: string, redact: (s: string) => string): Promise<RunningApps>  // waits for 200 on / (portal) and /sign-in (admin)
// src/report.ts
export type CheckStatus = "pass" | "fail" | "blocked"
export interface Check { id: string; integration: string; title: string; status: CheckStatus; reason?: string; ms: number }
export function writeReport(dir: string, header: ReportHeader, checks: readonly Check[]): void   // findings.md + .runs/<stamp>/findings.json
// src/run.ts — steps, each recorded as a Check: inputs → port check → branch → workspace (A7) →
// db:setup ×2 (I-20) → auth:setup ×2 → apps → playwright → report; finally: stop apps, delete branch.
```

**Playwright** (`playwright.config.ts`: Chromium, `workers: 1`, ordered projects; `tests/reporter.ts`
maps passed → pass, failed → fail with the redacted first error line, skipped with `blocked:` → blocked):
`boot.spec.ts` (I-1, I-18), `auth.spec.ts` (I-2 to I-8), `workspace.spec.ts` (I-9, I-10),
`plugin.spec.ts` (I-15), `features.spec.ts` (I-11, I-17), `billing.spec.ts` (I-12, I-13),
`webhooks.spec.ts` (I-13 signature cases, I-14), `admin.spec.ts` (I-16). Tests share state through a
run file (`.runs/<stamp>/state.json`: emails and passwords generated by the run, never real data).

**`.github/workflows/smoke.yml`:** `workflow_dispatch` + `schedule` (nightly); `environment: smoke`;
`actions/checkout`, `./.github/actions/setup-env`, `pnpm --filter smoke exec playwright install
--with-deps chromium`, `pnpm smoke` with the secrets mapped to the names in D-A7; `actions/upload-artifact`
of `dev-tools/smoke/.runs/**` and `findings.md`; `if: always()` branch deletion by name. Refuses a
production parent like `db.yml`.

**Acceptance (vitest, no network):** `stripeSignature` matches a fixed vector computed with
`node:crypto` and is accepted by the scheme's parser; `redact` hides every loaded value (≥ 8 chars)
and URL passwords; `loadInputs` reports names only; missing Neon inputs → every check blocked and
exit 1; `deleteBranch` runs on error and on SIGINT (fake API); the reporter maps statuses and never
reports a skipped test as pass; `stripe.ts` refuses a live key; every line the harness writes
(report, logs) passes through `redact`.

**Commands:** `pnpm --filter smoke test lint type-check`; `pnpm smoke --only boot` once on the
branch (the full run is A9).

### A9 — Run the smoke, write the findings, file the register, full gate — Security: no · DB: yes

1. `pnpm smoke` (with the Neon inputs; Stripe and tunnel if available). Re-run once if a failure
   looks transient; record both outcomes, never retry a check into a pass.
2. Commit-ready `dev-tools/smoke/findings.md`: header (date, commit, mode, deviations from D-A4,
   which credentials were present: yes/no only), then one row per check `ID | Integration | Status |
   Reason`.
3. **Register** (`dev-tools/decisions/open-items.md`): a new hand-maintained section
   **"Smoke findings (Phase A)"** with columns `ID | Finding | Integration | Change | Stage | Status`:
   S-1 to S-8 above, plus one row per failed or blocked check that is not already an item (link the
   existing id instead, e.g. `auth-neon-4c4f`, `billing-stripe-4c19`, H-18). Each row gets a stage
   (3, 4, 5, 6 or "A follow-up"). New verifications (the first `smoke.yml` run after A-2) go to
   *Pending verifications*. Items proven by the run are closed **in their README's Deferred table**
   (the register's generated part follows with `pnpm docs:open-items`) and recorded under *Closed*
   with the evidence (the findings row).
4. `roadmap.md`: a Phase A row between stages 2 and 3 (done, with the findings link) and the stage
   3/4 "Closes" lists adjusted.
5. `pnpm gate` (full: `gate:core` + `gate:dev`) green; `git add -A -- . ':!.env.example'`.

**Acceptance:** every I-ID has a status with a reason; no check is pass without having run; every
fail and every blocked has a register row or a link to an existing one; the gate is green.

## Risks to watch (the smoke is meant to surface them)

- Neon's session middleware may redirect public paths or not cover the OAuth callback; the matcher is
  a guess until I-2 runs.
- The SDK's cookie names on `localhost` may collide between the apps (D-A6 probe).
- `next dev` with Cache Components may report "uncached data outside Suspense" for session reads in
  layouts; fix in the app, record if it is a core API shape problem.
- A child branch may not carry Neon Auth or its JWKS; `authBaseUrl` fails fast with that message.
- Stripe test API calls depend on the account's settings (tax, payment methods); a refusal is
  reported with Stripe's error code, as **fail** (not blocked), since the key was present.

## Open questions for you

1. **Neon API credentials for the smoke:** may the smoke use `NEON_API_KEY`, `NEON_PROJECT_ID` and
   `SMOKE_PARENT_BRANCH` (the dev branch id) from `dev-tools/smoke/.env.local` to create and delete
   a child branch per run? Without them every check is blocked. Optional: Stripe test key and two
   test price ids in `apps/portal/.env.local`; a `cloudflared` tunnel for the live auth webhook.
2. **Development outbox (D-A5):** in development only, emailed links and codes are written to the
   git-ignored `.dev-mail/` folder of the app. Accept, or keep "never the link" and leave the
   invite-accept and reset-by-email flows blocked locally?
