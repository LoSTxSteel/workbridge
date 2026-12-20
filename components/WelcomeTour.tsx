"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

// First-run tour for a new firm's owners and admins: what each page is for and the first thing to do there.
// shortcut: "finished" is remembered per person per firm in this browser; move to the database if people complain it reappears on a new device.

const STEPS = [
  { href: "/dashboard", title: "Welcome to Worksbridge", body: "This is your dashboard: money in and out, overdue invoices, and anything that needs you today. It fills in as you add things. This tour shows you where everything is." },
  { href: "/customers", title: "1. Add your customers", body: "Click Add customer, or use Import to bring them across from a spreadsheet. Each customer's page then shows their jobs and invoices." },
  { href: "/employees", title: "2. Add your crew and subcontractors", body: "Add each person with their pay rate and, for subcontractors, their CIS status and UTR. Open a person to add their CSCS or CPCS cards (you'll be warned before they run out) and to invite them to log in on their phone." },
  { href: "/jobs", title: "3. Create a job", body: "Click Add job, pick the customer and dates. On the job you can put people, vans and hired plant on it, log costs, add documents like RAMS, and see what it's made." },
  { href: "/calendar", title: "4. See who's where", body: "Every job, hired machine and approved holiday on one calendar. Switch between month, week and one row per person." },
  { href: "/machinery", title: "5. Plant hire", body: "Log each machine you hire with its rate and due-back date. It costs the job every day it's out, and reminds you before it's due back." },
  { href: "/plant", title: "6. Owned plant", body: "Machines you own, with their inspection and service dates. Upload inspection certificates and email them to a site manager in a couple of clicks." },
  { href: "/vehicles", title: "7. Vans", body: "Add each van's MOT, insurance, tax and service dates. You'll get reminders before each one." },
  { href: "/invoices", title: "8. Quotes and invoices", body: "Make a quote, turn it into an invoice in one click, download it as a PDF and record payments as they come in." },
  { href: "/cis", title: "9. CIS", body: "Record what you pay each subcontractor. The deduction is worked out for you and each month is totalled up for your return." },
  { href: "/staff-pay", title: "10. Staff pay", body: "Record what each person is paid and see the tax year's totals. Bank details are encrypted and need your 2FA code to see." },
  { href: "/reminders", title: "11. Reminders", body: "Everything coming up or overdue in one list: tickets, MOTs, plant due back, unpaid invoices. The bell at the top shows how many." },
  { href: "/account", title: "12. Keep your account safe", body: "Turn on two-step verification here. It takes a minute, and you'll need it for bank details. That's the tour. The Guides on our website go into more detail." },
];
const EVENT = "wb-tour-restart";

/** Starts on its own once for a new firm (auto), and again whenever "Show me around" is clicked. Only steps for pages this person can open. */
export function WelcomeTour({ scope, auto, pages }: { scope: string; auto: boolean; pages: string[] }) {
  const router = useRouter();
  const path = usePathname();
  const steps = STEPS.filter((s) => pages.includes(s.href));
  const key = `wb_tour:${scope}`; // step number, or "done"
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch {}
    if (saved !== "done" && (auto || saved !== null)) setStep(Math.min(Number(saved ?? 0) || 0, steps.length - 1));
    const restart = () => { try { localStorage.setItem(key, "0"); } catch {} setStep(0); router.push(steps[0].href); };
    window.addEventListener(EVENT, restart);
    return () => window.removeEventListener(EVENT, restart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, auto]);

  const save = (v: string) => { try { localStorage.setItem(key, v); } catch {} };
  const go = (n: number) => {
    if (n >= steps.length) { save("done"); setStep(null); return; }
    save(String(n));
    setStep(n);
    router.push(steps[n].href);
  };
  const close = () => { save("done"); setStep(null); };
  const s = step === null ? null : steps[step];
  if (!s) return null;

  return (
    <aside aria-label="Getting started tour" className="fixed bottom-24 right-4 z-40 w-[min(92vw,24rem)] rounded-lg border border-slate-200 bg-card p-5 shadow-xl lg:bottom-20">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold text-brand-600">Getting started: {step! + 1} of {steps.length}</p>
        <button onClick={close} aria-label="Close the tour" className="-m-1 rounded-full p-1 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
      </div>
      <h2 className="mt-1 text-base font-bold text-slate-900">{s.title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.body}</p>
      {path !== s.href && <button onClick={() => router.push(s.href)} className="mt-2 text-sm font-semibold text-brand-600 underline">Show me this page</button>}
      <div className="mt-4 flex items-center justify-between gap-2">
        <button onClick={() => go(step! - 1)} disabled={step === 0} className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:invisible">Back</button>
        <div className="flex items-center gap-2">
          {step! + 1 < steps.length && <button onClick={close} className="rounded-md px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100">Skip tour</button>}
          <button onClick={() => go(step! + 1)} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">{step! + 1 < steps.length ? "Next" : "Finish"}</button>
        </div>
      </div>
    </aside>
  );
}

/** "Show me around" link (dashboard): starts the tour again. */
export function RestartTour() {
  return (
    <button onClick={() => window.dispatchEvent(new Event(EVENT))} className="text-sm font-semibold text-brand-600 underline hover:text-brand-500">
      Show me around
    </button>
  );
}
