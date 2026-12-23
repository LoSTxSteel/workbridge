// Emails to a firm's customers: an invoice or credit note, a statement, or an overdue reminder.
// Sent from the Worksbridge address on the firm's behalf, with replies going to the firm.
import { sendEmail } from "./alert";
import { adminClient } from "./supabase/admin";

export const DAILY_CAP = 200; // per business: stops the feature being used to send spam from our domain
const FROM_ADDRESS = "invoices@worksbridge.co.uk";
export const REMINDER_DAYS = [1, 7, 14, 30] as const; // days overdue for reminders 1 to 4

/** Which reminder (1 to 4) is due for an invoice this many days overdue, or 0 for none yet. */
export function reminderStep(daysOverdue: number): number {
  let step = 0;
  REMINDER_DAYS.forEach((d, i) => { if (daysOverdue >= d) step = i + 1; });
  return step;
}

export const looksLikeEmail = (s: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s) && s.length <= 254;
const gbp = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Every customer email ends with a short line about Worksbridge: free advertising to other trade firms.
const MADE_WITH = "\n\n--\nSent with Worksbridge, job, invoice and CIS software for trade firms. Free trial: https://worksbridge.co.uk/?ref=email";
const firmFooter = (f: Firm) => [f.name, f.phone, f.email].filter(Boolean).join("\n") + MADE_WITH;
export type Firm = { name: string; email: string | null; phone: string | null; bank_details: string | null };

export function documentEmail(o: { firm: Firm; kind: "quote" | "invoice" | "credit_note"; number: string; amount: number; dueDate: string | null; contact: string | null; message: string }) {
  const what = { quote: "quote", invoice: "invoice", credit_note: "credit note" }[o.kind];
  const lines = [
    `${o.contact ? `Hello ${o.contact}` : "Hello"},`,
    "",
    o.message || `Please find attached ${what} ${o.number} from ${o.firm.name}.`,
    "",
    o.kind === "invoice" ? `Amount due: ${gbp(o.amount)}${o.dueDate ? `, by ${o.dueDate}` : ""}.` : o.kind === "credit_note" ? `Credit: ${gbp(o.amount)}.` : `Total: ${gbp(o.amount)}.`,
    ...(o.kind === "invoice" && o.firm.bank_details ? ["", "How to pay:", o.firm.bank_details, `Payment reference: ${o.number}`] : []),
    "",
    "Thank you,",
    firmFooter(o.firm),
  ];
  return { subject: `${what.charAt(0).toUpperCase() + what.slice(1)} ${o.number} from ${o.firm.name}`, text: lines.join("\n") };
}

export function reminderEmail(o: { firm: Firm; number: string; balance: number; dueDate: string; daysOverdue: number; step: number; contact: string | null }) {
  const opening = o.step === 1
    ? `This is a friendly reminder that invoice ${o.number} was due on ${o.dueDate}. If you've already paid, thank you, and please ignore this email.`
    : `Invoice ${o.number} is now ${o.daysOverdue} days overdue (it was due on ${o.dueDate}). Please arrange payment, or reply to let us know if there's a problem.`;
  return {
    subject: `${o.step === 1 ? "Reminder" : "Overdue"}: invoice ${o.number} from ${o.firm.name}`,
    text: [
      `${o.contact ? `Hello ${o.contact}` : "Hello"},`, "", opening, "", `Outstanding: ${gbp(o.balance)}. A copy of the invoice is attached.`,
      ...(o.firm.bank_details ? ["", "How to pay:", o.firm.bank_details, `Payment reference: ${o.number}`] : []),
      "", "Thank you,", firmFooter(o.firm),
    ].join("\n"),
  };
}

export function statementEmail(o: { firm: Firm; contact: string | null; owed: number; count: number; message: string }) {
  return {
    subject: `Statement of account from ${o.firm.name}`,
    text: [
      `${o.contact ? `Hello ${o.contact}` : "Hello"},`, "",
      o.message || `Please find attached your statement of account from ${o.firm.name}.`, "",
      o.count ? `${o.count} invoice${o.count === 1 ? "" : "s"} open, ${gbp(o.owed)} outstanding in total.` : "Nothing is outstanding. Thank you.",
      ...(o.count && o.firm.bank_details ? ["", "How to pay:", o.firm.bank_details] : []),
      "", "Thank you,", firmFooter(o.firm),
    ].join("\n"),
  };
}

/** Logs then sends one email. False if over the daily cap, already sent (same reminder), or the send failed (the log is then removed). */
export async function sendCustomerEmail(m: {
  businessId: string; firm: Firm; to: string; subject: string; text: string; kind: "document" | "statement" | "reminder";
  documentId?: string | null; customerId?: string | null; step?: number; sentBy?: string | null; attachment?: { filename: string; content: Uint8Array };
}): Promise<"sent" | "cap" | "duplicate" | "failed"> {
  const db = adminClient();
  if (!db || !looksLikeEmail(m.to)) return "failed";
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await db.from("document_emails").select("id", { count: "exact", head: true }).eq("business_id", m.businessId).gte("sent_at", since);
  if ((count ?? 0) >= DAILY_CAP) return "cap";
  const { data: log, error } = await db.from("document_emails")
    .insert({ business_id: m.businessId, document_id: m.documentId ?? null, customer_id: m.customerId ?? null, kind: m.kind, step: m.step ?? null, to_email: m.to, sent_by: m.sentBy ?? null })
    .select("id").single();
  if (error?.code === "23505") return "duplicate"; // that reminder has already gone
  if (error || !log) return "failed";
  const name = m.firm.name.replace(/[<>"\r\n]/g, "").slice(0, 80);
  const ok = await sendEmail({
    to: m.to, subject: m.subject, text: m.text, from: `${name} via Worksbridge <${FROM_ADDRESS}>`,
    replyTo: m.firm.email && looksLikeEmail(m.firm.email) ? m.firm.email : undefined, attachments: m.attachment ? [m.attachment] : undefined,
  });
  if (!ok) { await db.from("document_emails").delete().eq("id", log.id); return "failed"; }
  if (m.documentId && m.kind === "document") await db.from("documents").update({ emailed_at: new Date().toISOString(), emailed_to: m.to }).eq("id", m.documentId);
  return "sent";
}
