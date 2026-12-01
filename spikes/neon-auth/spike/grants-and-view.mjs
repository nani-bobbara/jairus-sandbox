// Check 1b: can our design hold on Managed Better Auth's schema?
//  - an `app` schema with a minimal membership table
//  - app.member_directory: owner-defined security_barrier view over neon_auth."user" (needed columns only)
//  - app_user (NOBYPASSRLS) may read the view, but NOT neon_auth tables directly (user, jwks, session)
//  - a candidate privileged role (app_admin) that is NOT a member of neon_auth
// Runs against the spike branch only. Usage: node --env-file=.env.db spike/grants-and-view.mjs
import { randomBytes } from "node:crypto"
import postgres from "postgres"

const owner = postgres(process.env.OWNER_DIRECT_URL, { max: 1, onnotice: () => {} })
const appPassword = randomBytes(24).toString("base64url")
const asRole = (role, password) => {
  const u = new URL(process.env.OWNER_DIRECT_URL)
  u.username = role
  u.password = password
  return postgres(u.href, { max: 1, onnotice: () => {} })
}
const attempt = async (label, fn) => {
  try {
    const rows = await fn()
    console.log(`  ALLOWED  ${label}${Array.isArray(rows) ? ` (${rows.length} rows)` : ""}`)
  } catch (e) {
    console.log(`  DENIED   ${label} — ${e.message}`)
  }
}

try {
  await owner.unsafe(`
    create schema if not exists app;
    create table if not exists app.membership (
      org_id uuid not null,
      user_id uuid not null,
      role text not null,
      primary key (org_id, user_id)
    );
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'app_user') then
        create role app_user login nobypassrls;
      end if;
    end $$;
  `)
  await owner.unsafe(`alter role app_user password '${appPassword}'`)
  await owner.unsafe(`
    grant usage on schema app to app_user;
    grant select on app.membership to app_user;

    -- Co-members of the caller (app.user_id), exposing only what pages need.
    create or replace view app.member_directory with (security_barrier = true) as
      select u.id, u.name, u.email, u.image
      from neon_auth."user" u
      where exists (
        select 1 from app.membership mine
        join app.membership theirs on theirs.org_id = mine.org_id
        where mine.user_id = nullif(current_setting('app.user_id', true), '')::uuid
          and theirs.user_id = u.id);
    grant select on app.member_directory to app_user;
  `)
  const [viewOwner] = await owner`
    select r.rolname from pg_class c join pg_roles r on r.oid = c.relowner
    where c.oid = 'app.member_directory'::regclass`
  console.log("view created, owner:", viewOwner.rolname)

  const app = asRole("app_user", appPassword)
  try {
    console.log("\nas app_user:")
    await attempt("select app.member_directory (no app.user_id set)", () => app`select * from app.member_directory`)
    await attempt("select neon_auth.user directly", () => app`select id from neon_auth."user" limit 1`)
    await attempt("select neon_auth.jwks", () => app`select id from neon_auth.jwks limit 1`)
    await attempt("select neon_auth.session", () => app`select id from neon_auth.session limit 1`)
    await attempt("select neon_auth.project_config", () => app`select id from neon_auth.project_config limit 1`)
  } finally {
    await app.end()
  }

  console.log("\nas neondb_owner (what the admin app's owner connection could reach today):")
  await attempt("select neon_auth.jwks (private signing keys)", () => owner`select id from neon_auth.jwks`)
  await attempt("select neon_auth.project_config", () => owner`select id from neon_auth.project_config`)
} finally {
  await owner.end()
}
