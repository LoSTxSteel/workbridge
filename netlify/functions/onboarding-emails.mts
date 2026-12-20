// Daily at 09:10 UTC: send trial check-in emails (day 2 and day 10) to each new firm's owner.
// Runs on Netlify with the server-only Supabase key; nothing here reaches a browser.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../../lib/supabase/config";
import { dueEmails, onboardingEmail, type Firm } from "../../lib/onboarding";
import { sendEmail } from "../../lib/alert";
import { LEGAL } from "../../lib/legal";

export const config = { schedule: "10 9 * * *" };

export default async () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key || !process.env.RESEND_API_KEY) return new Response("not configured", { status: 200 });
  const db = createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const since = new Date(Date.now() - 15 * 86_400_000).toISOString();
  const [{ data: firms }, { data: sent }] = await Promise.all([
    db.from("businesses").select("id, name, created_at, trial_ends_at, setup_completed_at, is_demo, status, billing_status").gte("created_at", since),
    db.from("onboarding_emails").select("business_id, kind"),
  ]);
  const now = new Date();
  const due = dueEmails((firms ?? []) as Firm[], new Set((sent ?? []).map((s) => `${s.business_id}:${s.kind}`)), now);
  let count = 0;
  for (const { firm, kind } of due) {
    const { data: owner } = await db.from("members").select("user_id").eq("business_id", firm.id).eq("role", "owner").limit(1).maybeSingle();
    const email = owner ? (await db.auth.admin.getUserById(owner.user_id)).data.user?.email : null;
    if (!email) continue;
    // Claim it first, so two runs can never send the same email twice.
    const { error } = await db.from("onboarding_emails").insert({ business_id: firm.id, kind });
    if (error) continue;
    const m = onboardingEmail(kind, firm, now);
    if (await sendEmail({ to: email, from: `Kenny at Worksbridge <${LEGAL.email}>`, replyTo: LEGAL.email, ...m })) count++;
    else await db.from("onboarding_emails").delete().eq("business_id", firm.id).eq("kind", kind); // try again tomorrow
  }
  return new Response(`sent ${count} of ${due.length}`);
};
