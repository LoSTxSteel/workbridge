// Builds a quote or invoice as a real PDF file (A4), using pdf-lib.
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { totals, type Line } from "./money";

export type PdfInput = {
  kind: "quote" | "invoice" | "credit_note";
  creditFor?: string | null; // the invoice number a credit note is for
  credited?: number; // issued credit notes against an invoice
  number: string;
  status: string;
  issueDate: string; // "12 Dec 2026"
  dueDate: string | null;
  business: { name: string; address?: string | null; phone?: string | null; email?: string | null; vat_number?: string | null; company_number?: string | null; bank_details?: string | null };
  customer: { company_name: string; contact_name?: string | null; address?: string | null; email?: string | null };
  jobName?: string | null;
  siteAddress?: string | null;
  poNumber?: string | null;
  logo?: { bytes: Uint8Array; png: boolean } | null;
  lines: Line[];
  paid: number;
  notes?: string | null;
  reverseCharge?: boolean;
  cisRate?: number | null; // subcontractor invoice under CIS: the contractor deducts this % of labour
  retentionRate?: number | null; // the customer keeps back this % of the value before VAT until the job is finished
};

const A4 = { w: 595.28, h: 841.89 };
const M = 48; // page margin
const NAVY = rgb(0.06, 0.11, 0.2);
const GREY = rgb(0.4, 0.45, 0.52);
const LINE = rgb(0.85, 0.87, 0.9);
const BRAND = rgb(0.03, 0.48, 0.27); // Workbridge green, #087a45
const TINT = rgb(0.93, 0.97, 0.95);
const SOFT = rgb(0.96, 0.97, 0.98);
const LINE_TEXT = rgb(0.62, 0.66, 0.72);
/** Quiet credit at the foot of every PDF: each invoice a firm sends tells its customer where it was made. */
export const MADE_WITH = "Sent with Worksbridge: jobs, invoices and CIS for trade firms · worksbridge.co.uk";

const gbp = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// The built-in PDF fonts only cover Western European characters; swap anything else for "?" rather than failing.
const safe = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF£€\n]/g, "?");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of safe(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) line = next;
      else {
        if (line) out.push(line);
        line = word;
        while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
          // a single very long word: hard-break it
          let cut = line.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(line.slice(0, cut), size) > width) cut--;
          out.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      }
    }
    out.push(line);
  }
  return out;
}

