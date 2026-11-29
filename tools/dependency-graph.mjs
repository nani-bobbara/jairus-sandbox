// The allowed dependency graph between workspace packages. Used only to draw the repo map;
// boundaries are enforced by ESLint (root eslint.config.mjs and @jairus/config/eslint-boundaries).

const PROVIDER = ["@jairus/domain", "@jairus/infra-kit", "@jairus/observability-otel"]
/** Every package in packages/infra (vendor SDKs allowed only here). */
export const PROVIDERS = [
  "@jairus/infra-kit",
  "@jairus/observability-otel",
  "@jairus/db-postgres",
  "@jairus/auth-neon",
  "@jairus/billing-stripe",
  "@jairus/email-resend",
  "@jairus/jobs-inline",
  "@jairus/rate-limit-memory",
  "@jairus/errors-sentry",
]

/** Package → the workspace packages it may depend on at runtime. `@jairus/config` is tooling and
 *  allowed as a devDependency everywhere. Plugins (`@product/plugin-*`, and any `@jairus/plugin-*` the
 *  starter ships) follow the "plugin" rule. */
export const ALLOWED_DEPENDENCIES = {
  "@jairus/config": [],
  "@jairus/domain": [],
  "@jairus/application": ["@jairus/domain"],
  "@jairus/branding": ["@jairus/domain"],
  // Product zone (decision 0002): the product's own configuration.
  "@product/branding": ["@jairus/branding", "@jairus/domain"],
  "@jairus/guards": ["@jairus/domain"],
  "@jairus/ui": [],
  // The plugin contract: typed by the domain's open registries (decision 0003).
  "@jairus/plugin-kit": ["@jairus/domain"],
  // Test doubles for the domain ports: a devDependency of tests.
  "@jairus/testing": ["@jairus/domain"],
  "@jairus/infra-kit": ["@jairus/domain"],
  "@jairus/observability-otel": ["@jairus/domain", "@jairus/infra-kit"],
  "@jairus/db-postgres": PROVIDER,
  "@jairus/auth-neon": PROVIDER,
  "@jairus/billing-stripe": PROVIDER,
  "@jairus/email-resend": PROVIDER,
  "@jairus/jobs-inline": PROVIDER,
  "@jairus/rate-limit-memory": PROVIDER,
  "@jairus/errors-sentry": PROVIDER,
  // The apps compose the product's plugins (`@product/plugin-*`, a prefix rule).
  portal: ["@jairus/domain", "@jairus/application", "@jairus/guards", "@jairus/ui", "@jairus/branding", "@product/branding", "@jairus/plugin-kit", "@jairus/config", "@product/plugin-*", ...PROVIDERS],
  admin: ["@jairus/domain", "@jairus/application", "@jairus/guards", "@jairus/ui", "@jairus/branding", "@product/branding", "@jairus/plugin-kit", "@jairus/config", "@product/plugin-*", ...PROVIDERS],
  cli: ["@jairus/domain", "@jairus/branding", "@product/branding", "@jairus/plugin-kit", "@jairus/config", "@jairus/db-postgres", "@jairus/auth-neon", "@product/plugin-*"],
  plugin: ["@jairus/domain", "@jairus/application", "@jairus/infra-kit", "@jairus/plugin-kit"],
  // The design review and app mocks (dev-tools/design): private tooling that shows @jairus/ui.
  "design-review": ["@jairus/ui"],
  // Developer tooling (dev-tools/tools): private; nothing else may depend on it.
  "repo-tools": [],
}
