// Builds a quote or invoice as a real PDF file (A4), using pdf-lib.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { totals, type Line } from "./money";

export type PdfInput = {
  kind: "quote" | "invoice";
  number: string;
  status: string;
  issueDate: string; // "12 Dec 2026"
  dueDate: string | null;
  business: { name: string; address?: string | null; phone?: string | null; email?: string | null; vat_number?: string | null; company_number?: string | null; bank_details?: string | null };
  customer: { company_name: string; contact_name?: string | null; address?: string | null; email?: string | null };
  jobName?: string | null;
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
const BLUE = rgb(0.12, 0.4, 0.85);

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
  pdf.setTitle(`${d.kind === "quote" ? "Quote" : "Invoice"} ${d.number}`);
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

  // Header: business on the left, document title on the right
  text(d.business.name, M, y, { size: 18, f: bold });
  text(d.kind === "quote" ? "QUOTE" : "INVOICE", A4.w - M, y, { size: 18, f: bold, color: BLUE, right: true });
  y -= 18;
  const businessLines = [d.business.address, d.business.phone, d.business.email].filter(Boolean).flatMap((s) => wrap(String(s), font, 9, 240));
  const meta: [string, string][] = [
    [d.kind === "quote" ? "Quote number" : "Invoice number", d.number],
    ["Date", d.issueDate],
    ...(d.dueDate ? [[d.kind === "quote" ? "Valid until" : "Payment due", d.dueDate] as [string, string]] : []),
    ...(d.business.vat_number ? [["VAT number", d.business.vat_number] as [string, string]] : []),
  ];
  const headerRows = Math.max(businessLines.length, meta.length);
  for (let i = 0; i < headerRows; i++) {
    if (businessLines[i]) text(businessLines[i], M, y, { size: 9, color: GREY });
    if (meta[i]) {
      text(meta[i][0], A4.w - M - 110, y, { size: 9, color: GREY, right: true });
      text(meta[i][1], A4.w - M, y, { size: 9, f: bold, right: true });
    }
    y -= 13;
  }

  // Customer
  y -= 16;
  text(d.kind === "quote" ? "PREPARED FOR" : "BILL TO", M, y, { size: 8, f: bold, color: GREY });
  y -= 14;
  text(d.customer.company_name, M, y, { size: 11, f: bold });
  y -= 13;
  for (const l of [d.customer.contact_name, d.customer.address, d.customer.email].filter(Boolean).flatMap((s) => wrap(String(s), font, 9, 260))) {
    text(l, M, y, { size: 9, color: GREY });
    y -= 12;
  }
  if (d.jobName) {
    y -= 4;
    text(`Job: ${d.jobName}`, M, y, { size: 9 });
    y -= 12;
  }

  // Line items
  y -= 18;
  const col = { desc: M, qty: 340, price: 410, vat: 460, total: A4.w - M };
  const head = () => {
    page.drawRectangle({ x: M - 6, y: y - 6, width: A4.w - 2 * M + 12, height: 20, color: rgb(0.94, 0.95, 0.97) });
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
  const t = totals(d.lines, d.reverseCharge, d.cisRate ?? null, d.retentionRate ?? null);
  const rows: [string, string, boolean][] = [
    ["Subtotal (excl. VAT)", gbp(t.net), false],
    ...t.vatByRate.map((v) => [`${d.reverseCharge ? "Reverse charge " : ""}VAT at ${v.rate}%`, gbp(v.amount), false] as [string, string, boolean]),
    ["Total", gbp(t.total), true],
  ];
  if (d.cisRate != null) rows.push([`CIS deduction (${d.cisRate}% of ${gbp(t.labour)} labour)`, `-${gbp(t.cisDeduction)}`, false]);
  if (d.retentionRate != null) rows.push([`Retention (${d.retentionRate}% of ${gbp(t.net)})`, `-${gbp(t.retention)}`, false]);
  if (d.cisRate != null || d.retentionRate != null) rows.push(["Amount due", gbp(t.amountDue), true]);
  if (d.kind === "invoice" && d.paid > 0) rows.push(["Paid", `-${gbp(d.paid)}`, false], ["Balance due", gbp(Math.max(0, Math.round((t.amountDue - d.paid) * 100) / 100)), true]);
  newPageIfNeeded(rows.length * 16 + 20);
  y -= 6;
  for (const [label, value, strong] of rows) {
    text(label, A4.w - M - 110, y, { size: strong ? 11 : 9.5, f: strong ? bold : font, color: strong ? NAVY : GREY, right: true });
    text(value, A4.w - M, y, { size: strong ? 11 : 9.5, f: strong ? bold : font, right: true });
    y -= strong ? 18 : 14;
  }

  // Notes, payment details, footer
  const footer: [string, string | null | undefined][] = [
    ["VAT", d.reverseCharge ? "Reverse charge: Customer to pay the VAT to HMRC. The VAT shown above is not included in the total." : null],
    ["CIS", d.cisRate != null ? `The contractor deducts ${d.cisRate}% CIS from the labour of ${gbp(t.labour)} (materials and VAT are not included) and pays this to HMRC. Please pay the amount due and send a CIS payment and deduction statement.` : null],
    ["Retention", d.retentionRate != null ? `${d.retentionRate}% retention (${gbp(t.retention)}) is held back from this invoice, to be released as agreed in the contract.` : null],
    ["Notes", d.notes],
    [d.kind === "invoice" ? "How to pay" : "", d.kind === "invoice" ? d.business.bank_details : null],
  ];
  for (const [title, body] of footer) {
    if (!body) continue;
    const lines = wrap(body, font, 9, A4.w - 2 * M);
    newPageIfNeeded(lines.length * 12 + 30);
    y -= 14;
    if (title) {
      text(title.toUpperCase(), M, y, { size: 8, f: bold, color: GREY });
      y -= 13;
    }
    for (const l of lines) {
      text(l, M, y, { size: 9 });
      y -= 12;
    }
  }
  const legal = [d.business.name, d.business.company_number && `Company no. ${d.business.company_number}`, d.business.vat_number && `VAT no. ${d.business.vat_number}`].filter(Boolean).join(" · ");
  pdf.getPages().forEach((p, i, all) => {
    p.drawText(safe(legal), { x: M, y: 28, size: 7.5, font, color: GREY });
    const pg = `Page ${i + 1} of ${all.length}`;
    p.drawText(pg, { x: A4.w - M - font.widthOfTextAtSize(pg, 7.5), y: 28, size: 7.5, font, color: GREY });
  });

  return pdf.save();
}
