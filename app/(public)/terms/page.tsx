import { LEGAL } from "@/lib/legal";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Terms of service · Workbridge" };

const a = "text-brand-600 underline";

export default function TermsPage() {
  return (
    <>
      <h1>Terms of service</h1>
      <p className="text-slate-500">Last updated {LEGAL.updated}</p>
      <p>
        These terms are an agreement between {LEGAL.company} (company number {LEGAL.number}, registered office {LEGAL.address}) (&ldquo;we&rdquo;, &ldquo;us&rdquo;)
        and the business that signs up for Workbridge (&ldquo;you&rdquo;). By creating an account you accept these terms on behalf of your business.
        Please also read our <a href="/privacy" className={a}>privacy and cookies notice</a> and <a href="/refunds" className={a}>refund policy</a>.
      </p>

      <h2>1. Who Workbridge is for</h2>
      <p>Workbridge is software for businesses, mainly UK groundworks, construction and trade businesses. It is not for personal or household use. You must be at least 18 and allowed to act for the business you sign up.</p>

      <h2>2. Your account</h2>
      <ul>
        <li>We check every new business account before it goes live. We can decline an account without giving a reason.</li>
        <li>The person who signs up is the account owner. The owner can give logins to staff and choose what each person can see.</li>
        <li>You&apos;re responsible for everything done under your business&apos;s logins, for keeping passwords private, and for removing access when someone leaves. We strongly recommend turning on two-step verification.</li>
        <li>Tell us straight away at {LEGAL.email} if you think someone has got into your account.</li>
      </ul>

      <h2>3. Free trial</h2>
      <p>New businesses get a {TRIAL_DAYS}-day free trial with every feature switched on. You don&apos;t need to give card details to start. When the trial ends, your account is paused until you choose a plan. Nothing is deleted.</p>

      <h2>4. Plans, payment and VAT</h2>
      <ul>
        <li>Prices are shown on our <a href="/pricing" className={a}>prices page</a> and exclude VAT, which we add at the current rate.</li>
        <li>You pay in advance, monthly or yearly, by card, Apple Pay, Google Pay or Direct Debit. Payments are taken by our payment provider, Stripe. We never see or store your full card details.</li>
        <li>Your plan renews automatically at the end of each month or year until you cancel.</li>
        <li>Each plan has limits, for example the number of staff. If you go over a limit, you&apos;ll be asked to move to a higher plan.</li>
        <li>We may change our prices. We&apos;ll tell you by email at least 30 days before a change affects you, and it applies from your next renewal. You can cancel before then.</li>
        <li>If a payment fails, we&apos;ll try again and let you know. If it still can&apos;t be collected, your account may be paused until it&apos;s paid.</li>
      </ul>

      <h2>5. Cancelling and refunds</h2>
      <p>
        You can cancel at any time from Plan &amp; billing. You keep access until the end of the period you&apos;ve paid for and won&apos;t be charged again.
        You have {LEGAL.refundDays} days after paying to change your mind and get your money back: see our <a href="/refunds" className={a}>refund policy</a>.
      </p>

      <h2>6. Your data</h2>
      <ul>
        <li>You own everything you put into Workbridge: your customers, jobs, staff records, invoices and so on. You give us permission to store and process it only to run Workbridge for you.</li>
        <li>You can download all your data at any time from the Account page, and the account owner can permanently delete the business and its data.</li>
        <li>You&apos;re responsible for having the right to put personal data about other people (such as your staff and customers) into Workbridge, and for telling them how it&apos;s used where the law requires.</li>
        <li>For that personal data you are the controller and we are your processor. Section 12 sets out the terms we follow as your processor.</li>
      </ul>

      <h2>7. Using Workbridge properly</h2>
      <p>You must not:</p>
      <ul>
        <li>use Workbridge for anything illegal, fraudulent or harmful, or to store content you have no right to store;</li>
        <li>try to get into another business&apos;s data, test or get around our security, or overload or disrupt the service;</li>
        <li>copy, resell or reverse-engineer Workbridge, or use automated tools to scrape it;</li>
        <li>share logins between people. Each person should have their own.</li>
      </ul>

      <h2>8. Tax, CIS, VAT and figures</h2>
      <p>
        Workbridge helps you keep records and works out figures such as CIS deductions, reverse-charge VAT, job costs and estimated profit from what you enter.
        It isn&apos;t accounting, tax or legal advice, and it doesn&apos;t submit anything to HMRC for you. You&apos;re responsible for checking figures and for your returns and payments.
        Please check anything important with your accountant.
      </p>

      <h2>9. Keeping Workbridge running</h2>
      <p>We work hard to keep Workbridge available and secure, but we can&apos;t promise it will always be available or free of faults. We may need to pause it briefly for maintenance and will try to do this out of working hours. We may improve or change features over time. If we remove something important you rely on, we&apos;ll give you reasonable notice.</p>

      <h2>10. Suspending or ending your account</h2>
      <ul>
        <li>We may suspend or close an account that breaks these terms, isn&apos;t paid, or puts other customers or the service at risk. Where it&apos;s reasonable, we&apos;ll warn you first and give you a chance to put things right.</li>
        <li>If your account is closed, you can still ask us for a copy of your data for 30 days afterwards.</li>
        <li>We may delete accounts that have been paused and unused for over 12 months, after warning you by email at least 30 days before.</li>
      </ul>

      <h2>11. Our responsibility to you</h2>
      <ul>
        <li>Nothing in these terms limits our liability for death or personal injury caused by our negligence, for fraud, or for anything else the law doesn&apos;t allow us to limit.</li>
        <li>We aren&apos;t responsible for loss of profit, revenue, business or goodwill, or for any indirect loss.</li>
        <li>We aren&apos;t responsible for losses caused by wrong information you or your staff enter, by your tax or CIS returns, or by events outside our reasonable control.</li>
        <li>Otherwise, our total liability to you in any 12 months is limited to the amount you paid us in those 12 months.</li>
      </ul>

      <h2>12. Processing personal data for you</h2>
      <p>When we process personal data on your behalf, we will:</p>
      <ul>
        <li>process it only on your documented instructions (these terms and your use of Workbridge), unless the law requires otherwise;</li>
        <li>make sure our staff who can access it are bound by confidentiality;</li>
        <li>keep it secure, including separating each business&apos;s data, encrypting it in transit and requiring secure logins;</li>
        <li>use only the sub-processors listed in our <a href="/privacy" className={a}>privacy notice</a>, under written terms giving the same protection, and tell you before adding new ones so you can object;</li>
        <li>help you respond to people exercising their data rights, and with security, breach reporting and impact assessments where needed;</li>
        <li>tell you without undue delay if we become aware of a personal data breach affecting your data;</li>
        <li>delete or return your data when you close your account, unless the law requires us to keep it;</li>
        <li>give you the information you reasonably need to show we meet these obligations.</li>
      </ul>

      <h2>13. Changes to these terms</h2>
      <p>We may update these terms. If a change matters, we&apos;ll email the account owner at least 30 days before it takes effect. If you don&apos;t agree, you can cancel before then.</p>

      <h2>14. General</h2>
      <ul>
        <li>These terms, the privacy notice and the refund policy are the whole agreement between us.</li>
        <li>If any part of these terms can&apos;t be enforced, the rest still applies.</li>
        <li>You can&apos;t transfer this agreement without our agreement. We may transfer it to another business that takes over Workbridge, and we&apos;ll tell you if we do.</li>
        <li>These terms are governed by the law of England and Wales, and the courts of England and Wales deal with any dispute.</li>
      </ul>

      <h2>15. Contact</h2>
      <p>{LEGAL.company}, {LEGAL.address}. Email {LEGAL.email}.</p>
    </>
  );
}
