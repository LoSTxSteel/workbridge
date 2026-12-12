// Server-only Supabase connection with the secret key, for the few things a user can't do for themselves
// (sending invite emails, clearing a lost 2FA phone). Never import this from browser code.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key || typeof window !== "undefined") return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
