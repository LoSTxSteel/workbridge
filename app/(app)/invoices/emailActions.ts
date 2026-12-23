"use server";

import { revalidatePath } from "next/cache";
import { documentPdf } from "@/lib/documentPdf";
import { statementData, statementPdf } from "@/lib/statementPdf";
import { documentEmail, looksLikeEmail, sendCustomerEmail, statementEmail, type Firm } from "@/lib/customerEmail";
import { formatDate } from "@/lib/dates";
import { createClient, getCurrentMember, inDemo } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type EmailState = { error?: string; ok?: string } | undefined;
const RESULT = { cap: "You've reached today's limit of customer emails. Try again tomorrow.", duplicate: "Already sent.", failed: "The email didn't send. Check the address and try again." };

async function admin() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!business || (role !== "owner" && role !== "admin") || (await inDemo())) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: firm } = await supabase.from("businesses").select("name, email, phone, bank_details").eq("id", business.id).maybeSingle();
  return firm ? { supabase, businessId: business.id, userId: user?.id ?? null, firm: firm as Firm } : null;
}
const read = (fd: FormData) => ({ to: String(fd.get("to") ?? "").trim().toLowerCase(), message: String(fd.get("message") ?? "").trim().slice(0, 1500) });

/** Email a sent quote, invoice or credit note to the customer, with the PDF attached. */
export async function emailDocument(id: string, _: EmailState, fd: FormData): Promise<EmailState> {
  const a = await admin();
  if (!a || !isUuid(id)) return { error: "Only owners and admins can email customers." };
  const { to, message } = read(fd);
  if (!looksLikeEmail(to)) return { error: "Enter one valid email address." };
  const pdf = await documentPdf(a.supabase, id, a.businessId);
  if (!pdf) return { error: "Not found." };
  if (pdf.status === "draft" || pdf.status === "void") return { error: "Mark it as sent first. Drafts and voided documents can't be emailed." };
  const { data: doc } = await a.supabase.from("documents").select("customer_id").eq("id", id).maybeSingle();
  const { data: t } = await a.supabase.from("document_totals").select("amount_due, balance").eq("id", id).maybeSingle();
  const amount = pdf.kind === "invoice" ? Number(t?.balance ?? 0) || Number(t?.amount_due ?? 0) : Number(t?.amount_due ?? 0);
  const m = documentEmail({ firm: a.firm, kind: pdf.kind, number: pdf.number, amount, dueDate: pdf.dueDate, contact: pdf.customer?.contact_name ?? null, message });
  const r = await sendCustomerEmail({ businessId: a.businessId, firm: a.firm, to, ...m, kind: "document", documentId: id, customerId: doc?.customer_id, sentBy: a.userId, attachment: { filename: pdf.filename, content: pdf.bytes } });
  if (r !== "sent") return { error: RESULT[r] };
  revalidatePath(`/invoices/${id}`);
  return { ok: `Sent to ${to}.` };
}

/** Email a customer their statement of open invoices. */
export async function emailStatement(customerId: string, _: EmailState, fd: FormData): Promise<EmailState> {
  const a = await admin();
  if (!a || !isUuid(customerId)) return { error: "Only owners and admins can email customers." };
  const { to, message } = read(fd);
  if (!looksLikeEmail(to)) return { error: "Enter one valid email address." };
  const s = await statementData(a.supabase, customerId, a.businessId);
  if (!s) return { error: "Not found." };
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const owed = Math.round(s.rows.reduce((t, r) => t + r.balance, 0) * 100) / 100;
  const m = statementEmail({ firm: a.firm, contact: s.customer.contact_name, owed, count: s.rows.length, message });
  const r = await sendCustomerEmail({ businessId: a.businessId, firm: a.firm, to, ...m, kind: "statement", customerId, sentBy: a.userId, attachment: { filename: `Statement ${formatDate(new Date(`${today}T00:00:00`))}.pdf`, content: await statementPdf(s, today) } });
  return r === "sent" ? { ok: `Statement sent to ${to}.` } : { error: RESULT[r] };
}

/** Leave one invoice out of automatic reminders, or put it back in. */
export async function setNoReminders(id: string, off: boolean) {
  const a = await admin();
  if (!a || !isUuid(id)) return;
  await a.supabase.from("documents").update({ no_reminders: off }).eq("id", id);
  revalidatePath(`/invoices/${id}`);
}
