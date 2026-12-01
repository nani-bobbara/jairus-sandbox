import { auth } from "@/lib/auth";
import { audienceOfEmail, audienceOfUser, expectedAudience, SIGN_IN_FAILED } from "@/lib/audience";

const fail = (stage: string) => Response.json({ ok: false, userId: null, error: SIGN_IN_FAILED, stage });

// Server-side sign-in with the audience rule (what the apps' sign-in actions will do).
export async function POST(request: Request) {
  const { email, password } = await request.json();

  // 1. Pre-check: an account of the other app never reaches Neon, so no session is created.
  const audience = await audienceOfEmail(email);
  if (audience !== null && audience !== expectedAudience) return fail("pre-check");

  const { data, error } = await auth.signIn.email({ email, password });
  if (error) return error.status === 429 ? Response.json({ ok: false, userId: null, error: { code: error.code, status: 429, message: error.message } }) : fail("neon");

  // 2. Post-check (defence in depth): wrong audience or no profile → sign out at once.
  const after = await audienceOfUser(data.user.id);
  if (after !== expectedAudience) {
    await auth.signOut();
    return fail("post-check");
  }
  return Response.json({ ok: true, userId: data.user.id, error: null });
}
