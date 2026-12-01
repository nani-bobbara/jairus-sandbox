import { auth } from "@/lib/auth";

// Password-reset request through the server SDK, with a caller-chosen redirect target.
export async function POST(request: Request) {
  const { email, redirectTo } = await request.json();
  const { data, error } = await auth.requestPasswordReset({ email, redirectTo });
  return Response.json({ ok: !error, data, error: error ? { code: error.code, status: error.status, message: error.message } : null });
}
