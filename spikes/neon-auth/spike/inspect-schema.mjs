// Check 1: what Managed Better Auth created in neon_auth — tables, columns, owners, grants,
// RLS state — and who we are. Read-only. Usage: node --env-file=.env.db spike/inspect-schema.mjs
import postgres from "postgres"

const sql = postgres(process.env.OWNER_DIRECT_URL, { max: 1 })
try {
  const [me] = await sql`select current_user, session_user, version()`
  console.log("connected as:", me.current_user, "|", me.version.split(",")[0])

  const schemas = await sql`
    select n.nspname as schema, r.rolname as owner
    from pg_namespace n join pg_roles r on r.oid = n.nspowner
    where n.nspname not like 'pg_%' and n.nspname <> 'information_schema' order by 1`
  console.log("\nschemas:"); for (const s of schemas) console.log(" ", s.schema, "owner:", s.owner)

  const tables = await sql`
    select c.relname as table, r.rolname as owner, c.relkind, c.relrowsecurity as rls, c.relforcerowsecurity as force_rls
    from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_roles r on r.oid = c.relowner
    where n.nspname = 'neon_auth' and c.relkind in ('r','v','m','p') order by 1`
  console.log("\nneon_auth relations:")
  for (const t of tables) console.log(" ", t.table, `(${t.relkind})`, "owner:", t.owner, "rls:", t.rls, "force:", t.force_rls)

  const cols = await sql`
    select table_name, column_name, data_type, is_nullable
    from information_schema.columns where table_schema = 'neon_auth' order by table_name, ordinal_position`
  let current = ""
  for (const c of cols) {
    if (c.table_name !== current) { current = c.table_name; console.log(`\n  [${current}]`) }
    console.log(`    ${c.column_name}: ${c.data_type}${c.is_nullable === "NO" ? " not null" : ""}`)
  }

  const grants = await sql`
    select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) as privs
    from information_schema.role_table_grants where table_schema = 'neon_auth'
    group by grantee, table_name order by table_name, grantee`
  console.log("\nneon_auth grants:"); for (const g of grants) console.log(" ", g.table_name, "->", g.grantee, ":", g.privs)

  const roles = await sql`
    select rolname, rolsuper, rolbypassrls, rolcanlogin, pg_has_role(current_user, oid, 'member') as i_am_member
    from pg_roles where rolname not like 'pg_%' order by 1`
  console.log("\nroles:"); for (const r of roles) console.log(" ", r.rolname, "super:", r.rolsuper, "bypassrls:", r.rolbypassrls, "login:", r.rolcanlogin, "member-of(me):", r.i_am_member)

  const fks = await sql`
    select conrelid::regclass as tbl, conname, pg_get_constraintdef(oid) as def
    from pg_constraint where connamespace = 'neon_auth'::regnamespace and contype in ('f','p','u') order by 1`
  console.log("\nneon_auth constraints:"); for (const f of fks) console.log(" ", String(f.tbl), f.conname, f.def)
} finally {
  await sql.end()
}
