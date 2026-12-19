import { LEGAL, legalName } from "@/lib/legal";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Refund policy · Worksbridge" };

export default function RefundsPage() {
  const d = LEGAL.refundDays;
  return (
    <>
      <h1>Refund policy</h1>
      <p className="text-slate-500">Last updated {LEGAL.updated}</p>
      <p>We want you to be sure Worksbridge is right for your business. As well as the {TRIAL_DAYS}-day free trial, you get <strong>{d} days to change your mind</strong> after you pay.</p>

      <h2>Your {d}-day money-back guarantee</h2>
      <p>If you cancel within {d} days of your first payment for a plan, we&apos;ll refund that payment in full. No questions, no forms.</p>
      <p>The same applies to:</p>
      <ul>
        <li><strong>Yearly plans:</strong> the first payment, and each yearly renewal. Cancel within {d} days of the payment and you get it all back.</li>
        <li><strong>Upgrades:</strong> if you move to a higher plan and change your mind within {d} days, we&apos;ll refund the extra you paid for the upgrade and move you back.</li>
      </ul>

      <h2>After {d} days</h2>
      <ul>
        <li><strong>Monthly plans:</strong> you can cancel at any time. You keep access until the end of the month you&apos;ve paid for, and you won&apos;t be charged again. Monthly renewals after your first {d} days aren&apos;t refunded.</li>
        <li><strong>Yearly plans:</strong> you can cancel at any time and keep access until the end of the year you&apos;ve paid for. We don&apos;t refund part of a year after the {d}-day window.</li>
      </ul>

      <h2>How to ask for a refund</h2>
      <p>Email <strong>{LEGAL.email}</strong> from the email address on your Worksbridge account, and tell us your business name. That&apos;s all we need.</p>
      <p>We&apos;ll confirm within 2 working days. Refunds go back to the card or bank account you paid with, through our payment provider Stripe, and normally arrive within 5 to 10 working days depending on your bank.</p>

      <h2>What happens to your account</h2>
      <p>When we refund a payment, the plan it paid for ends straight away, <strong>whether monthly or yearly</strong>. You don&apos;t keep the rest of the month or year. Your account becomes read-only, and your data stays in it, so you can download it from the Account page, come back later, or delete it yourself.</p>

      <h2>When we can refuse</h2>
      <p>We may refuse a refund where an account has broken our <a href="/terms" className="text-brand-600 underline">terms of service</a>, for example through misuse or fraud, or where the same business has already had a refund.</p>

      <h2>Your legal rights</h2>
      <p>This policy is on top of your legal rights. If Worksbridge doesn&apos;t work as described, you may be entitled to more, whatever this policy says.</p>

      <h2>Questions</h2>
      <p>{legalName()}. Email {LEGAL.email}.</p>
    </>
  );
}
