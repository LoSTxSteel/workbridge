"use client";

import { useRef, useState } from "react";
import { Camera, FileUp } from "lucide-react";
import { readReceipt } from "@/lib/receipt";
import { readHire, readKit } from "@/lib/scan";

// Reads a receipt, hire agreement or kit certificate on the person's own device (the file only leaves it if they save),
// fills the Add form, and saves it when every required box is filled.
// shortcut: Tesseract and pdf.js load from a CDN because package installs are blocked here; move to npm dependencies when installs work.
const TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";

type Tess = { recognize: (img: Blob | HTMLCanvasElement, lang: string) => Promise<{ data: { text: string } }> };
type PdfPage = { getTextContent: () => Promise<{ items: { str?: string; hasEOL?: boolean }[] }>; getViewport: (o: { scale: number }) => { width: number; height: number }; render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> } };
type PdfJs = { GlobalWorkerOptions: { workerSrc: string }; getDocument: (o: { data: ArrayBuffer }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<PdfPage> }> } };

let tess: Promise<Tess> | undefined;
const loadTesseract = () => (tess ??= new Promise<Tess>((resolve, reject) => {
  const s = document.createElement("script");
  s.src = TESSERACT;
  s.crossOrigin = "anonymous";
  s.onload = () => resolve((window as unknown as { Tesseract: Tess }).Tesseract);
  s.onerror = () => { tess = undefined; reject(new Error("load")); };
  document.head.appendChild(s);
}));
let pdf: Promise<PdfJs> | undefined;
const loadPdf = () => (pdf ??= (new Function("u", "return import(u)") as (u: string) => Promise<PdfJs>)(PDFJS).then((m) => {
  m.GlobalWorkerOptions.workerSrc = PDFJS.replace("pdf.min.mjs", "pdf.worker.min.mjs");
  return m;
}).catch((e) => { pdf = undefined; throw e; }));

/** A photo as a picture the reader can use, shrunk so it's quick. Falls back to an <img> for formats
 *  createImageBitmap can't open (e.g. iPhone HEIC in Safari). Throws "format" if the browser can't open it at all. */
