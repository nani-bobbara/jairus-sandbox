# spikes/neon-auth

Exercises Neon Managed Better Auth with two apps (portal and admin) on one Neon project: sign-up,
sign-in, sign-out, password reset, the admin API, audience separation between the apps, and
tenancy row-level security. The rules it established are in jairus-packages' `@jairus/auth-neon`
README and jairus-starter's README (security model).

## Layout

- `src/app/api/auth/[...path]/route.ts`: the auth route handler
- `src/app/spike/*`: the routes that exercise each flow
- `src/lib/`: the auth client and the audience guard
- `spike/*.mjs`: database scripts (schema inspection, grants, RLS, session counts)

## Running it

1. `pnpm install`
2. Provide the `.env.*` files locally (never committed). They point at a Neon development project.
3. `pnpm dev`
