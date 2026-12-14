import { LEGAL } from "@/lib/legal";

/**
 * Emails the Worksbridge team (plain text, via Resend) when something needs a person: a payment update failed, a firm signed up.
 * Does nothing until RESEND_API_KEY is set in Netlify, and never throws: an alert must not break the page or webhook that sent it.
 */
export async function sendAlert(subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.ALERT_FROM ?? "Worksbridge alerts <alerts@worksbridge.co.uk>",
        to: [process.env.ALERT_TO ?? LEGAL.email],
        subject: `[Worksbridge] ${subject}`.slice(0, 200),
        text: text.slice(0, 5000), // plain text only: values typed by the public can't become links or HTML
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("alert: Resend refused", res.status);
    return res.ok;
  } catch (e) {
    console.error("alert: not sent", String(e));
    return false;
  }
}
