"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { addDiaryEntry, uploadJobDocument } from "@/app/(app)/[section]/[id]/actions";
import { shrink } from "@/app/(app)/[section]/[id]/JobAdd";

/** New diary entry: a note, the day, and any number of photos. The entry is saved first, then each photo
 *  uploads on its own (each request stays under the 4 MB limit). */
export function DiaryForm({ jobId }: { jobId: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const today = new Date().toLocaleDateString("en-CA"); // the phone's own date, yyyy-mm-dd

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const photos = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    setMsg({});
    setBusy("Saving…");
    try {
      const saved = await addDiaryEntry(jobId, String(fd.get("note") ?? ""), String(fd.get("day") ?? ""));
      if (!saved.id) return setMsg({ error: saved.error });
      let failed = 0;
      for (const [i, photo] of photos.entries()) {
        setBusy(`Uploading photo ${i + 1} of ${photos.length}…`);
        const up = new FormData();
        up.set("file", new File([await shrink(photo)], `Site photo ${fd.get("day")} ${i + 1}.jpg`, { type: "image/jpeg" }));
        up.set("diary_id", saved.id);
        if ((await uploadJobDocument(jobId, undefined, up))?.error) failed++;
      }
      form.current?.reset();
      setMsg(failed ? { error: `Entry saved, but ${failed} photo${failed === 1 ? "" : "s"} didn't upload. Add ${failed === 1 ? "it" : "them"} under Documents.` } : { ok: "Added to the diary." });
      router.refresh();
    } finally {
      setBusy("");
    }
  };

  return (
    <form ref={form} onSubmit={submit} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        What happened on site
        <textarea name="note" required maxLength={4000} rows={4} placeholder="Weather, who was on site, what got done, any delays or problems" className="mt-1 block w-full rounded-md border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Day
          <input type="date" name="day" required defaultValue={today} max={today} className="mt-1 block w-full rounded-md border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          <span className="inline-flex items-center gap-1"><Camera className="h-4 w-4" aria-hidden />Photos (optional)</span>
          <input type="file" name="photos" accept="image/*" multiple className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-mint file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-600" />
        </label>
      </div>
      <button type="submit" disabled={!!busy} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{busy || "Add to diary"}</button>
      <p aria-live="polite" className="text-sm">
        {msg.error && <span role="alert" className="text-red-600">{msg.error}</span>}
        {msg.ok && <span className="text-emerald-700">{msg.ok}</span>}
      </p>
    </form>
  );
}
