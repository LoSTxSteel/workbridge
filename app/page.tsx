import Link from "next/link";
import { ArrowRight, CalendarClock, Check, FileText, HardHat, Landmark, Tractor, Upload } from "lucide-react";
import { PriceCompare } from "@/components/PriceCompare";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { Contours } from "@/components/Contours";
import { JobHub } from "@/components/JobHub";
import { money, PLANS, QUOTE_NOTE, TRIAL_DAYS, type PlanKey } from "@/lib/plans";
import { LEGAL } from "@/lib/legal";

export const metadata = {
  title: "Worksbridge: job, plant and money software for small groundworks and trade firms",
  description: "Know what every job made. Jobs, plant hire, staff tickets, invoices and CIS for small UK groundworks and trade firms, from £14.99 a month for the whole business. 14-day free trial, no card.",
};

// What a real Monday looks like in Worksbridge: the hero shows the product's job, not a slogan.
const WEEK = [
  { when: "Today", what: "8T excavator due back to Plant Hire Ltd", where: "Oak Lane driveway", tone: "bg-amber-400" },
  { when: "Wed", what: "Sam Taylor's CPCS A59 card expires", where: "Book the renewal course", tone: "bg-red-400" },
  { when: "Fri", what: "Invoice INV-0042 overdue, £4,820", where: "Acme Developments", tone: "bg-red-400" },
  { when: "19th", what: "CIS return due: 3 subcontractors, £1,940 held back", where: "Figures ready", tone: "bg-hivis" },
  { when: "Next week", what: "Transit AB12 CDE MOT", where: "Vehicles", tone: "bg-white/40" },
];

const FEATURES = [
  { icon: HardHat, title: "Your team and their tickets", body: "CSCS, CPCS, NPORS and first aid on each person, with a warning before anything expires. Staff log in and see only their jobs." },
  { icon: Tractor, title: "Plant hire and vans", body: "Know what's on hire, what it costs on each job and when it's due back. Off-hire several machines at once. MOT, insurance and tax dates for every vehicle." },
  { icon: FileText, title: "Quotes, invoices and job profit", body: "Turn a quote into a job or an invoice in one click. Add costs, payments and supplier invoices on the job page and watch its profit as you go." },
  { icon: Landmark, title: "CIS and reverse charge, done right", body: "Worksbridge works out what to hold back from each subcontractor and adds up your monthly return. Reverse charge VAT on invoices with one tick." },
  { icon: CalendarClock, title: "Nothing slips", body: "Insurance renewals, harness and lifting gear inspections, bills to pay and hire returns in one list, with reminders before they're due." },
  { icon: Upload, title: "Bring your data with you", body: "Paste from Excel or upload exports from Sage, Xero or QuickBooks. You see a preview before anything is saved." },
];

// The owners' own words (from talking to small firms), each with what changes.
const PAINS = [
  ["\u201cI don't know if a job made money until the accountant tells me, months later.\u201d", "Every job shows its value, costs and profit as you go."],
  ["\u201cForgot to off-hire the digger. Paid for two extra weeks.\u201d", "Hire returns remind you, and each machine is costed by the day."],
  ["\u201cA lad's card ran out and we got turned away from site.\u201d", "Tickets and training warn you before they expire."],
  ["\u201cChasing who owes me, and who I owe, takes my Sunday.\u201d", "Unpaid invoices and bills to pay sit in one list with due dates."],
  ["\u201cThe CIS return stresses me out every month.\u201d", "Deductions are worked out as you pay, and the month adds itself up."],
  ["\u201cEverything's in texts, paper, spreadsheets and my head.\u201d", "One place for jobs, people, plant and money, on your phone."],
];

