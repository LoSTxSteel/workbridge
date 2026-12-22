// Rules for files uploaded to a job.
export const MAX_DOC_BYTES = 4 * 1024 * 1024; // matches the server action body limit and the storage bucket
const TYPES: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", heic: "image/heic", webp: "image/webp",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", txt: "text/plain; charset=utf-8",
};
const OK = Object.keys(TYPES);

/** The type a stored file is served as, from its extension. Never trust the browser's claimed type: a file sent as
 *  text/html would otherwise open as a web page. */
export const docType = (name: string) => TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

/** A download/attachment name: the name people gave it, with the stored file's extension if it's missing. */
export function withExt(name: string, path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  return ext && !name.toLowerCase().endsWith(`.${ext}`) ? `${name}.${ext}` : name;
}

/** A safe file name for storage, or null if the type isn't allowed. Keeps letters, digits, dots, dashes. */
export function safeDocName(name: string): string | null {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (!OK.includes(ext) || !name.includes(".")) return null;
  const base = name.slice(0, -(ext.length + 1)).replace(/[^\w.-]+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 80) || "document";
  return `${base}.${ext}`;
}
