"use client";

import { useEffect, useRef, useState } from "react";
import { HardHat, Landmark, PackageCheck, Receipt, Tractor } from "lucide-react";

// One example job and everything Worksbridge ties to it. Example figures, labelled as such on the page.
const HIRE_DAY = 180;
const NODES = [
  { key: "crew", tone: "coral", icon: HardHat, title: "Crew", line: "3 on site", note: "Sam's CPCS card expires Wed", x: 16, y: 18,
    body: "Everyone on the job, with their CSCS, CPCS and first aid cards on file. You hear about an expiring card before site does, and each person sees only the jobs they're on." },
  { key: "plant", tone: "sun", icon: Tractor, title: "Plant hire", line: `8T excavator, £${HIRE_DAY}/day`, note: "Due back Friday", x: 84, y: 18,
    body: "Every machine on hire is costed to the job by the day, with a reminder before it's due back. Off-hire several at once when the job's done." },
  { key: "kit", tone: "azure", icon: PackageCheck, title: "Kit", line: "Harness inspected", note: "Next check 14 Jan", x: 8, y: 80,
    body: "Harnesses, lifting gear and tools with their inspection dates and certificates. Anything overdue goes to the top so it doesn't go on site." },
  { key: "costs", tone: "lilac", icon: Receipt, title: "Costs", line: "Materials £3,100", note: "Fuel £240 · receipts scanned", x: 92, y: 80,
    body: "Snap a receipt or upload a supplier invoice and it lands on the job. Labour from the team adds itself in." },
  { key: "invoice", tone: "hivis", icon: Landmark, title: "Invoice and CIS", line: "£12,000, reverse charge", note: "£1,200 CIS held on labour", x: 50, y: 96,
    body: "Turn the quote into an invoice in one click. CIS on the labour and domestic reverse charge VAT are worked out for you, and the PDF shows both." },
] as const;

// Full class names so Tailwind keeps them.
const CHIP: Record<string, string> = {
  coral: "bg-coral/15 text-coral", sun: "bg-sun/20 text-amber-600", azure: "bg-azure/15 text-azure", lilac: "bg-lilac/15 text-lilac", hivis: "bg-hivis/15 text-brand-600",
};

const BASE = { value: 12000, labour: 4200, materials: 3340, hireDays: 10 };

function useTween(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(target); from.current = target; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 500);
      const v = Math.round(a + (target - a) * (1 - (1 - k) ** 3));
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(step); else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown;
}

const gbp = (n: number) => `£${n.toLocaleString("en-GB")}`;

export function JobHub() {
  const [active, setActive] = useState<(typeof NODES)[number]["key"]>("plant");
  const [late, setLate] = useState(false);
  const hire = (BASE.hireDays + (late ? 3 : 0)) * HIRE_DAY;
  const profit = BASE.value - BASE.labour - BASE.materials - hire;
  const shown = useTween(profit);
  const node = NODES.find((n) => n.key === active)!;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-center">
      <div className="relative mx-auto aspect-[5/4] w-full max-w-[640px] max-lg:aspect-auto">
        {/* Lines from the job to each part of it (desktop only). */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 hidden h-full w-full lg:block">
          {NODES.map((n) => (
            <line key={n.key} x1="50" y1="48" x2={n.x} y2={n.y} vectorEffect="non-scaling-stroke"
              className={n.key === active ? "hub-line-on" : "hub-line"} />
          ))}
        </svg>

        <div className="relative z-10 mx-auto w-full max-w-xs rounded-xl border border-forest-700 bg-forest-900 p-5 text-white shadow-[0_20px_60px_-20px_rgb(6_40_25/0.6)] lg:absolute lg:left-1/2 lg:top-[48%] lg:w-64 lg:-translate-x-1/2 lg:-translate-y-1/2">
          <p className="text-xs font-medium text-hivis">Example job</p>
          <p className="font-display mt-1 text-xl font-extrabold">Oak Lane driveway</p>
          <p className="mt-3 text-xs text-white/60">Profit so far</p>
          <p className={`font-display text-4xl font-extrabold tabular-nums ${late ? "text-amber-300" : "text-white"}`} aria-live="polite">{gbp(shown)}</p>
          <p className="mt-1 text-xs text-white/60">{gbp(BASE.value)} job, less labour, materials and {gbp(hire)} hire</p>
        </div>

        <ul className="relative z-10 mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:absolute lg:inset-0 lg:mt-0 lg:block">
          {NODES.map(({ key, tone, icon: Icon, title, line, x, y }) => (
            <li key={key} className="lg:absolute lg:-translate-x-1/2 lg:-translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
              <button
                type="button"
                onClick={() => setActive(key)}
                aria-pressed={active === key}
                className={`group flex w-full items-center gap-3 rounded-xl border bg-card px-3.5 py-3 text-left shadow-sm transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:shadow-md lg:w-48 ${active === key ? "border-brand-600 ring-2 ring-brand-600/25" : "border-slate-200"}`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${CHIP[tone]} ${active === key ? "ring-2 ring-current" : ""}`}><Icon className="h-[18px] w-[18px]" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{title}</span>
                  <span className="block truncate text-xs text-slate-500">{line}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-card p-6 sm:p-7">
        <p className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${CHIP[node.tone]}`}>{node.title}</p>
        <p className="font-display mt-1 text-2xl font-extrabold text-slate-900">{node.line}</p>
        <p className="mt-1 text-sm text-slate-500">{node.note}</p>
        <p className="mt-4 leading-relaxed text-slate-700">{node.body}</p>
        {active === "plant" && (
          <label className="mt-5 flex cursor-pointer items-center justify-between gap-4 rounded-lg bg-slate-100 px-4 py-3 text-sm">
            <span><span className="font-semibold text-slate-900">Forget to off-hire it?</span><span className="block text-slate-500">3 extra days on hire</span></span>
            <input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-slate-300 transition-colors before:block before:h-4 before:w-4 before:translate-x-0.5 before:rounded-full before:bg-white before:transition-transform checked:bg-coral checked:before:translate-x-[18px]" />
          </label>
        )}
        {late && active === "plant" && <p className="mt-3 text-sm font-medium text-amber-700">That&apos;s {gbp(3 * HIRE_DAY)} straight off this job&apos;s profit. Worksbridge reminds you before the return date.</p>}
      </div>
    </div>
  );
}
