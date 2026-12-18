# spikes/neon-auth

Exercises Neon Managed Better Auth with two apps (portal and admin) on one Neon project: sign-up,
sign-in, sign-out, password reset, the admin API, audience separation between the apps, and
tenancy row-level security. The rules it established are in jairus-packages' `@hey-jairus/auth-neon`
README and jairus-starter's README (security model).

## Layout

- `src/app/api/auth/[...path]/route.ts`: the auth route handler
- `src/app/spike/*`: the routes that exercise each flow
- `src/lib/`: the auth client and the audience guard
- `spike/*.mjs`: database scripts (schema inspection, grants, RLS, session counts)

## Running it

1. `pnpm install`
2. Provide the variables locally, in gitignored `.env*` files (never committed). They point at a
   Neon development project:

   | Variable | Read by | What it is |
   |---|---|---|
   | `NEON_AUTH_BASE_URL` | the apps | the project's Neon Auth URL |
   | `NEON_AUTH_COOKIE_SECRET` | the apps | the session cookie secret: a different one per instance |
   | `SPIKE_APP` | the apps | `portal` (the default) or `admin`; admin cookies are `SameSite=Strict` |
   | `SESSION_DATA_TTL` | the apps | optional, the cached session's lifetime in seconds (default 300) |
   | `APP_USER_URL` | the apps | the `app_user` connection, for the audience and tenancy checks |
   | `OWNER_DIRECT_URL`, `OWNER_POOLED_URL` | `spike/*.mjs` | the owner's connections, in `.env.db` |

3. Run one build as two instances, each with its own `SPIKE_APP` and cookie secret:
   the portal with `SPIKE_APP=portal pnpm dev -p 4001`, the admin with `SPIKE_APP=admin pnpm dev -p 4002`.
4. The database scripts run on their own: `node --env-file=.env.db spike/<script>.mjs` (each states
   what it reads or changes in its first lines; run them against the spike branch only).