const FAQ = [
  ["Do I need a card to try it?", `No. You get ${TRIAL_DAYS} days with everything switched on. Choose a plan when you're ready, or simply stop.`],
  ["Can my employees see what jobs are worth?", "No. Employees only see the jobs they're on: site, dates and what's involved. Prices, invoices and money are for owners and admins only, and that's enforced by the database, not just hidden on screen."],
  ["We use Sage or Xero for the books. Does this replace it?", "No. Worksbridge runs the jobs, people, plant and paperwork. Your accountant still does the books, and you can download everything as spreadsheets for them, including your monthly CIS figures."],
  ["How do I get my existing customers and staff in?", "Copy them out of Excel and paste them in, or upload an export from Sage, Xero or QuickBooks. You see a preview first, and running the same file twice won't make duplicates."],
  ["Is my data safe?", "Every business's records are kept apart and checked on every request. Logins can use a code from your phone as a second step, and every change is recorded behind the scenes."],
  ["Will it work on my phone?", "Yes. Worksbridge runs in your phone's web browser, so there's nothing to install. Tip: use \"Add to Home Screen\" and it opens like an app."],
  ["Is there a contract?", "No contract and no setup fee. Pay monthly, or yearly to get 2 months free. Cancel any time from your billing page and download all your data before you go."],
  ["Is it only for groundworkers?", "It's built around groundworks (plant hire, CIS, tickets, job profit), and it suits most small trade firms with a crew: civils, drainage, landscaping, building and more."],
  ["Is it just me if I get stuck?", "No. Email support@worksbridge.co.uk. If moving your spreadsheets over is a pain, send them to us and we'll help."],
];

