import postgres from "postgres";
import { spikeApp } from "@/lib/auth";

// Runtime role (RLS-bound, no access to neon_auth). Pooled URL → prepared statements off.
const db = postgres(process.env.APP_USER_URL!, { max: 2, prepare: false });

type Audience = "staff" | "member" | "suspended" | null;

/** The audience this app admits. */
export const expectedAudience = spikeApp === "admin" ? "staff" : "member";

/** Before sign-in: the audience of an email (null when unknown). */
export async function audienceOfEmail(email: string): Promise<Audience> {
  const [row] = await db`select app.account_audience(${email}) as audience`;
  return (row?.audience ?? null) as Audience;
}

/** For an existing session: the audience of a user id (null when no profile). */
export async function audienceOfUser(userId: string): Promise<Audience> {
  const [row] = await db`select app.user_audience(${userId}::uuid) as audience`;
  return (row?.audience ?? null) as Audience;
}

/** One message for wrong password, wrong app, suspended — no account enumeration. */
export const SIGN_IN_FAILED = { code: "invalid_credentials", status: 401, message: "Invalid email or password" };
