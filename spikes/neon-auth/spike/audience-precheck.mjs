// Check 6: audience pre-check before calling Neon sign-in.
// app.account_audience(email) → 'staff' | 'member' | NULL, via app.user_profile.staff_role, without
// granting app_user any access to neon_auth. Spike branch only.
// Usage: node --env-file=.env.db spike/audience-precheck.mjs
import { randomBytes } from "node:crypto"
import postgres from "postgres"

const owner = postgres(process.env.OWNER_DIRECT_URL, { max: 1, onnotice: () => {} })
const appPassword = randomBytes(24).toString("base64url")
const [staff] = await owner`select id from neon_auth."user" where email = 'staff1@spike.test'`
const [member] = await owner`select id from neon_auth."user" where email = 'member1@spike.test'`

await owner.unsafe(`
  create table if not exists app.user_profile (
    user_id uuid primary key,
    staff_role text,
    suspended_at timestamptz,
    created_at timestamptz not null default now()
  );
  create or replace function app.account_audience(p_email text) returns text
    language sql stable security definer set search_path = '' as $$
      select case when p.staff_role is not null then 'staff' else 'member' end
      from neon_auth."user" u
      left join app.user_profile p on p.user_id = u.id
      where lower(u.email) = lower(p_email)
    $$;
  revoke all on function app.account_audience(text) from public;
  grant execute on function app.account_audience(text) to app_user;
`)
await owner.unsafe(`alter role app_user password '${appPassword}'`)
await owner`insert into app.user_profile (user_id, staff_role) values (${staff.id}, 'super-admin')
            on conflict (user_id) do update set staff_role = excluded.staff_role`
await owner`insert into app.user_profile (user_id) values (${member.id}) on conflict do nothing`

const u = new URL(process.env.OWNER_DIRECT_URL)
u.username = "app_user"
u.password = appPassword
const app = postgres(u.href, { max: 1, onnotice: () => {} })
try {
  for (const email of ["staff1@spike.test", "MEMBER1@spike.test", "nobody@spike.test"]) {
    const [r] = await app`select app.account_audience(${email}) as audience`
    console.log(`  ${email} → ${r.audience}`)
  }
  try { await app`select email from neon_auth."user" limit 1`; console.log("  direct neon_auth read: ALLOWED (unexpected)") }
  catch (e) { console.log("  direct neon_auth read:", e.message) }
} finally {
  await app.end()
  await owner.end()
}
