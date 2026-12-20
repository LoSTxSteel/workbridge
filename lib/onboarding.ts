// Trial check-in emails: day 2 ("need a hand setting up?") and day 10 ("your trial ends soon").
// Pure functions; the daily Netlify job (netlify/functions/onboarding-emails.mts) does the sending.
import { LEGAL } from "./legal";

export type Firm = { id: string; name: string; created_at: string; trial_ends_at: string | null; setup_completed_at: string | null; is_demo: boolean; status: string; billing_status: string };
export type Kind = "day2" | "day10";

const DAY = 86_400_000;

/** Which emails are due today. A few days' window, so a missed run still sends, but never twice (`sent` holds "id:kind"). */
export function dueEmails(firms: Firm[], sent: Set<string>, now: Date): { firm: Firm; kind: Kind }[] {
  const out: { firm: Firm; kind: Kind }[] = [];
  for (const f of firms) {
    if (f.is_demo || f.status !== "active") continue;
    const age = Math.floor((now.getTime() - Date.parse(f.created_at)) / DAY);
    if (age >= 2 && age < 6 && !sent.has(`${f.id}:day2`)) out.push({ firm: f, kind: "day2" });
    if (age >= 10 && age < 14 && f.billing_status === "trialing" && !sent.has(`${f.id}:day10`)) out.push({ firm: f, kind: "day10" });
  }
  return out;
}

export function onboardingEmail(kind: Kind, f: Firm, now: Date) {
  const sign = `\n\nKenny Holmes\nWorksbridge, Newton Aycliffe\n${LEGAL.email}\n\nYou're getting this because you started a Worksbridge trial. Reply "stop" and we won't send any more of these.`;
  if (kind === "day2") {
    const started = f.setup_completed_at
      ? "Good to see you've made a start."
      : "I noticed you haven't finished setting up yet, which is normal: most people get stuck on getting their lists in.";
    return {
      subject: "Need a hand getting set up?",
      text: `Hi,\n\nThanks for trying Worksbridge for ${f.name}. ${started}\n\nIf you've got customers, staff, vans or plant in a spreadsheet, just reply to this email with it attached and I'll import it for you, free. Or paste it in yourself under Settings, then Import data.\n\nA good first hour: add one live job, the people on it, and any plant you've got on hire. The dashboard fills itself in from there.\n\nhttps://worksbridge.co.uk/dashboard${sign}`,
    };
  }
  const left = f.trial_ends_at ? Math.max(0, Math.ceil((Date.parse(f.trial_ends_at) - now.getTime()) / DAY)) : 4;
  return {
    subject: `Your Worksbridge trial ends in ${left} day${left === 1 ? "" : "s"}`,
    text: `Hi,\n\nJust a heads-up: the free trial for ${f.name} ends in ${left} day${left === 1 ? "" : "s"}.\n\nTo keep going, choose a plan on the Plan & billing page. Nothing changes, and everything you've added stays put. If you don't choose a plan, your account becomes read-only. Nothing is deleted, and you can download all your data at any time.\n\nNot sure it's right for you yet? Reply and tell me what's missing. I read every reply.\n\nhttps://worksbridge.co.uk/billing${sign}`,
  };
}
