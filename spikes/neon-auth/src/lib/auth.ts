import { createNeonAuth } from "@neondatabase/auth/next/server";

// One build, run as two instances (SPIKE_APP=portal on :4001, SPIKE_APP=admin on :4002),
// each with its own cookie secret — the two-app model of jairus-starter.
export const spikeApp = process.env.SPIKE_APP ?? "portal";

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
    sameSite: spikeApp === "admin" ? "strict" : "lax",
    sessionDataTtl: Number(process.env.SESSION_DATA_TTL ?? 300),
  },
  logLevel: "warn",
});
