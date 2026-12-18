"use client";

import { useRef, useState } from "react";
import { readReceipt } from "@/lib/receipt";

// Free text reader that runs on the worker's own phone; the photo never leaves it.
// shortcut: loaded from a CDN because package installs are blocked here, move to an npm dependency when installs work.
const TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
type Tess = { recognize: (img: Blob, lang: string) => Promise<{ data: { text: string } }> };
let loading: Promise<Tess> | undefined;
function loadTesseract() {
  loading ??= new Promise<Tess>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = TESSERACT;
    s.crossOrigin = "anonymous";
    s.onload = () => resolve((window as unknown as { Tesseract: Tess }).Tesseract);
    s.onerror = () => { loading = undefined; reject(new Error("load")); };
    document.head.appendChild(s);
  });
  return loading;
}

// Shrink big phone photos first: faster to read, and the text is still sharp enough.
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob((b) => r(b ?? file), "image/jpeg", 0.9));
}

export function ScanReceipt({ today }: { today: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);

  async function scan(file: File) {
    setBusy(true);
    setMsg({ text: "Reading the receipt… this can take 10–20 seconds the first time." });
    try {
      const tess = await loadTesseract();
      const { data } = await tess.recognize(await shrink(file), "eng");
      const guess = readReceipt(data.text, today);
      const form = input.current?.form;
      const set = (name: string, value?: string) => {
        const el = form?.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
        if (!el || !value) return false;
        if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === value)) return false;
        el.value = value;
        return true;
      };
      const filled = [set("amount", guess.amount) && "total", set("date", guess.date) && "date", set("supplier", guess.supplier) && "shop",
        set("category", guess.category) && "category", set("description", guess.description) && "what it was for"].filter(Boolean);
      setMsg(filled.length
        ? { text: `Filled in: ${filled.join(", ")}. Check it matches the receipt, then save.` }
        : { text: "Couldn't read that one. Try again in good light with the receipt flat, or type it in.", bad: true });
    } catch {
      setMsg({ text: "Couldn't start the receipt reader. Check your signal and try again, or type it in.", bad: true });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const pick = (camera: boolean) => {
    const el = input.current;
    if (!el) return;
    // With capture set, phones open the camera; without it they offer the photo library and files.
    if (camera) el.setAttribute("capture", "environment"); else el.removeAttribute("capture");
    el.click();
  };
  const btn = "inline-flex items-center gap-1.5 rounded-full border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60";

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
      <p className="text-sm font-medium text-slate-800">Scan a receipt to fill this in</p>
      <p className="mt-0.5 text-xs text-amber-800">⚠️ Still being worked on, so it may misread some receipts. Always check the boxes before saving.</p>
      <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Photo of receipt" tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) scan(f); }} />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => pick(true)} className={btn}>{busy ? "Reading…" : "📷 Take photo"}</button>
        <button type="button" disabled={busy} onClick={() => pick(false)} className={btn}>🖼️ Choose photo</button>
      </div>
      {msg && <p role={msg.bad ? "alert" : "status"} className={`mt-2 text-sm ${msg.bad ? "text-red-600" : "text-slate-700"}`}>{msg.text}</p>}
    </div>
  );
}