export async function buildPdf(d: PdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const NAME = { quote: "Quote", invoice: "Invoice", credit_note: "Credit note" }[d.kind];
  const credit = d.kind === "credit_note";
  pdf.setTitle(`${NAME} ${d.number}`);
  pdf.setCreator("Worksbridge");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = pdf.addPage([A4.w, A4.h]);
  let y = A4.h - M;

  const text = (s: string, x: number, yy: number, o: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; right?: boolean } = {}) => {
    const size = o.size ?? 10;
    const f = o.f ?? font;
    const str = safe(s);
    page.drawText(str, { x: o.right ? x - f.widthOfTextAtSize(str, size) : x, y: yy, size, font: f, color: o.color ?? NAVY });
  };
  const newPageIfNeeded = (needed: number) => {
    if (y - needed < M + 40) {
      page = pdf.addPage([A4.w, A4.h]);
      y = A4.h - M;
    }
  };

  // Header: logo (or business name) on the left, document title and details on the right
  const top = y;
  text(NAME.toUpperCase(), A4.w - M, top, { size: 18, f: bold, color: BRAND, right: true });
  let ly = top - 18;
  const logo = d.logo ? await (d.logo.png ? pdf.embedPng(d.logo.bytes) : pdf.embedJpg(d.logo.bytes)).catch(() => null) : null; // a broken image just drops the logo
  if (logo) {
    const s = Math.min(170 / logo.width, 56 / logo.height);
    page.drawImage(logo, { x: M, y: top + 14 - logo.height * s, width: logo.width * s, height: logo.height * s });
    ly = top + 14 - logo.height * s - 16;
    text(d.business.name, M, ly, { size: 10, f: bold });
    ly -= 13;
  } else text(d.business.name, M, top, { size: 18, f: bold });
  for (const l of [d.business.address, d.business.phone, d.business.email].filter(Boolean).flatMap((s) => wrap(String(s), font, 9, 240))) {
    text(l, M, ly, { size: 9, color: GREY });
    ly -= 13;
  }
  const meta: [string, string][] = [
    [`${NAME} number`, d.number],
    ...(d.creditFor ? [["Credit for invoice", d.creditFor] as [string, string]] : []),
    ...(d.poNumber ? [["Your PO number", d.poNumber] as [string, string]] : []),
    ["Date", d.issueDate],
    ...(d.dueDate && !credit ? [[d.kind === "quote" ? "Valid until" : "Payment due", d.dueDate] as [string, string]] : []),
    ...(d.business.vat_number ? [["VAT number", d.business.vat_number] as [string, string]] : []),
  ];
  let my = top - 18;
  for (const [k, v] of meta) {
    text(k, A4.w - M - 110, my, { size: 9, color: GREY, right: true });
    text(v, A4.w - M, my, { size: 9, f: bold, right: true });
    my -= 13;
  }
  y = Math.min(ly, my);

  // Totals are worked out early so the amount due can lead the page.
  const t = totals(d.lines, d.reverseCharge, d.cisRate ?? null, d.retentionRate ?? null);
  const due = Math.max(0, Math.round((t.amountDue - (d.kind === "invoice" ? d.paid + (d.credited ?? 0) : 0)) * 100) / 100);

  // Summary band: what's owed and by when
  y -= 14;
  page.drawRectangle({ x: M, y: y - 34, width: A4.w - 2 * M, height: 46, color: TINT });
  text(d.kind === "quote" ? "QUOTE TOTAL" : credit ? "CREDIT TOTAL" : d.status === "paid" ? "PAID IN FULL" : "AMOUNT DUE", M + 14, y - 4, { size: 8, f: bold, color: BRAND });
  text(gbp(d.kind === "invoice" ? due : t.amountDue), M + 14, y - 24, { size: 18, f: bold });
  if (d.dueDate && !credit) {
    text(d.kind === "quote" ? "VALID UNTIL" : "DUE BY", A4.w - M - 14, y - 4, { size: 8, f: bold, color: BRAND, right: true });
    text(d.dueDate, A4.w - M - 14, y - 24, { size: 14, f: bold, right: true });
  }
  y -= 62;

  // Customer on the left, the site on the right
  const half = (A4.w - 2 * M) / 2;
  const block = (x: number, title: string, head: string, rest: (string | null | undefined)[]) => {
    let yy = y;
    text(title, x, yy, { size: 8, f: bold, color: GREY });
    yy -= 14;
    for (const h of wrap(head, bold, 11, half - 20)) { text(h, x, yy, { size: 11, f: bold }); yy -= 13; }
    for (const l of rest.filter(Boolean).flatMap((v) => wrap(String(v), font, 9, half - 20))) { text(l, x, yy, { size: 9, color: GREY }); yy -= 12; }
    return yy;
  };
  const left = block(M, d.kind === "quote" ? "PREPARED FOR" : credit ? "CREDIT TO" : "BILL TO", d.customer.company_name, [d.customer.contact_name, d.customer.address, d.customer.email]);
  const right = d.jobName ? block(M + half, "JOB / SITE", d.jobName, [d.siteAddress]) : y;
  y = Math.min(left, right);

  // Line items
  y -= 18;
  const col = { desc: M, qty: 350, price: 415, vat: 465, total: A4.w - M };
  const head = () => {
    page.drawRectangle({ x: M - 6, y: y - 6, width: A4.w - 2 * M + 12, height: 20, color: SOFT });
    text("Description", col.desc, y, { size: 8, f: bold, color: GREY });
    text("Qty", col.qty, y, { size: 8, f: bold, color: GREY, right: true });
    text("Unit price", col.price + 30, y, { size: 8, f: bold, color: GREY, right: true });
    text("VAT", col.vat + 25, y, { size: 8, f: bold, color: GREY, right: true });
    text("Amount", col.total, y, { size: 8, f: bold, color: GREY, right: true });
    y -= 22;
  };
  head();
  for (const l of d.lines) {
    const desc = wrap(`${l.description}${d.cisRate != null && l.is_labour ? " (labour)" : ""}`, font, 9.5, col.qty - col.desc - 40);
    newPageIfNeeded(desc.length * 12 + 10);
    if (y === A4.h - M) head();
    const net = Math.round(l.quantity * l.unit_price * 100) / 100;
    text(String(l.quantity), col.qty, y, { size: 9.5, right: true });
    text(gbp(l.unit_price), col.price + 30, y, { size: 9.5, right: true });
    text(`${l.vat_rate}%`, col.vat + 25, y, { size: 9.5, right: true });
    text(gbp(net), col.total, y, { size: 9.5, right: true });
    for (const dl of desc) {
      text(dl, col.desc, y, { size: 9.5 });
      y -= 12;
    }
    y -= 4;
    page.drawLine({ start: { x: M - 6, y: y + 8 }, end: { x: A4.w - M + 6, y: y + 8 }, thickness: 0.5, color: LINE });
  }

  // Totals
  const rows: [string, string, boolean][] = [
    ["Subtotal (excl. VAT)", gbp(t.net), false],
    ...t.vatByRate.map((v) => [`${d.reverseCharge ? "Reverse charge " : ""}VAT at ${v.rate}%`, gbp(v.amount), false] as [string, string, boolean]),
    ["Total", gbp(t.total), true],
  ];
  if (d.cisRate != null) rows.push([`CIS deduction (${d.cisRate}% of ${gbp(t.labour)} labour)`, `-${gbp(t.cisDeduction)}`, false]);
  if (d.retentionRate != null) rows.push([`Retention (${d.retentionRate}% of ${gbp(t.net)})`, `-${gbp(t.retention)}`, false]);
  if (d.cisRate != null || d.retentionRate != null) rows.push([credit ? "Total credit" : "Amount due", gbp(t.amountDue), true]);
  if (d.kind === "invoice" && (d.credited ?? 0) > 0) rows.push(["Credited", `-${gbp(d.credited!)}`, false]);
  if (d.kind === "invoice" && (d.paid > 0 || (d.credited ?? 0) > 0)) rows.push(...(d.paid > 0 ? [["Paid", `-${gbp(d.paid)}`, false] as [string, string, boolean]] : []), ["Balance due", gbp(due), true]);
  newPageIfNeeded(rows.length * 16 + 20);
  y -= 6;
  const tx = A4.w - M - 250; // left edge of the totals block
  rows.forEach(([label, value, strong], i) => {
    const last = i === rows.length - 1;
    if (strong && !last) page.drawLine({ start: { x: tx, y: y + 12 }, end: { x: A4.w - M + 6, y: y + 12 }, thickness: 0.5, color: LINE });
    if (last) { y -= 4; page.drawRectangle({ x: tx, y: y - 7, width: A4.w - M + 6 - tx, height: 24, color: TINT }); }
    text(label, A4.w - M - 110, y, { size: strong ? 11 : 9.5, f: strong ? bold : font, color: last ? BRAND : strong ? NAVY : GREY, right: true });
    text(value, A4.w - M, y, { size: strong ? 11 : 9.5, f: strong ? bold : font, color: last ? BRAND : NAVY, right: true });
    y -= strong ? 20 : 14;
  });

  // Notes, then how to pay, then the tax wording as small print
  const para = (title: string, body: string, size: number) => {
    const lines = wrap(body, font, size, A4.w - 2 * M);
    newPageIfNeeded(lines.length * (size + 3) + (title ? 27 : 14));
    y -= 14;
    if (title) { text(title, M, y, { size: 8, f: bold, color: GREY }); y -= 13; }
    for (const l of lines) { text(l, M, y, { size, color: title ? NAVY : GREY }); y -= size + 3; }
  };
  if (d.notes) para("NOTES", d.notes, 9);

  // How to pay: a shaded box, with the invoice number as the reference unless the bank details already say it
  if (d.kind === "invoice" && d.business.bank_details && d.status !== "paid" && d.status !== "void") {
    const bank = d.business.bank_details.includes(d.number) ? d.business.bank_details : `${d.business.bank_details}\nPayment reference: ${d.number}`;
    const lines = wrap(bank, font, 9.5, A4.w - 2 * M - 28);
    const h = lines.length * 13 + 26;
    newPageIfNeeded(h + 20);
    y -= 18;
    page.drawRectangle({ x: M, y: y - h + 12, width: A4.w - 2 * M, height: h, color: TINT, borderColor: BRAND, borderWidth: 0.75 });
    text("HOW TO PAY", M + 14, y - 4, { size: 8, f: bold, color: BRAND });
    y -= 20;
    for (const l of lines) { text(l, M + 14, y, { size: 9.5 }); y -= 13; }
  }

  const small = [
    d.reverseCharge ? "VAT reverse charge: customer to pay the VAT to HMRC. The VAT shown above is not included in the total." : null,
    d.cisRate != null ? `CIS: the contractor deducts ${d.cisRate}% from the labour of ${gbp(t.labour)} (not materials or VAT), pays it to HMRC and sends a CIS payment and deduction statement.` : null,
    d.retentionRate != null ? `Retention: ${d.retentionRate}% (${gbp(t.retention)}) is held back, to be released as agreed in the contract.` : null,
  ].filter(Boolean).join("\n");
  if (small) para("", small, 8);

  // A clear stamp so a draft, paid or voided copy can't be mistaken for one to pay
  const stamp = { draft: "DRAFT", paid: "PAID", void: "VOID" }[d.status];
  if (stamp) {
    const c = d.status === "paid" ? BRAND : rgb(0.8, 0.15, 0.15);
    pdf.getPages().forEach((p) => p.drawText(stamp, { x: A4.w / 2 - bold.widthOfTextAtSize(stamp, 90) / 2 + 30, y: A4.h / 2 - 60, size: 90, font: bold, color: c, opacity: 0.12, rotate: degrees(30) }));
  }
  const legal = [d.business.name, d.business.company_number && `Company no. ${d.business.company_number}`, d.business.vat_number && `VAT no. ${d.business.vat_number}`].filter(Boolean).join(" · ");
  pdf.getPages().forEach((p, i, all) => {
    p.drawText(safe(legal), { x: M, y: 28, size: 7.5, font, color: GREY });
    const pg = `Page ${i + 1} of ${all.length}`;
    p.drawText(pg, { x: A4.w - M - font.widthOfTextAtSize(pg, 7.5), y: 28, size: 7.5, font, color: GREY });
    p.drawText(MADE_WITH, { x: A4.w / 2 - font.widthOfTextAtSize(MADE_WITH, 7) / 2, y: 15, size: 7, font, color: LINE_TEXT });
  });

  return pdf.save();
}

// Shared with the statement PDF so both look the same.
export { A4, M, NAVY, GREY, LINE, LINE_TEXT, BRAND, TINT, SOFT, gbp, safe, wrap };
