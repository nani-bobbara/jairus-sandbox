// Prepares cross-app isolation for the spike instances:
//  - app.user_audience(uuid) → 'staff' | 'member' | NULL (for guards checking an existing session)
//  - a stable app_user password, written to .env.db as APP_USER_URL (git-ignored)
// Spike branch only. Usage: node --env-file=.env.db spike/setup-audience-guard.mjs
import { randomBytes } from "node:crypto"
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import postgres from "postgres"

const owner = postgres(process.env.OWNER_DIRECT_URL, { max: 1, onnotice: () => {} })
try {
  await owner.unsafe(`
    create or replace function app.user_audience(p_user uuid) returns text
      language sql stable security definer set search_path = '' as $$
        select case
          when p.suspended_at is not null then 'suspended'
          when p.staff_role is not null then 'staff'
          else 'member' end
        from app.user_profile p where p.user_id = p_user
      $$;
    revoke all on function app.user_audience(uuid) from public;
    grant execute on function app.user_audience(uuid) to app_user;
  `)
  const password = randomBytes(24).toString("base64url")
  await owner.unsafe(`alter role app_user password '${password}'`)
  const pooled = new URL(process.env.OWNER_POOLED_URL)
  pooled.username = "app_user"
  pooled.password = password
  const env = readFileSync(".env.db", "utf8").split("\n").filter((l) => l && !l.startsWith("APP_USER_URL="))
  writeFileSync(".env.db", [...env, `APP_USER_URL=${pooled.href}`].join("\n") + "\n", { mode: 0o600 })
  for (const f of [".env.portal", ".env.admin"]) {
    const lines = readFileSync(f, "utf8").split("\n").filter((l) => l && !l.startsWith("APP_USER_URL="))
    writeFileSync(f, [...lines, `APP_USER_URL=${pooled.href}`].join("\n") + "\n", { mode: 0o600 })
  }
  console.log("app.user_audience ready; APP_USER_URL written to .env.db, .env.portal, .env.admin")
} finally {
  await owner.end()
}
void appendFileSync
