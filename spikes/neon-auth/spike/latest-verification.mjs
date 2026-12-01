// Prints the newest neon_auth.verification row's identifier and a masked value, and writes the
// raw value to .jars/reset-token (git-ignored) for the redirect test. Spike branch only.
import { writeFileSync } from "node:fs"
import postgres from "postgres"

const sql = postgres(process.env.OWNER_DIRECT_URL, { max: 1 })
try {
  const rows = await sql`select identifier, value, "expiresAt" from neon_auth.verification order by "createdAt" desc limit 3`
  for (const r of rows) console.log("identifier:", r.identifier, "| value:", String(r.value).slice(0, 6) + "…", "| expires:", r.expiresAt.toISOString())
  const reset = rows.find((r) => String(r.identifier).startsWith("reset-password:"))
  if (reset) writeFileSync(".jars/reset-token", String(reset.identifier).slice("reset-password:".length), { mode: 0o600 })
  console.log(reset ? "reset token saved (from identifier)" : "no reset-password row")
} finally {
  await sql.end()
}
