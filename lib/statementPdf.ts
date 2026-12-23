// A customer statement: every open invoice, what's been paid or credited, and the total owed.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
const RED = rgb(0.75, 0.15, 0.15);
import type { SupabaseClient } from "@supabase/supabase-js";
import { A4, BRAND, GREY, LINE, LINE_TEXT, M, MADE_WITH, NAVY, SOFT, TINT, gbp, safe, wrap } from "./pdf";
import { formatDate } from "./dates";
import { adminClient } from "./supabase/admin";

export type StatementRow = { number: string; issue_date: string; due_date: string | null; amount_due: number; settled: number; balance: number };
const local = (d: string) => new Date(`${d}T00:00:00`);

/** Open invoices for one customer. RLS only returns them to owners and admins of that business. */
export async function statementData(supabase: SupabaseClient, customerId: string, businessId: string) {
  const [custQ, rowsQ, bizQ] = await Promise.all([
    supabase.from("customers").select("company_name, contact_name, address, email").eq("id", customerId).maybeSingle(),
    supabase.from("document_totals").select("number, issue_date, due_date, amount_due, paid, credited, balance").eq("customer_id", customerId).eq("kind", "invoice").eq("status", "sent").gt("balance", 0).order("issue_date"),
    supabase.from("businesses").select("name, address, phone, email, vat_number, bank_details, logo_path").eq("id", businessId).maybeSingle(),
  ]);
  if (!custQ.data || !bizQ.data) return null;
  const rows: StatementRow[] = ((rowsQ.data ?? []) as Record<string, unknown>[]).map((r) => ({
    number: String(r.number), issue_date: String(r.issue_date), due_date: (r.due_date as string | null) ?? null,
    amount_due: Number(r.amount_due), settled: Number(r.paid) + Number(r.credited), balance: Number(r.balance),
  }));
  return { customer: custQ.data as { company_name: string; contact_name: string | null; address: string | null; email: string | null }, firm: bizQ.data as Record<string, string | null> & { name: string }, rows };
}

