# 0001 — Neon Managed Better Auth, validated by spike

- **Status:** accepted (2026-10-13)
- **Spike:** `neon-auth-spike/` (outside this repo), Neon project `neon-auth-spike`, branch
  `spike-neon-auth`, `@neondatabase/auth` 0.6.0-beta, Next.js 16.4.0 with Cache Components.
- **Deferred:** Neon Auth webhooks (signature verification, event order, branded email delivery).
  They are validated in the real implementation, on a deployed preview with a public URL.

## Decision

Authentication is Neon Managed Better Auth (see root README §6). Each finding below was proven
on a real Neon branch. The design changes it caused are already in the package and app READMEs.

## Findings and the design changes they caused

| # | Finding (evidence) | Design change |
|---|---|---|
| F1 | `neon_auth` holds 9 tables (`user`, `session`, `account`, `verification`, `jwks`, `organization`, `member`, `invitation`, `project_config`). They are owned by role `neon_auth`, have **RLS off**, and use **uuid** ids. | Domain ids are uuid. We never alter `neon_auth`. |
| F2 | **`neondb_owner` is a member of role `neon_auth`**: it can read `jwks.privateKey` (token signing keys) and `project_config`. | The admin app's privileged connection uses a dedicated **`app_admin`** role (bypasses RLS on `app` only, not a member of `neon_auth`). `neondb_owner` is used only by `apps/cli` (migrations, provisioning). |
| F3 | `app_user` is denied the whole `neon_auth` schema. An owner-defined `security_barrier` view over `neon_auth."user"` works, returns co-members only, and returns **nothing** without `app.user_id`. | `app.member_directory` confirmed as designed. |
| F4 | Server-side `signUp` / `signIn` through the SDK works, but Neon requires an **`Origin`** header (trusted-domain check). Browsers send it on every server-action POST. | Sign-in/up stay server actions; tests send `Origin`. |
| F5 | Under Cache Components the page is **partially prerendered** (static shell + streamed session) without `force-dynamic`. The SDK logs misleading "cookie validation error" warnings while prerendering. | `auth-neon`'s logger filters prerender-time rejections. |
| F6 | **A revoked session crashes a Server Component.** `getSession()` tries to clear cookies, which Next forbids outside actions and route handlers. With `auth.middleware()` in `proxy.ts`, the stale session is redirected (307) and nothing crashes. | **`proxy.ts` running Neon's middleware is mandatory.** Session refresh and cleanup happen only there; Server Components only read. |
| F7 | **Neon does not separate the apps.** Our admin instance accepted the portal's session token (one user pool and token per branch); the cookie secret only signs the 5-minute cache cookie. On localhost both apps share cookies. | Separation = separate domains + our audience checks (F9). Never set a shared cookie domain. |
| F8 | After ban + revoke, the **cached** session cookie still reported "signed in, not banned" until it expired. The token alone was rejected at once. | Guards check `app.user_profile` (suspension, audience) **every request**. The admin app uses a 60 s session cache. Suspension proven immediate (F9-H). |
| F9 | Cross-app matrix, all passing:<br>A/B — a wrong-app sign-in is refused **before** Neon is called (no session row created).<br>C — same response as a wrong password.<br>F/G — a wrong-app session is treated as signed out.<br>H — suspension takes effect on the next request. | Audience pre-check `app.account_audience(email)`, post-check, and the per-request guard `app.user_audience(user_id)` (`staff` / `member` / `suspended`), all `SECURITY DEFINER`, executed by `app_user`. |
| F10 | A user without a profile row (sign-up before `user.created` arrives) is refused by the post-check. | The portal's sign-in **creates the member profile** when missing. The admin app never does (staff come only from `createStaff`). |
| F11 | The admin API works on a staff session: list, create, remove, ban, unban, revoke sessions. A member gets 403. Role grant: `PUT /projects/{p}/branches/{b}/auth/users/{id}/role` with `{"roles":["admin"]}`. | `apps/cli` uses that endpoint for the first admin. |
| F12 | Error codes are ambiguous: `feature_not_supported` (403) for "banned", "not allowed" and "Invalid redirectURL". | `auth-neon` maps errors by status **and** message. |
| F13 | Password reset: the link redirects to the `redirectTo` the requesting app passed. An untrusted target is refused. An unknown email gets the same response as a known one. | `redirectTo` = the requesting app's `APP_URL`. |
| F14 | Neon rate-limits per account, in a short window (about 8 failures → 429 for 1–2 minutes). It is not shared across our server's IP. | Accepted: an attacker can briefly lock out one account. We keep our own per-IP limit on sign-in actions. |
| F15 | The organization plugin works (create, list, invite) but has only owner/admin/member (`ROLE_NOT_FOUND` otherwise), and its data sits outside our transactions and RLS. | Our own tenancy in `app` stays (proven: cross-tenant reads/writes blocked, no scope → no rows). The plugin is switched off. |
| F16 | Cookie names are `__Secure-neon-auth.session_token` and `__Secure-neon-auth.local.session_data` (the docs say `neonauth`). The token is valid 7 days. | Never hard-code cookie names; the SDK owns them. |

## Consequences

- Positive: no auth infrastructure to run; auth branches with the database; every security property we
  need is enforced by our own layers and proven.
- Accepted:
  - a pre-1.0 SDK (pinned, behind ports)
  - short per-account lockouts
  - sign-ups possible directly against Neon's public URL (handled by the profile fallback and the sign-up policy)
  - IP Allow unavailable
- Follow-up: validate webhooks on the first deployed preview before enabling branded email in production.
