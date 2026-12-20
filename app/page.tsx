import Link from "next/link";
import { CalendarClock, Check, FileText, HardHat, Landmark, Tractor, Upload } from "lucide-react";
import { PriceCompare } from "@/components/PriceCompare";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { money, PLANS, QUOTE_NOTE, TRIAL_DAYS, type PlanKey } from "@/lib/plans";

export const metadata = {
  title: "Worksbridge: job, plant and money software for small groundworks and trade firms",
  description: "Know what every job made. Jobs, plant hire, staff tickets, invoices and CIS for small UK groundworks and trade firms, from £14.99 a month for the whole business. 14-day free trial, no card.",
};

// What a real Monday looks like in Worksbridge: the hero shows the product's job, not a slogan.
const WEEK = [
  { when: "Today", what: "8T excavator due back to Plant Hire Ltd", where: "Oak Lane driveway", tone: "bg-hivis" },
  { when: "Wed", what: "Sam Taylor's CPCS A59 card expires", where: "Book the renewal course", tone: "bg-red-500" },
  { when: "Fri", what: "Invoice INV-0042 overdue, £4,820", where: "Acme Developments", tone: "bg-red-500" },
  { when: "19th", what: "CIS return due: 3 subcontractors, £1,940 held back", where: "Figures ready", tone: "bg-brand-500" },
  { when: "Next week", what: "Transit AB12 CDE MOT", where: "Vehicles", tone: "bg-slate-400" },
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
  return (
    <div className="bg-card">
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-md bg-mint px-3 py-1 text-sm font-semibold text-brand-600">Built for small firms of 1 to 20 people</p>
            <h1 className="max-w-[16ch] text-[2.6rem] font-extrabold leading-[1.04] tracking-tight text-slate-900 sm:text-6xl">Know what every job made. Before the accountant does.</h1>
            <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-slate-600">
              Jobs, plant hire, staff tickets, invoices and CIS in one simple app for small UK groundworks and trade firms. One price for the whole business, not per person.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="rounded-md bg-brand-600 px-6 py-3.5 font-bold text-white hover:bg-brand-500">Start your {TRIAL_DAYS}-day free trial</Link>
              <form action="/demo" method="post" id="demo">
                <button className="rounded-md border-2 border-slate-900 px-6 py-3 font-bold text-slate-900 hover:bg-slate-100">Look around a demo</button>
              </form>
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
              {["No card needed", "No contract", "Cancel any time", `From £${money(PLANS.starter.monthly)} a month`].map((t) => <li key={t} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-brand-600" aria-hidden />{t}</li>)}
            </ul>
          </div>

          <figure className="overflow-hidden rounded-3xl border border-slate-200 bg-card">
            <figcaption className="flex items-center justify-between bg-mint px-5 py-3.5 text-sm text-slate-900">
              <span className="font-semibold">This week</span>
              <span className="text-slate-600">What Worksbridge flags for you</span>
            </figcaption>
            <ul className="divide-y divide-slate-100">
              {WEEK.map((w) => (
                <li key={w.what} className="flex items-start gap-4 px-5 py-3.5">
                  <span className="w-16 shrink-0 pt-0.5 text-sm font-medium text-slate-500">{w.when}</span>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${w.tone}`} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-slate-900">{w.what}</span>
                    <span className="block text-sm text-slate-500">{w.where}</span>
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Sound familiar?</h2>
          <p className="mt-2 max-w-[60ch] text-lg text-slate-600">What small firm owners told us, and what changes with Worksbridge.</p>
          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PAINS.map(([pain, fix]) => (
              <li key={pain} className="rounded-3xl border border-slate-200 p-6">
                <p className="text-lg font-semibold leading-snug text-slate-900">{pain}</p>
                <p className="mt-3 flex gap-2 leading-relaxed text-slate-600"><Check className="mt-1 h-4 w-4 shrink-0 text-brand-600" aria-hidden />{fix}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-slate-100">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="max-w-[30ch] text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Everything a small contractor keeps in their head, written down</h2>
            <div className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div key={title}>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-card"><Icon className="h-5 w-5 text-brand-600" aria-hidden /></span>
                  <h3 className="mt-3 text-lg font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 leading-relaxed text-slate-600">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6">
          <Link href="/cis-calculator" className="flex flex-col gap-4 rounded-3xl border-2 border-brand-600 p-6 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <span>
              <span className="block text-2xl font-extrabold tracking-tight text-slate-900">Paying a subcontractor this week?</span>
              <span className="mt-1.5 block leading-relaxed text-slate-600">Our free CIS calculator shows what to hold back for HMRC, what to pay them and when the return is due. No sign-up needed.</span>
            </span>
            <span className="shrink-0 self-start rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white sm:self-center">Open the CIS calculator</span>
          </Link>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Up and running in an afternoon</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              ["Sign up", "Tell us your business name. We check every new account before it goes live, to keep out fake businesses."],
              ["Bring your lists across", "Paste your customers, staff, vans and plant from Excel, or upload an export from your accounts software. Stuck? Send it to us and we'll help."],
              ["Invite your team", "Each person gets an email, picks their own password and sees only what you allow."],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-3xl border border-slate-200 p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-card">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{t}</h3>
                <p className="mt-1.5 leading-relaxed text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-slate-100">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">One price per business, not per person</h2>
              <Link href="/pricing" className="font-semibold text-brand-600 hover:text-brand-500">Compare plans in full</Link>
            </div>
            <p className="mt-2 max-w-[62ch] text-lg text-slate-600">Most job apps charge for every person who logs in, so the bill grows with your crew. Worksbridge doesn&apos;t.</p>
            <div className="mt-8"><PriceCompare /></div>
            <p className="mt-4 text-sm text-slate-600">{QUOTE_NOTE}</p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {(Object.keys(PLANS) as PlanKey[]).map((k) => (
                <div key={k} className={`rounded-3xl border bg-card p-7 ${k === "professional" ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-slate-900">{PLANS[k].name}</h3>
                    {k === "professional" && <span className="rounded-md bg-mint px-2.5 py-0.5 text-xs font-bold text-brand-600">Most popular</span>}
                  </div>
                  <p className="mt-3 text-4xl font-semibold tabular-nums text-slate-900">£{money(PLANS[k].monthly)}<span className="text-base font-normal text-slate-500"> a month</span></p>
                  <p className="text-sm text-slate-500">+VAT, or £{money(PLANS[k].yearly)} a year</p>
                  <ul className="mt-5 space-y-2 text-[15px] text-slate-700">
                    {PLANS[k].features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{f}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Questions owners ask us</h2>
          <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium text-slate-900">
                  {q}
                  <span className="text-2xl leading-none text-slate-400 group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-2 max-w-[65ch] leading-relaxed text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
          <div className="flex flex-col gap-5 rounded-lg bg-hivis px-5 py-7 sm:flex-row sm:items-center sm:gap-8 sm:rounded-3xl sm:px-12 sm:py-12">
            <div className="sm:flex-1">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Try it on your next job</h2>
              <p className="mt-2 max-w-[60ch] text-sm text-slate-900 sm:text-base">{TRIAL_DAYS} days free with everything included. Your records are private to your business and protected by two-step login.</p>
            </div>
            <Link href="/signup" className="self-start whitespace-nowrap rounded-md bg-slate-950 px-6 py-3 font-bold text-white hover:opacity-90 sm:self-auto sm:px-7 sm:py-3.5">Start free trial</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