async function picture(file: File): Promise<HTMLCanvasElement> {
  let img: ImageBitmap | HTMLImageElement;
  try {
    img = await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    } catch {
      throw new Error("format");
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Loads a reader, naming the failure so the message can say what to do. */
async function need<T>(load: () => Promise<T>): Promise<T> {
  try { return await load(); } catch { throw new Error("load"); }
}

/** A PDF's own text if it has any (most are made on a computer), else page 1 read as a picture. */
async function pdfText(file: File): Promise<string> {
  let doc;
  try { doc = await (await need(loadPdf)).getDocument({ data: await file.arrayBuffer() }).promise; } catch (e) { throw e instanceof Error && e.message === "load" ? e : new Error("pdf"); }
  let text = "";
  for (let n = 1; n <= Math.min(doc.numPages, 3); n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    text += content.items.map((i) => (i.str ?? "") + (i.hasEOL ? "\n" : " ")).join("") + "\n";
  }
  if (text.replace(/\s/g, "").length > 30) return text;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const c = document.createElement("canvas");
  c.width = viewport.width;
  c.height = viewport.height;
  await page.render({ canvasContext: c.getContext("2d")!, viewport }).promise;
  return (await (await need(loadTesseract)).recognize(c, "eng")).data.text;
}

export type ScanKind = "receipt" | "hire" | "kit";
const WHAT: Record<ScanKind, { title: string; thing: string }> = {
  receipt: { title: "a receipt", thing: "receipt" },
  hire: { title: "a hire agreement or delivery note", thing: "hire agreement" },
  kit: { title: "an inspection certificate", thing: "certificate" },
};
const LABEL: Record<string, string> = {
  amount: "total", date: "date", supplier: "supplier", category: "category", description: "description",
  machine: "plant", reference: "hire reference", start_date: "hire start", expected_return: "expected return", rate: "rate", rate_period: "rate period",
  name: "item", kind: "type", serial_number: "serial number", next_inspection: "next inspection", status: "status", inspect_every_months: "inspection interval", notes: "notes",
};

/** Months between two dates, rounded to the nearest interval the kit form offers. */
const interval = (from?: string, to?: string) => {
  if (!from || !to) return undefined;
  const months = (Date.parse(to) - Date.parse(from)) / (30.44 * 86_400_000);
  return String([1, 3, 6, 12].reduce((best, m) => (Math.abs(m - months) < Math.abs(best - months) ? m : best), 6));
};

export function ScanDocument({ kind, today }: { kind: ScanKind; today: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);

  async function scan(file: File) {
    setBusy(true);
    setMsg({ text: `Reading the ${WHAT[kind].thing}… this can take 10 to 20 seconds the first time.` });
    try {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const text = isPdf ? await pdfText(file) : (await (await need(loadTesseract)).recognize(await picture(file), "eng")).data.text;
      const values: Record<string, string | undefined> =
        kind === "receipt" ? { ...readReceipt(text, today) }
        : kind === "hire" ? { ...readHire(text) }
        : (() => {
            const k = readKit(text);
            return {
              name: k.name, kind: k.kind, serial_number: k.serial_number, next_inspection: k.next_inspection, status: k.status,
              inspect_every_months: interval(k.inspected_on, k.next_inspection),
              notes: k.inspected_on ? `Inspected ${k.inspected_on}${k.inspected_by ? ` by ${k.inspected_by}` : ""} (read from the certificate).` : undefined,
            };
          })();
      const form = input.current?.form;
      if (!form) return;
      const filled: string[] = [];
      for (const [name, value] of Object.entries(values)) {
        const el = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
        if (!el || !value || "length" in el && !(el instanceof HTMLSelectElement)) continue;
        if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === value)) continue;
        if (el.value && name === "notes") continue; // don't overwrite typed notes
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        filled.push(LABEL[name] ?? name);
      }
      // A kit certificate is kept with the new item, like the Add machine form's certificate.
      if (kind === "kit") {
        const cert = form.elements.namedItem("cert_inspection") as HTMLInputElement | null;
        if (cert) { const dt = new DataTransfer(); dt.items.add(file); cert.files = dt.files; }
      }
      if (!filled.length) {
        setMsg({ text: `Couldn't read that ${WHAT[kind].thing}. Try again in good light with it flat, or fill in the form.`, bad: true });
        return;
      }
      if (!form.checkValidity()) {
        setMsg({ text: `Filled in: ${filled.join(", ")}. Some required boxes are still empty. Fill them in, check the rest, then save.`, bad: true });
        form.reportValidity();
        return;
      }
      setMsg({ text: `Filled in: ${filled.join(", ")}. Saving now…` });
      form.requestSubmit();
    } catch (e) {
      const why = e instanceof Error ? e.message : "";
      console.error("Scan failed", e);
      setMsg({ bad: true, text:
        why === "format" ? "This photo's format can't be opened in this browser (often an iPhone HEIC photo). Take the photo with the Take photo button, or upload a PDF, JPG or PNG."
        : why === "pdf" ? "That PDF couldn't be opened. It may be password-protected or damaged. Try a photo of it instead."
        : why === "load" ? "The document reader couldn't download. An ad blocker or a work or mobile network may be blocking cdn.jsdelivr.net. Try again on another connection, or fill in the form."
        : "Something went wrong reading that file. Try again, or fill in the form." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const pick = (camera: boolean) => {
    const el = input.current;
    if (!el) return;
    if (camera) el.setAttribute("capture", "environment"); else el.removeAttribute("capture");
    el.click();
  };
  const btn = "inline-flex items-center gap-1.5 rounded-md border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60";

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
      <p className="text-sm font-medium text-slate-800"><span className="phone-only">Scan or upload</span><span className="desktop-only">Upload</span> {WHAT[kind].title} to fill this in and save it</p>
      <p className="mt-0.5 text-xs text-amber-800">Still being worked on, so it may misread some documents. Check the saved record afterwards.</p>
      <input ref={input} type="file" accept="image/*,application/pdf" className="sr-only" aria-label={`${WHAT[kind].thing} to scan`} tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) scan(f); }} />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => pick(true)} className={`${btn} phone-only`}><Camera className="h-4 w-4" aria-hidden />{busy ? "Reading…" : "Take photo"}</button>
        <button type="button" disabled={busy} onClick={() => pick(false)} className={btn}><FileUp className="h-4 w-4" aria-hidden />{busy ? "Reading…" : "Upload PDF or photo"}</button>
      </div>
      {msg && <p role={msg.bad ? "alert" : "status"} className={`mt-2 text-sm ${msg.bad ? "text-red-600" : "text-slate-700"}`}>{msg.text}</p>}
    </div>
  );
}
