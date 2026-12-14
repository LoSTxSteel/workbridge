// Small Excel (.xlsx) writer: a title, a bold green header row, £ and date formats, frozen header,
// filters, sensible column widths and an optional totals row. No extra packages.
import { deflateRawSync } from "node:zlib";

export type Col = { header: string; kind?: "text" | "money" | "date" | "number" | "percent" };
export type Sheet = { name: string; title?: string; subtitle?: string; // no title: the column names go in row 1 (import templates)
  columns: Col[]; rows: unknown[][]; totals?: boolean };

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const serial = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86_400_000 + 25569; // Excel day number

// Style ids in styles.xml below.
const S = { title: 1, subtitle: 2, header: 3, text: 4, money: 5, date: 6, number: 7, percent: 8, totalText: 9, totalMoney: 10, totalNumber: 11 };

function cell(ref: string, v: unknown, kind: Col["kind"], total = false): string {
  if (v === null || v === undefined || v === "") return "";
  if (kind === "date" && typeof v === "string" && DATE.test(v)) return `<c r="${ref}" s="${S.date}"><v>${serial(v)}</v></c>`;
  const n = typeof v === "number" ? v : kind && kind !== "text" && kind !== "date" && /^-?\d+(\.\d+)?$/.test(String(v)) ? Number(v) : null;
  if (n !== null && Number.isFinite(n)) {
    const s = kind === "money" ? (total ? S.totalMoney : S.money) : kind === "percent" ? S.percent : total ? S.totalNumber : S.number;
    return `<c r="${ref}" s="${s}"><v>${n}</v></c>`;
  }
  return `<c r="${ref}" t="inlineStr" s="${total ? S.totalText : S.text}"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
}

function sheetXml(sh: Sheet): string {
  const HEAD = sh.title ? 4 : 1; // title, subtitle, blank, then headers
  const last = colName(sh.columns.length - 1);
  const rows: string[] = [
    sh.title ? `<row r="1" ht="22" customHeight="1">${cell("A1", sh.title, "text").replace(`s="${S.text}"`, `s="${S.title}"`)}</row>` : "",
    sh.title && sh.subtitle ? `<row r="2">${cell("A2", sh.subtitle, "text").replace(`s="${S.text}"`, `s="${S.subtitle}"`)}</row>` : "",
    `<row r="${HEAD}" ht="20" customHeight="1">${sh.columns.map((c, i) => `<c r="${colName(i)}${HEAD}" t="inlineStr" s="${S.header}"><is><t>${esc(c.header)}</t></is></c>`).join("")}</row>`,
  ];
  sh.rows.forEach((r, ri) => {
    const n = HEAD + 1 + ri;
    rows.push(`<row r="${n}">${sh.columns.map((c, i) => cell(`${colName(i)}${n}`, r[i], c.kind)).join("")}</row>`);
  });
  let end = HEAD + sh.rows.length;
  if (sh.totals && sh.rows.length) {
    end++;
    const sums = sh.columns.map((c, i) => (c.kind === "money" || c.kind === "number" ? Math.round(sh.rows.reduce((s, r) => s + (Number(r[i]) || 0), 0) * 100) / 100 : i === 0 ? "Total" : ""));
    rows.push(`<row r="${end}">${sh.columns.map((c, i) => cell(`${colName(i)}${end}`, sums[i], c.kind === "percent" ? "text" : c.kind, true) || `<c r="${colName(i)}${end}" s="${S.totalText}"/>`).join("")}</row>`);
  }
  // Width from the longest value in each column, within sensible limits.
  const widths = sh.columns.map((c, i) => {
    const longest = Math.max(c.header.length, ...sh.rows.map((r) => (r[i] === null || r[i] === undefined ? 0 : c.kind === "money" ? String(r[i]).length + 4 : c.kind === "date" ? 10 : String(r[i]).length)));
    return Math.min(Math.max(longest + 3, c.kind === "money" ? 13 : 10), 50);
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${HEAD}" topLeftCell="A${HEAD + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>
<sheetData>${rows.join("")}</sheetData>
${sh.rows.length ? `<autoFilter ref="A${HEAD}:${last}${HEAD + sh.rows.length}"/>` : ""}
<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;£&quot;#,##0.00;[Red]-&quot;£&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="0.0&quot;%&quot;"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF111111"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF087A45"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border><border><left/><right/><top style="medium"><color rgb="FF111111"/></top><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left"/></xf>
<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="4" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="164" fontId="4" fillId="0" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="4" fontId="4" fillId="0" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

// --- zip (the .xlsx container) ---
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(files: [string, string][]): Uint8Array {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const raw = Buffer.from(text, "utf8");
    const data = deflateRawSync(raw);
    const nameB = Buffer.from(name, "utf8");
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameB.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(raw.length, 24); cen.writeUInt16LE(nameB.length, 28); cen.writeUInt32LE(offset, 42);
    parts.push(local, nameB, data);
    central.push(cen, nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cenBuf = Buffer.concat(central);
  const endRec = Buffer.alloc(22);
  endRec.writeUInt32LE(0x06054b50, 0); endRec.writeUInt16LE(files.length, 8); endRec.writeUInt16LE(files.length, 10);
  endRec.writeUInt32LE(cenBuf.length, 12); endRec.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cenBuf, endRec]));
}

export function buildXlsx(sheets: Sheet[]): Uint8Array {
  const sheetName = (n: string) => esc(n.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${sheetName(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", STYLES],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)] as [string, string]),
  ]);
}

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
