"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { Hit } from "@/app/api/search/route";

/** Search everything: a button in the top bar (or Ctrl+K / Cmd+K) opens a box that finds jobs, people, machines and more. */
export function SearchBox() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 0); else { setQ(""); setHits([]); } }, [open]);

  // Search 250ms after typing stops; ignore answers to older searches.
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        setHits(((await r.json()) as { hits: Hit[] }).hits);
        setActive(0);
      } catch { /* superseded */ }
      setBusy(false);
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const go = (h: Hit) => { setOpen(false); router.push(h.href); };
  const groups = hits.reduce<Record<string, Hit[]>>((acc, h) => ((acc[h.section] ??= []).push(h), acc), {});

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Search" className="flex items-center gap-2 rounded-full p-2 text-slate-600 hover:bg-slate-100 sm:border sm:border-slate-200 sm:px-3 sm:py-1.5">
        <Search className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden />
        <span className="hidden text-sm text-slate-500 sm:inline">Search</span>
        <kbd className="hidden rounded border border-slate-200 px-1.5 text-[11px] text-slate-400 lg:inline">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-3 pt-[10vh]" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-card shadow-2xl">
            <div className="flex items-center gap-2 border-b border-slate-200 px-4">
              <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
                  if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
                  if (e.key === "Enter" && hits[active]) go(hits[active]);
                }}
                placeholder="Search jobs, customers, staff, machines, vans, invoices…"
                aria-label="Search"
                className="h-14 w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-0"
              />
              {busy ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-slate-400" aria-hidden /> : (
                <button onClick={() => setOpen(false)} aria-label="Close search" className="rounded-full p-1 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
              )}
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-2">
              {q.trim().length < 2 ? (
                <p className="px-3 py-6 text-center text-sm text-slate-500">Type at least 2 letters.</p>
              ) : !busy && hits.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-slate-500">Nothing found for &ldquo;{q}&rdquo;.</p>
              ) : (
                Object.entries(groups).map(([section, list]) => (
                  <div key={section} className="mb-2">
                    <p className="px-3 py-1 text-xs font-semibold text-slate-500">{section}</p>
                    {list.map((h) => {
                      const i = hits.indexOf(h);
                      return (
                        <button key={h.href} onMouseEnter={() => setActive(i)} onClick={() => go(h)}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === active ? "bg-mint text-brand-600" : "text-slate-800"}`}>
                          <span className="truncate font-medium">{h.label}</span>
                          {h.sub && <span className="shrink-0 truncate text-xs text-slate-500">{h.sub}</span>}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
