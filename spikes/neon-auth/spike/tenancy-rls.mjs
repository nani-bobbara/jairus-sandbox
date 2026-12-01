// Check 8B: our own multi-tenancy on top of Neon Auth identities.
//  - app.organization, app.membership (users = neon_auth."user".id, no FK into neon_auth)
//  - app.note: a business table, org_id NOT NULL, RLS ENABLE + FORCE, policy via a SECURITY DEFINER helper
//  - app_user reads only the active organization's rows, only as a member; unset scope → nothing
//  - app.member_directory returns co-members' names/emails from neon_auth."user"
// Spike branch only. Usage: node --env-file=.env.db spike/tenancy-rls.mjs
import { randomBytes } from "node:crypto"
import postgres from "postgres"

const owner = postgres(process.env.OWNER_DIRECT_URL, { max: 1, onnotice: () => {} })
const appPassword = randomBytes(24).toString("base64url")

const users = await owner`select id, email from neon_auth."user" where email in ('member1@spike.test','staff1@spike.test')`
const member1 = users.find((u) => u.email === "member1@spike.test").id
const staff1 = users.find((u) => u.email === "staff1@spike.test").id
const ACME = "00000000-0000-4000-8000-00000000acme".replace("acme", "0a0e")
const GLOBEX = "00000000-0000-4000-8000-000000000b0b"

await owner.unsafe(`
  create table if not exists app.organization (id uuid primary key, name text not null);
  alter table app.membership drop constraint if exists membership_org_fk;
  alter table app.membership add constraint membership_org_fk foreign key (org_id) references app.organization(id);

  create table if not exists app.note (
    id bigint generated always as identity primary key,
    org_id uuid not null references app.organization(id),
    body text not null
  );
  create index if not exists note_org_idx on app.note(org_id);

  -- Membership check without recursing through RLS; fixed search_path.
  create or replace function app.is_org_member(org uuid) returns boolean
    language sql stable security definer set search_path = '' as $$
      select exists (
        select 1 from app.membership m
        where m.org_id = org
          and m.user_id = nullif(current_setting('app.user_id', true), '')::uuid)
    $$;
  revoke all on function app.is_org_member(uuid) from public;
  grant execute on function app.is_org_member(uuid) to app_user;

  alter table app.note enable row level security;
  alter table app.note force row level security;
  drop policy if exists note_org on app.note;
  create policy note_org on app.note
    using (org_id = nullif(current_setting('app.org_id', true), '')::uuid and app.is_org_member(org_id))
    with check (org_id = nullif(current_setting('app.org_id', true), '')::uuid and app.is_org_member(org_id));
  grant select, insert on app.note to app_user;
`)
await owner.unsafe(`alter role app_user password '${appPassword}'`)

await owner`delete from app.note`
await owner`delete from app.membership`
await owner`delete from app.organization`
await owner`insert into app.organization (id, name) values (${ACME}, 'Acme'), (${GLOBEX}, 'Globex')`
await owner`insert into app.membership (org_id, user_id, role) values
  (${ACME}, ${member1}, 'owner'), (${ACME}, ${staff1}, 'member'), (${GLOBEX}, ${staff1}, 'owner')`
await owner`insert into app.note (org_id, body) values (${ACME}, 'acme secret 1'), (${ACME}, 'acme secret 2'), (${GLOBEX}, 'globex secret')`

const u = new URL(process.env.OWNER_DIRECT_URL)
u.username = "app_user"
u.password = appPassword
const app = postgres(u.href, { max: 1, onnotice: () => {} })

// One transaction per scope, like DbPort.withOrg: set_config(..., true) is transaction-local.
const scoped = (userId, orgId, fn) =>
  app.begin(async (tx) => {
    if (userId) await tx`select set_config('app.user_id', ${userId}, true)`
    if (orgId) await tx`select set_config('app.org_id', ${orgId}, true)`
    return fn(tx)
  })
const show = async (label, fn) => {
  try { console.log(`  ${label}:`, JSON.stringify(await fn())) }
  catch (e) { console.log(`  ${label}: ERROR ${e.message}`) }
}

try {
  console.log("as app_user (RLS enforced):")
  await show("member1 in Acme → notes", () => scoped(member1, ACME, (tx) => tx`select body from app.note order by id`))
  await show("member1 claims Globex (not a member) → notes", () => scoped(member1, GLOBEX, (tx) => tx`select body from app.note`))
  await show("staff1 in Globex → notes", () => scoped(staff1, GLOBEX, (tx) => tx`select body from app.note`))
  await show("no scope set → notes", () => scoped(null, null, (tx) => tx`select body from app.note`))
  await show("member1 in Acme inserts into Globex", () => scoped(member1, ACME, (tx) => tx`insert into app.note (org_id, body) values (${GLOBEX}, 'cross-tenant write') returning id`))
  await show("member1 in Acme inserts into Acme", () => scoped(member1, ACME, (tx) => tx`insert into app.note (org_id, body) values (${ACME}, 'legit write') returning id`))
  await show("member1 → member_directory (co-members)", () => scoped(member1, null, (tx) => tx`select email from app.member_directory order by email`))
  await show("staff1 → member_directory (co-members)", () => scoped(staff1, null, (tx) => tx`select email from app.member_directory order by email`))
  await show("no scope → member_directory", () => scoped(null, null, (tx) => tx`select email from app.member_directory`))
  await show("app_user reads app.organization (not granted)", () => scoped(member1, ACME, (tx) => tx`select name from app.organization`))
} finally {
  await app.end()
  await owner.end()
}
