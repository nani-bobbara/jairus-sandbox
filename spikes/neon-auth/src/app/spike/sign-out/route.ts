import { auth } from "@/lib/auth";

export async function POST() {
  const { error } = await auth.signOut();
  return Response.json({ ok: !error, error: error ? { code: error.code, message: error.message } : null });
}
