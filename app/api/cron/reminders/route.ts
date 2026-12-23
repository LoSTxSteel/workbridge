import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { documentPdf } from "@/lib/documentPdf";
import { reminderEmail, reminderStep, sendCustomerEmail, type Firm } from "@/lib/customerEmail";
import { formatDate } from "@/lib/dates";
import { billingState, type Billing } from "@/lib/plans";
import { adminClient } from "@/lib/supabase/admin";

// Daily overdue reminders to customers, called by the Netlify schedule in netlify/functions/invoice-reminders.mts.
// Only that schedule can call it: it must send the server's secret Supabase key.
export async function POST(req: Request) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!key || got.length !== key.length || !timingSafeEqual(Buffer.from(got), Buffer.from(key))) return new NextResponse("Not found", { status: 404 });
  const db = adminClient()!;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });

  const { data: firms } = await db.from("businesses").select("id, name, email, phone, bank_details, status, is_demo, plan, billing_status, trial_ends_at").eq("auto_reminders", true).eq("status", "active").eq("is_demo", false);
  let sent = 0, skipped = 0;
  for (const f of (firms ?? []) as (Firm & Billing & { id: string })[]) {
    const bill = billingState(f);
    if (!bill.ok || !bill.hasDocuments) continue; // lapsed accounts don't email their customers
    const { data: due } = await db.from("document_totals").select("id, number, due_date, balance, customer_id").eq("business_id", f.id).eq("kind", "invoice").eq("status", "sent").gt("balance", 0).lt("due_date", today);
    if (!due?.length) continue;
    const ids = due.map((d) => d.id);
    const [{ data: docs }, { data: custs }, { data: done }] = await Promise.all([
      db.from("documents").select("id, no_reminders").in("id", ids),
      db.from("customers").select("id, email, contact_name").in("id", [...new Set(due.map((d) => d.customer_id))]),
      db.from("document_emails").select("document_id, step").eq("kind", "reminder").in("document_id", ids),
    ]);
    for (const inv of due) {
      if (docs?.find((d) => d.id === inv.id)?.no_reminders) continue;
      const c = custs?.find((x) => x.id === inv.customer_id);
      const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${inv.due_date}T12:00:00Z`)) / 86_400_000);
      const step = reminderStep(days);
      // Send only the latest step that's due, once; skip invoices with no customer email.
      if (!step || !c?.email || done?.some((d) => d.document_id === inv.id && d.step >= step)) { skipped++; continue; }
      const pdf = await documentPdf(db, inv.id, f.id);
      const m = reminderEmail({ firm: f, number: inv.number, balance: Number(inv.balance), dueDate: formatDate(new Date(`${inv.due_date}T00:00:00`)), daysOverdue: days, step, contact: c.contact_name });
      const r = await sendCustomerEmail({ businessId: f.id, firm: f, to: c.email, ...m, kind: "reminder", step, documentId: inv.id, customerId: inv.customer_id, attachment: pdf ? { filename: pdf.filename, content: pdf.bytes } : undefined });
      if (r === "sent") sent++; else skipped++;
    }
  }
  return NextResponse.json({ sent, skipped });
}
