"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

// Demo firm only: a short guided tour, and every save or add button greyed out with a "this is a demo" note.
// The database refuses demo changes anyway; this just tells the visitor why before they try.

const STEPS = [
  { href: "/dashboard", title: "Your day at a glance", body: "Money in and out, overdue invoices, and anything that needs you today, like a van MOT or a ticket about to run out." },
  { href: "/jobs", title: "Every job in one list", body: "Jobs are grouped by stage. Open one to see the team, vans and hired plant on it, its costs and what it's made so far." },
  { href: "/calendar", title: "Who's where", body: "Jobs, hired plant and approved holidays on one calendar, by month, week or person." },
  { href: "/employees", title: "Your crew and subcontractors", body: "Pay rates, CIS status and tickets. CSCS and CPCS cards that are running out get flagged before they do." },
  { href: "/machinery", title: "Hired plant", body: "See what's on hire, which job it's costing, and what's due back, so you stop paying for idle machines." },
  { href: "/invoices", title: "Quotes and invoices", body: "Turn a quote into an invoice in one click, send it as a PDF and see who still owes you." },
  { href: "/cis", title: "CIS done for you", body: "Deductions worked out for each subcontractor, ready for your monthly CIS return." },
  { href: "/finances", title: "Every pound, tied to a job", body: "All costs and payments in one place, so you know what each job really made." },
];
const KEY = "wb_demo_tour"; // step number, or "done"

export function DemoMode() {
  const router = useRouter();
  const path = usePathname();
  const [step, setStep] = useState<number | null>(null);
  const [note, setNote] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = sessionStorage.getItem(KEY); } catch {}
    setStep(saved === "done" ? null : Number(saved ?? 0) || 0);
  }, []);

  useEffect(() => {
    document.body.classList.add("demo-mode");
    let timer: ReturnType<typeof setTimeout>;
    const tell = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); setNote(true); clearTimeout(timer); timer = setTimeout(() => setNote(false), 4000); };
    // Saving: forms that post (search and filter forms use GET and still work; logging out is allowed).
    const onSubmit = (e: Event) => {
      const form = e.target as HTMLFormElement;
      if (form.method !== "post" || form.hasAttribute("data-demo-ok")) return;
      tell(e);
    };
    // Adding: links to "new" pages.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (a && a.origin === location.origin && a.pathname.endsWith("/new")) tell(e);
    };
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.body.classList.remove("demo-mode");
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("click", onClick, true);
      clearTimeout(timer);
    };
  }, []);

  const go = (n: number) => {
    try { sessionStorage.setItem(KEY, n >= STEPS.length ? "done" : String(n)); } catch {}
    if (n >= STEPS.length) { setStep(null); return; }
    setStep(n);
    router.push(STEPS[n].href);
  };
  const close = () => { try { sessionStorage.setItem(KEY, "done"); } catch {} setStep(null); };
  const s = step === null ? null : STEPS[step];

  return (
    <>
      {note && (
        <p role="status" className="fixed bottom-24 left-1/2 z-50 w-[min(92vw,26rem)] -translate-x-1/2 rounded-lg bg-[#0f172a] px-4 py-3 text-center text-sm text-white shadow-lg">
          This is a demo version, so nothing can be added or saved. <a href="/demo/exit" className="font-semibold text-[#6ee7b7] underline">Start your free trial</a> to use it for real.
        </p>
      )}
      {s && (
        <aside aria-label="Demo tour" className="fixed bottom-24 right-4 z-40 w-[min(92vw,22rem)] rounded-lg border border-slate-200 bg-card p-5 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-brand-600">Tour: {step! + 1} of {STEPS.length}</p>
            <button onClick={close} aria-label="Close the tour" className="-m-1 rounded-full p-1 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
          <h2 className="mt-1 text-base font-bold text-slate-900">{s.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{s.body}</p>
          {path !== s.href && <button onClick={() => router.push(s.href)} className="mt-2 text-sm font-semibold text-brand-600 underline">Show me this page</button>}
          <div className="mt-4 flex items-center justify-between gap-2">
            <button onClick={() => go(step! - 1)} disabled={step === 0} className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:invisible">Back</button>
            {step! + 1 < STEPS.length ? (
              <button onClick={() => go(step! + 1)} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Next</button>
            ) : (
              <a href="/demo/exit" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Start your free trial</a>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
