// Plain A4 report PDFs (health and safety records) in the same style as invoices: a title, then blocks that
// flow down the page and onto new pages as needed.
import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { A4, BRAND, GREY, LINE, LINE_TEXT, M, MADE_WITH, NAVY, SOFT, safe, wrap } from "./pdf";

export type Block =
  | { h: string }                                          // section heading
  | { p: string; muted?: boolean }                         // paragraph
  | { kv: [string, string][] }                             // label: value rows
  | { table: { cols: { label: string; w: number }[]; rows: string[][] } } // w = share of the width
  | { gap: number };

export async function reportPdf(r: { title: string; subtitle: string; firm: string; blocks: Block[] }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(r.title);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = A4.w, H = A4.h;
  const inner = W - 2 * M;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const text = (t: string, x: number, yy: number, size: number, f: PDFFont = font, color = NAVY) => page.drawText(safe(t), { x, y: yy, size, font: f, color });
  const room = (need: number, again?: () => void) => { if (y - need < M + 24) { page = pdf.addPage([W, H]); y = H - M; again?.(); } };

  text(r.title, M, y, 18, bold, BRAND); y -= 20;
  text(`${r.firm} · ${r.subtitle}`, M, y, 9.5, font, GREY); y -= 26;

  for (const b of r.blocks) {
    if ("gap" in b) { y -= b.gap; continue; }
    if ("h" in b) {
      room(40);
      y -= 6; text(b.h, M, y, 12, bold); y -= 6;
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: LINE }); y -= 16;
    } else if ("p" in b) {
      for (const l of wrap(b.p, font, 9.5, inner)) { room(13); text(l, M, y, 9.5, font, b.muted ? GREY : NAVY); y -= 13; }
      y -= 4;
    } else if ("kv" in b) {
      for (const [k, v] of b.kv) {
        const lines = wrap(v || "-", font, 9.5, inner - 130);
        room(lines.length * 13 + 2);
        text(k, M, y, 9, bold, GREY);
        lines.forEach((l, i) => text(l, M + 130, y - i * 13, 9.5));
        y -= lines.length * 13 + 4;
      }
      y -= 4;
    } else {
      const { cols, rows } = b.table;
      const total = cols.reduce((t, c) => t + c.w, 0);
      const xs: number[] = []; let x = M;
      for (const c of cols) { xs.push(x); x += (c.w / total) * inner; }
      const widths = cols.map((c) => (c.w / total) * inner - 8);
      const head = () => {
        page.drawRectangle({ x: M - 4, y: y - 5, width: inner + 8, height: 18, color: SOFT });
        cols.forEach((c, i) => text(c.label, xs[i], y, 8.5, bold, GREY));
        y -= 20;
      };
      room(40); head();
      for (const row of rows) {
        const cells = row.map((v, i) => wrap(v || "-", font, 9, widths[i]));
        const h = Math.max(...cells.map((c) => c.length)) * 12;
        room(h + 8, head);
        cells.forEach((lines, i) => lines.forEach((l, j) => text(l, xs[i], y - j * 12, 9)));
        y -= h; page.drawLine({ start: { x: M - 4, y: y + 4 }, end: { x: W - M + 4, y: y + 4 }, thickness: 0.4, color: LINE }); y -= 8;
      }
      if (rows.length === 0) { text("None recorded.", M, y, 9.5, font, GREY); y -= 16; }
      y -= 6;
    }
  }
  const made = new Date().toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  pdf.getPages().forEach((p, i, all) => {
    p.drawText(safe(`Printed ${made}`), { x: M, y: 28, size: 7.5, font, color: GREY });
    const pg = `Page ${i + 1} of ${all.length}`;
    p.drawText(pg, { x: W - M - font.widthOfTextAtSize(pg, 7.5), y: 28, size: 7.5, font, color: GREY });
    p.drawText(MADE_WITH, { x: W / 2 - font.widthOfTextAtSize(MADE_WITH, 7) / 2, y: 15, size: 7, font, color: LINE_TEXT });
  });
  return pdf.save();
}

/** A PDF download response with a safe file name. */
export function pdfResponse(bytes: Uint8Array, name: string) {
  const file = name.replace(/[^A-Za-z0-9 ._-]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "report";
  return new Response(bytes as unknown as BodyInit, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${file}.pdf"`, "Cache-Control": "private, no-store" } });
}
