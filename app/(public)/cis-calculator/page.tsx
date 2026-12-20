import Link from "next/link";
import { CisCalculator } from "@/components/CisCalculator";

export const metadata = {
  title: "Free CIS calculator: work out a subcontractor's CIS deduction — Worksbridge",
  description: "Work out the CIS deduction and net payment for a subcontractor at 0%, 20% or 30%, with materials taken off, and see which CIS return it goes on. Free, no sign-up.",
};

export default function CisCalculatorPage() {
  return (
    <>
      <h1>Free CIS calculator</h1>
      <p>Work out how much tax to hold back from a subcontractor under the Construction Industry Scheme, what to pay them, and which monthly return it goes on. Nothing you type here is saved or sent anywhere.</p>
      <CisCalculator />

      <h2>How the CIS deduction is worked out</h2>
      <ul>
        <li>Start with the subcontractor&apos;s invoice <strong>without VAT</strong>. VAT is never part of the CIS deduction.</li>
        <li>Take off the cost of <strong>materials</strong> (and plant hire) they bought for the job. No tax is held back on that part.</li>
        <li>What&apos;s left is <strong>labour</strong>. Hold back 20% if they&apos;re registered for CIS, 30% if they aren&apos;t, or nothing if HMRC has given them gross payment status.</li>
        <li>Pay the subcontractor the rest, and pay the deduction to HMRC with your monthly CIS return.</li>
      </ul>

      <h2>CIS months and deadlines</h2>
      <p>A CIS tax month runs from the 6th of one month to the 5th of the next. The return for that month is due by the 19th, and payment by the 22nd if you pay electronically. You must also give each subcontractor a statement of what you deducted.</p>

      <h2>Check a subcontractor first</h2>
      <p>Before you pay someone new, verify them with HMRC to get the right rate. Until you do, the 30% rate may apply. This calculator doesn&apos;t replace that check or your accountant&apos;s advice.</p>

      <div className="mt-6 rounded-lg bg-mint p-5">
        <p className="font-semibold text-slate-900">Doing this every month for several subcontractors?</p>
        <p className="mt-1">Worksbridge works out every CIS deduction as you log payments, groups them into the right tax month and gives you a spreadsheet for the return.</p>
        <p className="mt-3 flex flex-wrap gap-3">
          <Link href="/signup" className="rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white no-underline hover:bg-brand-500">Start your free trial</Link>
          <Link href="/guides/cis" className="rounded-md border-2 border-slate-900 px-5 py-2 font-semibold text-slate-900 no-underline hover:bg-slate-100">How CIS works in Worksbridge</Link>
        </p>
      </div>
    </>
  );
}
