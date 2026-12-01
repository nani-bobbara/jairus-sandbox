import { auth } from "@/lib/auth";

// Server-side sign-up through the SDK (same call a server action makes).
export async function POST(request: Request) {
  const { name, email, password } = await request.json();
  const { data, error } = await auth.signUp.email({ name, email, password });
  return Response.json({ ok: !error, userId: data?.user?.id ?? null, error: error ? { code: error.code, status: error.status, message: error.message } : null });
}
