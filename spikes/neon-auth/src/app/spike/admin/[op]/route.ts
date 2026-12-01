import { auth } from "@/lib/auth";

// Neon admin API on the CALLER's session (the signed-in staff member's cookies).
// POST /spike/admin/<op> with a JSON body; the result or the error comes back as-is.
const ops = {
  "create-user": (b: { email: string; password: string; name: string }) =>
    auth.admin.createUser({ email: b.email, password: b.password, name: b.name, role: "user" }),
  ban: (b: { userId: string }) => auth.admin.banUser({ userId: b.userId, banReason: "spike" }),
  unban: (b: { userId: string }) => auth.admin.unbanUser({ userId: b.userId }),
  "revoke-sessions": (b: { userId: string }) => auth.admin.revokeUserSessions({ userId: b.userId }),
  "remove-user": (b: { userId: string }) => auth.admin.removeUser({ userId: b.userId }),
  "list-users": () => auth.admin.listUsers({ query: { limit: 10 } }),
} as const;

export async function POST(request: Request, { params }: RouteContext<"/spike/admin/[op]">) {
  const { op } = await params;
  const run = ops[op as keyof typeof ops];
  if (!run) return Response.json({ ok: false, error: "unknown op" }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  const { data, error } = await run(body);
  const summary = data && typeof data === "object"
    ? { keys: Object.keys(data), userId: (data as { user?: { id?: string } }).user?.id, total: (data as { total?: number }).total }
    : data;
  return Response.json({ ok: !error, data: summary, error: error ? { code: error.code, status: error.status, message: error.message } : null });
}
