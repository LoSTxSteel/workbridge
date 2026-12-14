// Reads the first sheet of an .xlsx file into rows of text. Works in the browser and in Node:
// the caller passes the "inflate" step (DecompressionStream in browsers, zlib in tests).

type Inflate = (data: Uint8Array) => Promise<Uint8Array>;
const dec = new TextDecoder();
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&");
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unesc(m[1])).join("");

async function unzip(bytes: Uint8Array, inflate: Inflate): Promise<Map<string, string>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  const files = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    const method = view.getUint16(p + 10, true), size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true), extra = view.getUint16(p + 30, true), comment = view.getUint16(p + 32, true), local = view.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extra + comment;
    if (!/\.(xml|rels)$/.test(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const raw = bytes.subarray(start, start + size);
    files.set(name, dec.decode(method === 8 ? await inflate(raw) : raw));
  }
  return files;
}

const colIndex = (ref: string) => [...ref.replace(/\d/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const pad = (n: number) => String(n).padStart(2, "0");
const fromSerial = (v: number) => { const d = new Date(Math.round((v - 25569) * 86_400_000)); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };

export async function readXlsx(bytes: Uint8Array, inflate: Inflate): Promise<string[][]> {
  const files = await unzip(bytes, inflate);
  const wb = files.get("xl/workbook.xml") ?? "";
  const rid = wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1];
  const target = (files.get("xl/_rels/workbook.xml.rels") ?? "").match(new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`))?.[1]
    ?? (files.get("xl/_rels/workbook.xml.rels") ?? "").match(new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`))?.[1];
  const sheet = files.get(target ? `xl/${target.replace(/^\/?xl\//, "")}` : "xl/worksheets/sheet1.xml") ?? "";
  const shared = [...(files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  // Which cell styles are dates, so day numbers come out as 31/01/2026.
  const styles = files.get("xl/styles.xml") ?? "";
  const custom = new Map([...styles.matchAll(/<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)].map((m) => [Number(m[1]), unesc(m[2])]));
  const xfs = (styles.match(/<cellXfs\b[\s\S]*?<\/cellXfs>/)?.[0] ?? "").match(/<xf\b[^>]*>/g) ?? [];
  const isDate = xfs.map((x) => { const id = Number(x.match(/numFmtId="(\d+)"/)?.[1] ?? 0); const code = custom.get(id) ?? ""; return (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (/[dmy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]/g, "")) && !/#|0\.0/.test(code)); });

  const rows: string[][] = [];
  for (const rm of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1], body = cm[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/\bt="(\w+)"/)?.[1];
      const style = Number(attrs.match(/\bs="(\d+)"/)?.[1] ?? 0);
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      const value = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(body) : type === "b" ? (v === "1" ? "Yes" : "No")
        : v === undefined ? "" : type !== "str" && isDate[style] && /^\d+(\.\d+)?$/.test(v) ? fromSerial(Number(v)) : unesc(v);
      const at = ref ? colIndex(ref) : row.length;
      while (row.length < at) row.push("");
      row[at] = value;
    }
    if (row.some((c) => c.trim())) rows.push(row);
  }
  return rows;
}

/** Rows to tab-separated text, the same shape as cells pasted from Excel. */
export const rowsToTsv = (rows: string[][]) => rows.map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
