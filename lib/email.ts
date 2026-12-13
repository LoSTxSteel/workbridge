// Sends email through Resend's API (free tier). The key lives only in the server's environment.

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const EMAIL_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

/** The customer-facing email for a quote or invoice. Plain, branded with the business's own name. */
export function documentEmailHtml(p: { business: string; kind: "quote" | "invoice"; number: string; amount: string; dueDate: string | null; message: string; replyTo: string | null }) {
  const e = escapeHtml;
  const what = p.kind === "quote" ? "quote" : "invoice";
  const due = p.dueDate ? (p.kind === "quote" ? `Valid until ${e(p.dueDate)}` : `Please pay by ${e(p.dueDate)}`) : "";
  const msg = p.message ? `<p style="margin:0 0 16px;white-space:pre-line">${e(p.message)}</p>` : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f5f4;font-family:Arial,Helvetica,sans-serif;color:#111">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f4;padding:24px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;padding-bottom:16px">${e(p.business)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6">
${msg}<p style="margin:0 0 16px">Please find our ${what} <strong>${e(p.number)}</strong> attached as a PDF.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="background:#e7f8ef;border-radius:12px;width:100%;margin:0 0 16px"><tr><td style="padding:16px">
<div style="font-size:13px;color:#555">${p.kind === "quote" ? "Quote total" : "Amount due"}</div>
<div style="font-size:24px;font-weight:bold;color:#087a45">${e(p.amount)}</div>
${due ? `<div style="font-size:13px;color:#555">${due}</div>` : ""}
</td></tr></table>
<p style="margin:0">${p.replyTo ? "Any questions? Just reply to this email." : "Any questions? Please get in touch with us."}</p>
</td></tr>
<tr><td style="font-size:12px;color:#888;padding-top:24px">Sent by ${e(p.business)} using Worksbridge.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(p: { from: string; to: string; replyTo?: string | null; subject: string; html: string; attachments?: { filename: string; content: Uint8Array }[] }): Promise<{ error?: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { error: "Email sending isn't set up on the server yet." };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: p.from,
      to: [p.to],
      ...(p.replyTo ? { reply_to: p.replyTo } : {}),
      subject: p.subject,
      html: p.html,
      attachments: p.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })),
    }),
  }).catch(() => null);
  if (!res?.ok) return { error: res?.status === 429 ? "Too many emails right now. Please try again in a minute." : "The email couldn't be sent. Please check the address and try again." };
  return {};
}