export async function statementPdf(s: NonNullable<Awaited<ReturnType<typeof statementData>>>, today: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Statement for ${s.customer.company_name}`);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const text = (t: string, x: number, yy: number, o: { size?: number; f?: typeof font; color?: typeof NAVY; right?: boolean } = {}) => {
    const size = o.size ?? 10, f = o.f ?? font, str = safe(t);
    page.drawText(str, { x: o.right ? x - f.widthOfTextAtSize(str, size) : x, y: yy, size, font: f, color: o.color ?? NAVY });
  };

  // Header: logo or name on the left, title and date on the right
  const logoPath = s.firm.logo_path;
  const file = logoPath ? (await adminClient()?.storage.from("job-documents").download(logoPath))?.data : null;
  const logo = file ? await (logoPath!.endsWith(".png") ? pdf.embedPng(new Uint8Array(await file.arrayBuffer())) : pdf.embedJpg(new Uint8Array(await file.arrayBuffer()))).catch(() => null) : null;
  text("STATEMENT", A4.w - M, y, { size: 18, f: bold, color: BRAND, right: true });
  text(`Date: ${formatDate(local(today))}`, A4.w - M, y - 18, { size: 9, color: GREY, right: true });
  if (s.firm.vat_number) text(`VAT number: ${s.firm.vat_number}`, A4.w - M, y - 31, { size: 9, color: GREY, right: true });
  let ly = y - 18;
  if (logo) {
    const k = Math.min(170 / logo.width, 56 / logo.height);
    page.drawImage(logo, { x: M, y: y + 14 - logo.height * k, width: logo.width * k, height: logo.height * k });
    ly = y + 14 - logo.height * k - 16;
    text(s.firm.name, M, ly, { size: 10, f: bold }); ly -= 13;
  } else text(s.firm.name, M, y, { size: 18, f: bold });
  for (const l of [s.firm.address, s.firm.phone, s.firm.email].filter(Boolean).flatMap((v) => wrap(String(v), font, 9, 240))) { text(l, M, ly, { size: 9, color: GREY }); ly -= 13; }
  y = Math.min(ly, y - 44) - 10;

  // Customer and the total owed
  const owed = Math.round(s.rows.reduce((t, r) => t + r.balance, 0) * 100) / 100;
  const overdue = Math.round(s.rows.filter((r) => r.due_date && r.due_date < today).reduce((t, r) => t + r.balance, 0) * 100) / 100;
  text("STATEMENT FOR", M, y, { size: 8, f: bold, color: GREY }); y -= 14;
  text(s.customer.company_name, M, y, { size: 11, f: bold });
  let cy = y - 13;
  for (const l of [s.customer.contact_name, s.customer.address].filter(Boolean).flatMap((v) => wrap(String(v), font, 9, 240))) { text(l, M, cy, { size: 9, color: GREY }); cy -= 12; }
  page.drawRectangle({ x: A4.w - M - 200, y: y - 34, width: 200, height: 48, color: TINT });
  text("TOTAL OUTSTANDING", A4.w - M - 186, y - 2, { size: 8, f: bold, color: BRAND });
  text(gbp(owed), A4.w - M - 186, y - 22, { size: 16, f: bold });
  if (overdue > 0) text(`${gbp(overdue)} overdue`, A4.w - M - 14, y - 22, { size: 9, f: bold, color: RED, right: true });
  y = Math.min(cy, y - 40) - 22;

  // Table of open invoices
  const col = { num: M, date: 150, due: 240, amt: 380, settled: 460, bal: A4.w - M };
  const head = () => {
    page.drawRectangle({ x: M - 6, y: y - 6, width: A4.w - 2 * M + 12, height: 20, color: SOFT });
    text("Invoice", col.num, y, { size: 8.5, f: bold, color: GREY }); text("Date", col.date, y, { size: 8.5, f: bold, color: GREY }); text("Due", col.due, y, { size: 8.5, f: bold, color: GREY });
    text("Amount", col.amt, y, { size: 8.5, f: bold, color: GREY, right: true }); text("Paid / credited", col.settled, y, { size: 8.5, f: bold, color: GREY, right: true }); text("Balance", col.bal, y, { size: 8.5, f: bold, color: GREY, right: true });
    y -= 22;
  };
  head();
  for (const r of s.rows) {
    if (y < M + 80) { page = pdf.addPage([A4.w, A4.h]); y = A4.h - M; head(); }
    const late = r.due_date && r.due_date < today;
    text(r.number, col.num, y, { size: 9.5, f: bold }); text(formatDate(local(r.issue_date)), col.date, y, { size: 9.5 });
    text(r.due_date ? formatDate(local(r.due_date)) : "-", col.due, y, { size: 9.5, f: late ? bold : font, color: late ? RED : NAVY });
    text(gbp(r.amount_due), col.amt, y, { size: 9.5, right: true }); text(r.settled ? `-${gbp(r.settled)}` : "-", col.settled, y, { size: 9.5, color: GREY, right: true });
    text(gbp(r.balance), col.bal, y, { size: 9.5, f: bold, right: true });
    y -= 8; page.drawLine({ start: { x: M - 6, y }, end: { x: A4.w - M + 6, y }, thickness: 0.5, color: LINE }); y -= 12;
  }
  if (s.rows.length === 0) { text("Nothing outstanding. Thank you.", M, y, { size: 10, color: GREY }); y -= 20; }

  // How to pay
  if (s.rows.length && s.firm.bank_details) {
    const lines = wrap(`${s.firm.bank_details}\nPlease use the invoice number as the payment reference.`, font, 9.5, A4.w - 2 * M - 28);
    const h = lines.length * 13 + 26;
    if (y - h < M + 30) { page = pdf.addPage([A4.w, A4.h]); y = A4.h - M; }
    y -= 14;
    page.drawRectangle({ x: M, y: y - h + 12, width: A4.w - 2 * M, height: h, color: TINT, borderColor: BRAND, borderWidth: 0.75 });
    text("HOW TO PAY", M + 14, y - 4, { size: 8, f: bold, color: BRAND }); y -= 20;
    for (const l of lines) { text(l, M + 14, y, { size: 9.5 }); y -= 13; }
  }
  pdf.getPages().forEach((p, i, all) => {
    p.drawText(`Page ${i + 1} of ${all.length}`, { x: A4.w - M - 50, y: 28, size: 8, font, color: GREY });
    p.drawText(MADE_WITH, { x: A4.w / 2 - font.widthOfTextAtSize(MADE_WITH, 7) / 2, y: 15, size: 7, font, color: LINE_TEXT });
  });
  return pdf.save();
}
