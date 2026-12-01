// Prints the number of live Neon sessions per test user (proves whether a sign-in created one).
// Usage: node --env-file=.env.db spike/session-counts.mjs
import postgres from "postgres"

const sql = postgres(process.env.OWNER_DIRECT_URL, { max: 1 })
try {
  const rows = await sql`
    select u.email, count(s.id)::int as sessions
    from neon_auth."user" u left join neon_auth.session s on s."userId" = u.id and s."expiresAt" > now()
    where u.email in ('member1@spike.test', 'staff1@spike.test')
    group by u.email order by u.email`
  console.log(rows.map((r) => `${r.email}=${r.sessions}`).join("  "))
} finally {
  await sql.end()
}