export default function HomePage() {
  const [lead, second, ...rest] = FEATURES;
  return (
    <div data-site className={`bg-card dark`}>
      <SiteHeader />
      <main>
        {/* Hero: deep forest, survey contours, and the week Worksbridge would flag for you. */}
        <section className="relative overflow-hidden bg-forest-950 text-white">
          <Contours className="text-hivis/35" />
          <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-brand-600/25 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-48 left-1/3 h-[420px] w-[420px] rounded-full bg-azure/15 blur-3xl" aria-hidden />
          <div className="pointer-events-none absolute right-1/4 top-1/2 h-[260px] w-[260px] rounded-full bg-sun/10 blur-3xl" aria-hidden />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 md:grid-cols-[1.15fr_1fr] md:pb-28 md:pt-24">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-white/80"><span className="h-1.5 w-1.5 rounded-full bg-sun" aria-hidden />For small UK groundworks and trade firms</p>
              <h1 className="font-display max-w-[17ch] text-[2.5rem] font-extrabold leading-[1] sm:text-[3.9rem]">Know what every job made. <span className="text-sweep">Before the accountant does.</span></h1>
              <p className="mt-6 max-w-[50ch] text-lg leading-relaxed text-white/75">
                Jobs, plant hire, staff tickets, invoices and CIS in one simple app. One price for the whole business, not per person.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/signup" className="group inline-flex items-center gap-2 rounded-md bg-hivis px-6 py-3.5 font-bold text-forest-950 shadow-lg shadow-hivis/20 hover:bg-white">Start your {TRIAL_DAYS}-day free trial<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
                <form action="/demo" method="post" id="demo">
                  <button className="rounded-md border border-white/30 px-6 py-3.5 font-semibold text-white hover:border-white hover:bg-white/10">Look around a demo</button>
                </form>
              </div>
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/65">
                {["No card needed", "No contract", "We move your data for free", `From £${money(PLANS.starter.monthly)} a month`].map((t) => <li key={t} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-hivis" aria-hidden />{t}</li>)}
              </ul>
            </div>

            <figure className="rounded-2xl border border-white/10 bg-white/[0.06] p-2 backdrop-blur-sm">
              <figcaption className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="font-display font-bold text-white">This week</span>
                <span className="text-white/55">What Worksbridge flags for you</span>
              </figcaption>
              <ul className="rise space-y-1.5">
                {WEEK.map((w) => (
                  <li key={w.what} className="flex items-start gap-4 rounded-xl bg-forest-900/80 px-4 py-3.5">
                    <span className="w-16 shrink-0 pt-0.5 text-sm text-white/50">{w.when}</span>
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${w.tone}`} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium text-white">{w.what}</span>
                      <span className="block text-sm text-white/55">{w.where}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </figure>
          </div>
        </section>

        {/* The owners' problems, each with what changes. */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
            <div className="md:sticky md:top-28 md:self-start">
              <h2 className="font-display text-4xl font-extrabold leading-[1.02] text-slate-900 sm:text-5xl">Sound familiar?</h2>
              <p className="mt-4 max-w-[34ch] text-lg text-slate-600">What small firm owners told us, and what changes with Worksbridge.</p>
            </div>
            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {PAINS.map(([pain, fix]) => (
                <li key={pain} className="group grid gap-2 py-6 sm:grid-cols-[1.2fr_1fr] sm:gap-8">
                  <p className="text-xl font-semibold leading-snug text-slate-900">{pain}</p>
                  <p className="flex gap-2.5 leading-relaxed text-slate-600"><span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white"><Check className="h-3 w-3" aria-hidden /></span>{fix}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* The signature piece: one job, and everything Worksbridge ties to it. */}
        <section className="bg-paper">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
            <h2 className="font-display max-w-[18ch] text-4xl font-extrabold leading-[1.02] text-slate-900 sm:text-5xl">One job. Everything that touches it, in one place.</h2>
            <p className="mt-4 max-w-[58ch] text-lg text-slate-600">Click around this example job. The crew, the hired machine, the kit, the receipts and the invoice all feed its profit, live.</p>
            <div className="mt-12"><JobHub /></div>
            <p className="mt-6 text-xs text-slate-500">Example job and figures, to show how it works.</p>
          </div>
        </section>

        {/* What's inside: two lead features large, the rest smaller. */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <h2 className="font-display max-w-[22ch] text-4xl font-extrabold leading-[1.02] text-slate-900 sm:text-5xl">Everything a contractor keeps in their head, written down</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-12">
            {[lead, second].map(({ icon: Icon, title, body }, i) => (
              <div key={title} className={`relative overflow-hidden rounded-2xl p-7 text-white md:col-span-6 md:p-9 ${i ? "bg-ink" : "bg-forest-900"}`}>
                <div className={`pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-2xl ${i ? "bg-sun/25" : "bg-coral/25"}`} aria-hidden />
                <Icon className={`relative h-7 w-7 ${i ? "text-sun" : "text-coral"}`} aria-hidden />
                <h3 className="font-display relative mt-6 text-2xl font-bold">{title}</h3>
                <p className="relative mt-2 max-w-[48ch] leading-relaxed text-white/70">{body}</p>
              </div>
            ))}
            {rest.map(({ icon: Icon, title, body }, i) => (
              <div key={title} className="rounded-2xl border border-slate-200 p-6 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-brand-600 md:col-span-6 lg:col-span-3">
                <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${["bg-azure/15 text-azure", "bg-hivis/15 text-brand-600", "bg-sun/20 text-amber-600", "bg-lilac/15 text-lilac"][i % 4]}`}><Icon className="h-5 w-5" aria-hidden /></span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{title}</h3>
                <p className="mt-1.5 leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <Link href="/tools" className="group relative flex flex-col gap-5 overflow-hidden rounded-2xl bg-ink p-7 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <Contours className="text-azure/20" />
            <span className="relative">
              <span className="font-display block text-2xl font-extrabold sm:text-3xl">Free tools for the questions that come up every week</span>
              <span className="mt-2 block max-w-[60ch] leading-relaxed text-white/70">CIS calculator, retention calculator, VAT reverse charge checker and RIDDOR deadline checker. No sign-up needed.</span>
            </span>
            <span className="relative inline-flex shrink-0 items-center gap-2 self-start rounded-md bg-sun px-5 py-3 font-bold text-ink sm:self-center">Open the free tools<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
          </Link>
        </section>

        <section className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-5 rounded-2xl border-2 border-brand-600 bg-mint p-7 sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div>
              <p className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">We&apos;ll move your data for you. Free.</p>
              <p className="mt-2 max-w-[62ch] leading-relaxed text-slate-700">Switching from spreadsheets, Sage, Xero, QuickBooks or another app? Start your trial, then email us your files. We&apos;ll bring your customers, staff, vans, plant and jobs across for you.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/signup" className="rounded-md bg-brand-600 px-5 py-3 font-bold text-white hover:bg-brand-500">Start free trial</Link>
              <a href={`mailto:${LEGAL.email}?subject=${encodeURIComponent("Please move my data to Worksbridge")}`} className="rounded-md border-2 border-slate-900 px-5 py-2.5 font-bold text-slate-900 hover:bg-white">Email us your files</a>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <h2 className="font-display text-4xl font-extrabold leading-[1.02] text-slate-900 sm:text-5xl">Up and running in an afternoon</h2>
          <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            <span className="absolute left-0 right-0 top-5 hidden h-px bg-slate-200 md:block" aria-hidden />
            {[
              ["Sign up", "Tell us your business name. We check every new account before it goes live, to keep out fake businesses."],
              ["Bring your lists across", "Paste your customers, staff, vans and plant from Excel, or upload an export from your accounts software. Or send us your files and we'll move everything across for you, free."],
              ["Invite your team", "Each person gets an email, picks their own password and sees only what you allow."],
            ].map(([t, d], i) => (
              <li key={t} className="relative">
                <span className={`font-display flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ring-8 ring-card ${["bg-hivis text-forest-950", "bg-sun text-ink", "bg-coral text-white"][i]}`}>{i + 1}</span>
                <h3 className="mt-5 text-xl font-bold text-slate-900">{t}</h3>
                <p className="mt-2 leading-relaxed text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-paper">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="font-display max-w-[16ch] text-4xl font-extrabold leading-[1.02] text-slate-900 sm:text-5xl">One price per business, not per person</h2>
              <Link href="/pricing" className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-500">Compare plans in full<ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            <p className="mt-4 max-w-[62ch] text-lg text-slate-600">Most job apps charge for every person who logs in, so the bill grows with your crew. Worksbridge doesn&apos;t.</p>
            <div className="mt-10"><PriceCompare /></div>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {(Object.keys(PLANS) as PlanKey[]).map((k) => (
                <div key={k} className={`rounded-2xl p-7 ${k === "professional" ? "bg-forest-900 text-white" : "border border-slate-200 bg-card"}`}>
                  <div className="flex items-center justify-between">
                    <h3 className={`font-display text-xl font-bold ${k === "professional" ? "text-white" : "text-slate-900"}`}>{PLANS[k].name}</h3>
                    {k === "professional" && <span className="rounded-full bg-sun px-2.5 py-0.5 text-xs font-bold text-ink">Most popular</span>}
                  </div>
                  <p className={`font-display mt-4 text-4xl font-extrabold tabular-nums ${k === "professional" ? "text-white" : "text-slate-900"}`}>£{money(PLANS[k].monthly)}<span className={`font-sans text-base font-normal ${k === "professional" ? "text-white/60" : "text-slate-500"}`}> a month</span></p>
                  <p className={`text-sm ${k === "professional" ? "text-white/60" : "text-slate-500"}`}>+VAT, or £{money(PLANS[k].yearly)} a year</p>
                  <ul className={`mt-6 space-y-2 text-[15px] ${k === "professional" ? "text-white/85" : "text-slate-700"}`}>
                    {PLANS[k].features.map((f) => <li key={f} className="flex gap-2"><Check className={`mt-1 h-4 w-4 shrink-0 ${k === "professional" ? "text-hivis" : "text-brand-600"}`} aria-hidden />{f}</li>)}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-5 text-sm text-slate-600">{QUOTE_NOTE}</p>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-[1fr_2fr] md:py-28">
          <h2 className="font-display text-4xl font-extrabold leading-[1.02] text-slate-900 sm:text-5xl">Questions owners ask us</h2>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-slate-900 hover:text-brand-600">
                  {q}
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-xl leading-none text-slate-500 transition-transform group-open:rotate-45 group-open:border-coral group-open:text-coral" aria-hidden>+</span>
                </summary>
                <p className="mt-3 max-w-[65ch] leading-relaxed text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-forest-950 px-6 py-12 text-white sm:px-14 sm:py-20">
            <Contours className="text-hivis/20" />
            <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-coral/20 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-azure/20 blur-3xl" aria-hidden />
            <div className="relative flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="font-display max-w-[14ch] text-4xl font-extrabold leading-[1.02] sm:text-6xl">Try it on your next job</h2>
                <p className="mt-4 max-w-[52ch] text-white/70">{TRIAL_DAYS} days free with everything included. Your records are private to your business and protected by two-step login.</p>
              </div>
              <Link href="/signup" className="group inline-flex items-center gap-2 self-start whitespace-nowrap rounded-md bg-hivis px-7 py-4 font-bold text-forest-950 hover:bg-white md:self-auto">Start free trial<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
