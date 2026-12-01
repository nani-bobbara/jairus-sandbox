import { Suspense } from "react";
import { auth, spikeApp } from "@/lib/auth";
import { audienceOfUser, expectedAudience } from "@/lib/audience";

// Cache Components: the static shell prerenders; the session is read at request time
// inside <Suspense>. No `export const dynamic`.
export default function Home() {
  return (
    <main className="p-8 font-mono text-sm">
      <h1 className="text-lg font-semibold">neon-auth-spike — {spikeApp}</h1>
      <Suspense fallback={<p>loading session…</p>}>
        <SessionView />
      </Suspense>
    </main>
  );
}

async function SessionView() {
  const { data, error } = await auth.getSession();
  // Guard: a session of the other app (or a suspended account) counts as signed out.
  const audience = data?.user ? await audienceOfUser(data.user.id) : null;
  const admitted = Boolean(data?.user) && audience === expectedAudience;
  const view = {
    signedIn: admitted,
    neonSession: Boolean(data?.user),
    audience,
    userId: data?.user?.id ?? null,
    email: data?.user?.email ?? null,
    role: (data?.user as { role?: string } | undefined)?.role ?? null,
    banned: (data?.user as { banned?: boolean } | undefined)?.banned ?? null,
    error: error?.message ?? null,
  };
  return <pre id="session">{JSON.stringify(view)}</pre>;
}
