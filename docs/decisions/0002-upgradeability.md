# 0002 — Upgradeable core: versioned packages, products only extend

- **Status:** accepted (2026-10-15); **amended by D-4** (2026-10-15, [open-items.md](open-items.md#closed)): there is no `examples/demo-product` in this repository (§9, plan step 7). `jairus-plugin` creates the upgrade-proof products in `jairus-sandbox` and proves each upgrade there (D-11); this repository holds no upgrade script (D-10). The registry choice in §6 (GitHub Packages) is **reopened** as D-1 (GitHub requires the npm scope to equal the owner). Extended by [0003](0003-extension-model.md) (accepted 2026-10-17). **Amended by D-10** (2026-10-20, [open-items.md](open-items.md#pending-decisions)): no release code in this repository; releases and version bumps are a `jairus-plugin` skill.
- **Applies to:** every `@jairus/*` package, the apps, `plugins/*`, and later `jairus-plugin`

## Context

`jairus-starter` ships as the foundation of many SaaS products. Its foundational packages
(identity, tenancy, billing, providers, guards, UI, the foundational pages) keep improving after a
product is built on them. Every product must be able to take those improvements **by updating a
version**, without losing or breaking its own domain code.

A cloned template cannot do that: once a product edits starter code, every later improvement is
a merge conflict. So the starter is not "cloned and owned". Its core is **versioned packages that
products depend on and never modify**. Products only extend.

## Decision

### 1. Two zones

| Zone | Owned by | Contains | Changed by |
|---|---|---|---|
| **Core** | the starter | every `@jairus/*` package: `domain`, `application`, `guards`, `config`, `infra/*` (incl. `db-postgres` schema and migrations), `ui` (components, palettes, tokens, the generator), the foundational pages (`@jairus/portal-pages`, `@jairus/admin-pages`) | starter releases only |
| **Product** | the product team | `branding` config, its own domain plugins (`plugins/<id>`: model, use-cases, tables, migrations, pages), its own adapters implementing core ports, the thin app shells (layouts, composition roots, route files) | the product |

A product consumes the core from a registry, so core code is not in the product's repo to edit.

### 2. Core is closed for modification, open for extension

Everything a product may need to vary is one of:

| Extension point | Examples |
|---|---|
| **Configuration** (`branding`) | name, palette or brand seed, radius, density, mobile mode, plans, policies, feature switches |
| **Ports** (product adapters) | another email or payment provider, implementing `EmailPort`, `BillingPort` |
| **Props and slots** | `AppShell` nav, actions, search, context; page sections; card renderers |
| **Plugin contributions** (`definePlugin`) | nav items, routes, permissions, tables and migrations, email templates, jobs; merged in the composition root |

**A change a product cannot make through these is a missing extension point, and therefore a
starter bug.** It is fixed in the core and released as a minor version, never patched in the product.

### 3. Theming: curated palettes and a validated brand seed

No product overrides tokens or writes raw colours. Two sanctioned sources:
- **Curated palettes** in `@jairus/ui`. New ones arrive through releases.
- **A brand seed** in `branding` (primary hue, chroma and lightness, optional signature accent,
  typefaces, radius). The *package's* generator expands it through the same tonal ladder and the
  same contrast rules (zero repairs, or the build fails).

The product supplies data, never CSS. Generator and ladder improvements reach every product on upgrade.

### 4. Foundational pages ship in packages

Sign-in and sign-up, password reset, account, members and invitations, organizations, billing,
and the admin console are SaaS foundation, so their improvements must reach every product. They ship
as page packages. A product app mounts each one with a one-line route file, the same pattern as plugin pages:

```tsx
// apps/portal/src/app/(workspace)/members/page.tsx
export { MembersPage as default } from "@jairus/portal-pages/members"
```

The product's apps hold only layouts, the composition root, route files and its own pages.

### 5. Database: two migration streams, backward-compatible changes

- Core migrations ship **inside** `db-postgres`, versioned with it. Product and plugin migrations
  live in the product.
- The migrate command applies the core stream first, then the product's.
- Products never alter core tables or `neon_auth`. They add side tables keyed by `org_id`
  (`businessTable()`, row-level security enforced).
- Core schema changes are **expand-then-contract**: add first, remove only in a major release
  after a deprecation period. An upgrade never breaks product data.

### 6. Distribution and versioning

- **Registry:** GitHub Packages (private), matching the private repository. Products authenticate
  with a read token.
- **One version for the platform:** every `@jairus/*` package is released together under one
  version ("Jairus 1.5"). Versions are tracked with Changesets (fixed group). Products record theirs
  in `jairus.json`.
- **Semantic versioning:**

  | Kind | Meaning |
  |---|---|
  | patch | fixes |
  | minor | new capability or extension point, backward compatible |
  | major | a breaking change |

  A major is announced a minor ahead through deprecation warnings, and ships with an upgrade
  guide and codemods.
- **Public API = `index.ts` exports** (the `exports` map). Deep imports are unsupported and blocked
  by lint. An API report per package makes accidental breaking changes fail CI.

### 7. Enforcement in products

- **The product lint config, shipped as a core package (`@jairus/config`), rejects:**
  - deep imports into `@jairus/*`
  - token redefinition (`--primary: …`) and raw colours in product code
  - imports of core internals
- **`jairus check`** (later run by the plugin's preflight) also rejects:
  - patched packages (`patch-package`, `pnpm patch`)
  - local copies of core code
- **Eject (the narrow escape hatch).** A product may eject one page or component by copying it
  into its own code. It is recorded in `jairus.json`, reported on every check, and excluded from
  upgrade guarantees. No silent forks.

### 8. The plugin is the control plane

Updated only once the starter is production-ready.

| Role | Behaviour |
|---|---|
| **Init** | Creates the product repo from the thin template, pinned to a Jairus version |
| **Extend** | Generates domain features from intent, **into the product zone only** |
| **Guard** | Runs `jairus check` as preflight on every command |
| **Upgrade** | At most once a day, at the start of a command, checks the registry for a newer release, then shows its notes: breaking changes, migrations, security fixes. Choices: **upgrade now**, **remind me later**, **skip this version**. Never automatic; majors need an explicit choice and the upgrade guide; security releases are highlighted. On upgrade: bump versions, run codemods, apply core migrations, run the product's gate. If the gate fails, roll back and report. |

### 9. Upgrade proof before every release

`examples/demo-product` is a small product with a sample domain plugin, extending only through the
sanctioned points. Before release N+1, CI installs the demo product on release N, upgrades it to
the N+1 build, applies migrations, and runs its gate. A failure blocks the release. The demo
product is also the reference for "how a product extends the starter".

## Consequences

**Positive**
- Improvements reach every product by a version bump.
- Products keep their domain code untouched across upgrades.
- Accessibility, contrast and security properties stay proven, because products cannot override them.

**Costs, accepted**
- Every package needs a deliberate public API and rich extension points; we commit to releasing
  missing ones quickly.
- Foundational pages must be built as configurable packages, not app-local pages.
- Release discipline: changesets, API reports, codemods, the demo-product upgrade run.
- Products need a registry token.

**Rejected**
- Clone-and-merge upgrades: conflicts wherever a product touched starter code.
- Products overriding tokens or components inline: unprovable accessibility and broken upgrades.
- Automatic upgrades: the product owner decides.

## Implementation plan (each step is a reviewable package change)

1. **Public API audit:** every package exports only through `index.ts` and its `exports` map; API
   reports in CI.
2. **Extension points:** `definePlugin` contributions (nav, routes, permissions, emails, jobs,
   tables) merged in the composition roots; hard-coded lists become contributions.
3. **`db-postgres`:** ship core migrations in the package; a two-stream migrate runner;
   `businessTable()` for product tables.
4. **`@jairus/ui`:** the brand seed (branding → package generator → CSS at build), the product lint
   rules for tokens.
5. **Page packages:** `@jairus/portal-pages` and `@jairus/admin-pages`, built instead of app-local pages.
6. **Release pipeline:** Changesets (fixed group), publish to GitHub Packages, `jairus.json`
   version record.
7. **`examples/demo-product`** and the upgrade-proof CI job.
8. **`jairus check`:** product-side enforcement, later called by the plugin.
9. **`jairus-plugin`:** init, extend, guard, upgrade (after the starter is production-ready).

Steps 1 to 4 adjust packages that already exist. Steps 5 to 7 shape the apps, which are not built
yet; the mobile work in `@jairus/ui` proceeds in parallel and is unaffected.
