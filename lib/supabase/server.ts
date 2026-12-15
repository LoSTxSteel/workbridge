import { cache } from "react";
import { cookies } from "next/headers";
import { DEVICE_COOKIE, mfaSessionExpired, TRUST_COOKIE } from "@/lib/trust";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

export type Role = "owner" | "admin" | "manager" | "employee";
export type BusinessStatus = "pending" | "active" | "rejected" | "suspended";
export type Member = {
  role: Role;
  full_name: string;
  business: { id: string; name: string; status: BusinessStatus; plan: string; billing_status: string; trial_ends_at: string | null; setup_completed_at: string | null; is_demo: boolean } | null;
};

/** Supabase client for server code. It acts as the logged-in user, so database security rules apply. */
export async function createClient() {
  const cookieStore = await cookies();
  const device = cookieStore.get(DEVICE_COOKIE)?.value; // a remembered device proves itself to the database with this
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    global: device ? { headers: { "x-wb-device": device } } : undefined,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, which can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** The logged-in user and their business membership, or null if nobody is logged in. Cached per request. */
export const getCurrentMember = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims(); // verifies the login token, not just reads the cookie
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: member } = await supabase
    .from("members")
    .select("role, full_name, business:businesses(id, name, status, plan, billing_status, trial_ends_at, setup_completed_at, is_demo)")
    .eq("user_id", userId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  return { userId, email: String(data.claims.email ?? ""), member: member as unknown as Member | null };
});

/** True when the user has 2FA switched on but hasn't entered a code yet this session. The database enforces the same rule. */
export async function needsMfa() {
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (!(data?.nextLevel === "aal2" && data.currentLevel !== "aal2")) return false;
  const { data: remembered } = await supabase.rpc("device_is_trusted"); // the database checks this device's token
  return remembered !== true;
}

/** True when a two-step login has run out: 12 hours, or 14 days on a remembered device (see lib/trust). */
export async function mfaExpired() {
  const { data } = await (await createClient()).auth.getClaims();
  return data ? mfaSessionExpired(data.claims as never, (await cookies()).get(TRUST_COOKIE)?.value) : false;
}

/** The demo firm is look-only: actions that reach outside the database (emails, Stripe, logins) check this. */
export async function inDemo(): Promise<boolean> {
  return (await getCurrentMember())?.member?.business?.is_demo === true;
}
export const DEMO_REFUSAL = "This is a demo, so nothing can be changed. Start your free trial to use it for real.";
