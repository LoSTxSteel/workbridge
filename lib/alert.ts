import { LEGAL } from "./legal";

/**
 * Emails the Worksbridge team (plain text, via Resend) when something needs a person: a payment update failed, a firm signed up.
 * Does nothing until RESEND_API_KEY is set in Netlify, and never throws: an alert must not break the page or webhook that sent it.
 */
export async function sendAlert(subject: string, text: string): Promise<boolean> {
  return sendEmail({ to: process.env.ALERT_TO ?? LEGAL.email, subject: `[Worksbridge] ${subject}`, text, from: process.env.ALERT_FROM ?? "Worksbridge alerts <alerts@worksbridge.co.uk>" });
}

export type Email = { to: string; subject: string; text: string; from?: string; replyTo?: string; attachments?: { filename: string; content: Uint8Array }[] };

/** One plain-text email through Resend. False (never throws) if there's no key or it fails. */
export async function sendEmail(m: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: m.from ?? "Worksbridge <hello@worksbridge.co.uk>",
        to: [m.to],
        subject: m.subject.slice(0, 200),
        text: m.text.slice(0, 5000), // plain text only: values typed by the public can't become links or HTML
        ...(m.replyTo ? { reply_to: m.replyTo } : {}),
        ...(m.attachments ? { attachments: m.attachments.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })) } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error("email: Resend refused", res.status);
    return res.ok;
  } catch (e) {
    console.error("email: not sent", String(e));
    return false;
  }
}
