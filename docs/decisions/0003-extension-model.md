# 0003 — Extension model: the core declares contribution points, domains fill them

- **Status:** accepted (2026-10-17), by you, with runtime feature control (§6) included; the API reports and the upgrade proof it cites were removed by D-10 (2026-10-20, [open-items.md](open-items.md#pending-decisions)): releases and version bumps are a `jairus-plugin` skill
- **Builds on:** [0002](0002-upgradeability.md) (the core is versioned and never modified; products only extend)
- **Applies to:** every `@jairus/*` package, `@jairus/plugin-kit`, the page packages, `jairus check`

## Context

0002 decided that products extend the core and never modify it. An audit of every core package
(2026-10-16) found that most of them are open in the right places, but in several places the
only way to extend was to edit the core, and two holes in "closed":

| Gap | What a product cannot do without editing the core |
|---|---|
| G1 | (closed) a local package **named** `@jairus/*` with the release's version is used by pnpm instead of the published one, and `jairus check` does not notice |
| G2 | (closed) pnpm or npm `overrides` / `resolutions` can redirect an `@jairus/*` package, unchecked |
| G3 | (closed) declare and validate its own environment variables at boot (`@jairus/config` groups are fixed) |
| G4 | (closed) send its own emails: `@jairus/plugin-kit` accepts email *names*, but the provider renders only its built-in templates, and the template names are a closed union in the domain |
| G5 | (closed) run its own background jobs: job names and handlers are closed in the domain and `jobs-inline` |
| G6 | (closed) let its **product owner switch features on and off at runtime**: plugins are enabled only at build time (`features.plugins` in branding), the only runtime control is the plan's entitlements, and there is no way to switch a feature (core or plugin) off globally or for one organization without a redeploy |
| (0002 step 5) | change a foundational page without editing app code: the page packages do not exist yet |

Each extension point today has its own shape (options, branding values, plugin fields). Where one
was missed, the product's only option is to fork. A template adopted by many products needs **one**
extension model that every package follows, so nothing is ever missed again and a new team learns
one concept.

## Decision

### 1. One rule

The core declares **contribution points**: named, typed places where a product may add behaviour.
A domain (a plugin, `definePlugin`) **contributes** to them. The composition root merges every
enabled plugin's contributions at startup (`composePlugins`). The core never imports a plugin; a
plugin never edits the core. Every contribution is **namespaced by the plugin id**
(`invoicing.send-reminder`) and validated when composed.

| Contribution point | Contributed by a plugin | Consumed by |
|---|---|---|
| permissions, nav, tables, migrations | (already in place, 0002) | the catalog, the shells, `migrate`, `provision`, `verify-rls` |
| `emails` | templates (render functions) | every `EmailPort` provider, through a template registry option (G4) |
| `jobs` | handlers | every `JobsPort` runner, through a handler registry option (G5) |
| `env` | a Zod schema for the plugin's variables | `assertEnv(groups, { schemas })` at boot (G3) |
| `on` (domain events) | handlers for core events (`org.created`, `member.removed`, `org.deleted`, …) | an in-process event dispatcher run after the use case's transaction commits |
| `audit` actions | action names | the audit log and its admin filters |
| `pages` and `slots` | routes, and components for named slots in the core pages (settings sections, dashboard widgets, row actions, toolbar items) | the page packages and the thin app shells |

### 2. Open types by declaration merging

Closed unions are why emails and jobs cannot be extended. The core declares **open registries** as
interfaces; a plugin augments them without touching core files, with full type safety:

```ts
// @jairus/domain (core)
export interface EmailTemplates { "auth.invitation": InvitationData /* … core templates */ }
export interface JobPayloads    { "email.invitation": InvitationJob /* … core jobs */ }

// @product/plugin-invoicing
declare module "@jairus/domain" {
  interface EmailTemplates { "invoicing.reminder": { invoiceId: string; dueAt: string } }
  interface JobPayloads    { "invoicing.send-reminder": { invoiceId: string } }
}
export default definePlugin({
  id: "invoicing",
  emails: { "invoicing.reminder": ReminderEmail },
  jobs: { "invoicing.send-reminder": sendReminder },
  env: z.object({ INVOICING_PDF_URL: z.string().url() }),
  on: { "org.deleted": purgeInvoices },
})
```

Domain events use the same idiom (`DomainEvents`). Permissions and audit actions are runtime
declarations in `definePlugin` (`permissions`, `audit`), validated by their namespaced names.

### 3. Pages close in packages, with slots

0002 §4 stands: foundational pages ship in `@jairus/portal-pages` and `@jairus/admin-pages`. Each
page is a configurable component with **named slots** filled from the composed contributions; the
apps are thin shells that mount core pages and plugin pages. The mocks in `dev-tools/design`
(`portal.html`, `admin.html`) are the specification, including where the slots go.

### 4. Data extends beside the core

Core tables belong to the core migrations. Product data lives in plugin tables keyed to core ids
(an extension table beside a core table, never an `ALTER` on one), with row-level security through
the `businessTable()` helper.

### 5. Closed, enforced and safely upgradeable

- **`jairus check`** also refuses: a product package named `@jairus/*` (G1), and `overrides` /
  `resolutions` for `@jairus/*` (G2).
- **Port conformance suites** in `@jairus/testing`: one suite per port. Any provider a product
  writes (another email or database provider) runs the same suite as the core's own.
- **Stability levels:** a public API is *stable* (changed only by semver; a deprecation warning for at
  least one minor release before removal) or *experimental* (under `/experimental` entry points).
  The API reports and changesets already make every change visible.
- **Upgrades:** `jairus-plugin` (0002 §8) runs `jairus check`, applies codemods for deprecations,
  and runs the upgrade proof against a generated product.

### 6. Runtime feature control by the product owner (G6)

Every feature the product owner may need to control is a **declared feature switch**:

| Level | Question | Controlled by | Takes effect |
|---|---|---|---|
| Installed | Is the code (and its tables, migrations) part of the product? | developers: `features.plugins` in branding | at deploy (code and tables cannot appear at runtime) |
| Switched on | Is the feature on right now, for everyone? | staff, in the admin app's Features page | immediately |
| Available to an organization | May this customer use it? | the plan's entitlements, plus per-organization exceptions set by staff | immediately |

- **Declared in code, never invented at runtime.** The core declares its own switches
  (e.g. `auth.google-sign-in`, `members.invitations`, `billing.self-serve`); each plugin declares its
  own through `definePlugin({ features })`, namespaced by its id (`invoicing`, `invoicing.reminders`).
  Each switch has a label, a description and a default. The admin page can only change switches
  that exist, so there are no typos or dead flags, and the full list is in one place.
- **Defaults in code, overrides at runtime.** Branding holds the defaults; the admin app's Features
  page overrides them globally or per organization, without a redeploy.
- **One lookup.** A domain port `FeaturesPort.isEnabled(key, { orgId })` combines the three levels
  (installed, switched on, available by plan and per-organization exception). `db-postgres`
  implements it over one small table, read once per request and cached: a dictionary lookup. An
  external flag service can implement the same port later.
- **Enforced in one place.** The composition root wraps every contribution of a switched-off
  feature: its nav items are hidden, its routes answer "not available" (or offer an upgrade), its
  use cases refuse, its jobs skip, its emails are not sent. A plugin does not check by hand.
- **Precedence (decided).** A switch that is globally off wins over any per-organization exception; an exception can only restrict or extend availability while the switch is on.
- **Two tables.** `app.feature_switch` (catalog: the global state) and `app.feature_org_override` (business: per-organization exceptions, RLS forced). The core switches are `org.invitations` and `billing.self-serve`; `auth.google-sign-in` stays a build-time policy.
- **Safe changes.** Only staff holding a dedicated permission (`features:write`) change switches;
  every change writes an audit row. Switching off never deletes data; switching back on restores it.

### 7. What a product owns

Exactly three things: `@product/branding` (values), `plugins/*` (its domains), and thin app shells.
Everything else is installed and versioned. `jairus-plugin init` creates that layout from an
`INTENT.md`, with the mocks as the screen specification.

## Consequences

**Positive**
- Nothing a product needs requires a fork: every variation is a contribution or configuration.
- One concept to learn; one place (the composition root) where a product's extensions meet the core.
- Type-safe extensions: a missing template or handler for an email or job the plugin declared under
  its id fails to compile (`definePlugin` with a literal id).

**Costs, accepted**
- More contribution points to design, document and keep backward compatible.
- Declaration merging needs discipline: names are namespaced, and the composition validates that
  every declared email and job has an implementation.

**Rejected**
- Per-package ad-hoc options as the main extension mechanism (gaps go unnoticed).
- Letting products patch or fork core packages, even temporarily (0002).
- Runtime discovery of plugins (contributions are composed explicitly from `features.plugins`).

## Implementation plan

1. `jairus check`: G1 and G2, with tests and planted violations.
2. Open registries by declaration merging: `EmailTemplates`, `JobPayloads`, permissions, audit
   actions; template and handler registries in the email and jobs providers (G4, G5).
3. `env` contributions and `assertEnv` schemas (G3); domain-event contributions (`on`) and the
   dispatcher.
4. Port conformance suites in `@jairus/testing`. Done (2026-10-18): `@jairus/testing/conformance`,
   run by the fakes and every provider.
5. Page packages with slots, built with the apps (0002 step 5).
6. Stability levels in the API reports; the deprecation policy in the release guide.
7. Runtime feature control (G6): declared switches in the core and in `definePlugin`,
   `FeaturesPort` and its `db-postgres` table, the enforcement wrapper in the composition roots,
   `features:read` / `features:write` permissions, and the admin app's Features page (built with
   the admin stage; the port, table and enforcement come first).
