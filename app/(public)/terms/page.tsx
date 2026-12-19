import { LEGAL, legalName } from "@/lib/legal";
import { TRIAL_DAYS } from "@/lib/plans";

export const metadata = { title: "Terms of service · Worksbridge" };

const a = "text-brand-600 underline";

export default function TermsPage() {
  return (
    <>
      <h1>Terms of service</h1>
      <p className="text-slate-500">Last updated {LEGAL.updated}</p>
      <p>
        These terms are an agreement between {legalName()} (&ldquo;we&rdquo;, &ldquo;us&rdquo;)
        and the business that signs up for Worksbridge (&ldquo;you&rdquo;). By creating an account you accept these terms on behalf of your business.
        Please also read our <a href="/privacy" className={a}>privacy and cookies notice</a> and <a href="/refunds" className={a}>refund policy</a>.
      </p>

      <h2>1. Who Worksbridge is for</h2>
      <p>Worksbridge is software for businesses, mainly UK groundworks, construction and trade businesses. It is not for personal or household use, and by signing up you confirm you are using it for your business. You must be at least 18 and allowed to act for the business you sign up.</p>

      <h2>2. Your account</h2>
      <ul>
        <li>We check every new business account before it goes live. We can decline an account without giving a reason.</li>
        <li>The person who signs up is the account owner. The owner can give logins to staff and choose what each person can see.</li>
        <li>You&apos;re responsible for everything done under your business&apos;s logins, for keeping passwords private, and for removing access when someone leaves. We strongly recommend turning on two-step verification.</li>
        <li>Tell us straight away at {LEGAL.email} if you think someone has got into your account.</li>
      </ul>

      <h2>3. Free trials and free offers</h2>
      <ul>
        <li>New businesses get a {TRIAL_DAYS}-day free trial with every feature switched on. You don&apos;t need to give card details to start.</li>
        <li>We sometimes offer longer free periods, for example in return for feedback. The offer tells you how long it lasts. Nothing is charged unless you choose a plan.</li>
        <li>When a trial or free period ends, your account becomes read-only until you choose a plan. Nothing is deleted.</li>
      </ul>

      <h2>4. Plans, payment and VAT</h2>
      <ul>
        <li>Prices are shown on our <a href="/pricing" className={a}>prices page</a> and exclude VAT, which we add at the current rate.</li>
        <li>You pay in advance, monthly or yearly, by card, Apple Pay, Google Pay or Direct Debit. Payments are taken by our payment provider, Stripe. We never see or store your full card details.</li>
        <li>Your plan renews automatically at the end of each month or year until you cancel.</li>
        <li>Each plan has limits, for example the number of staff. If you go over a limit, you&apos;ll be asked to move to a higher plan.</li>
        <li>We may change our prices. We&apos;ll tell you by email at least 30 days before a change affects you, and it applies from your next renewal. You can cancel before then.</li>
        <li>If a payment fails, we&apos;ll try again and let you know. If it still can&apos;t be collected, your account may become read-only until it&apos;s paid.</li>
      </ul>

      <h2>5. Cancelling and refunds</h2>
      <ul>
        <li>You can cancel at any time from Plan &amp; billing. You keep access until the end of the month or year you&apos;ve paid for and won&apos;t be charged again.</li>
        <li>You have {LEGAL.refundDays} days after paying to change your mind and get your money back: see our <a href="/refunds" className={a}>refund policy</a>.</li>
        <li><strong>If a payment is refunded, the plan it paid for ends straight away</strong>, whether it was monthly or yearly. You don&apos;t keep the rest of the month or year. Your account becomes read-only and your data is kept, so you can download it or come back later.</li>
        <li>If you dispute a payment with your bank or card provider (a chargeback) instead of asking us for a refund, we may make the account read-only while it&apos;s looked into.</li>
      </ul>

      <h2>6. Your data</h2>
      <ul>
        <li>You own everything you put into Worksbridge: your customers, jobs, staff records, invoices and so on. You give us permission to store and process it only to run Worksbridge for you.</li>
        <li>You can download all your data at any time from the Account page, and the account owner can permanently delete the business and its data.</li>
        <li>You&apos;re responsible for having the right to put personal data about other people (such as your staff and customers) into Worksbridge, and for telling them how it&apos;s used where the law requires.</li>
        <li>For that personal data you are the controller and we are your processor, under UK data protection law (the UK GDPR and the Data Protection Act 2018). Section 14 sets out the terms we follow as your processor.</li>
        <li>We back up Worksbridge every week, but you should keep your own copies of anything important, for example by downloading your data regularly.</li>
      </ul>

      <h2>7. When our support team can see your account</h2>
      <ul>
        <li>Our support team can see your account details, such as who can log in and your plan, so they can help with logins and billing.</li>
        <li>They can only see or change your records (jobs, staff, money and so on), for example to import your spreadsheets, while you have switched on support access in Settings. It switches itself off after 7 days, and you can switch it off at any time.</li>
        <li>Everything support does is logged, and your owners and admins can see that log in Settings.</li>
        <li>We may also access an account without your permission where the law requires it, or to investigate a serious security problem or misuse.</li>
      </ul>

      <h2>8. Using Worksbridge properly</h2>
      <p>You must not:</p>
      <ul>
        <li>use Worksbridge for anything illegal, fraudulent or harmful, or to store content you have no right to store;</li>
        <li>try to get into another business&apos;s data, test or get around our security, or overload or disrupt the service;</li>
        <li>copy, resell or reverse-engineer Worksbridge, or use automated tools to scrape it;</li>
        <li>share logins between people. Each person should have their own.</li>
      </ul>

      <h2>9. Tax, CIS, VAT, pay and figures</h2>
      <ul>
        <li>Worksbridge helps you keep records and works out figures such as CIS deductions, reverse-charge VAT, job costs and estimated profit from what you enter. It isn&apos;t accounting, tax, employment or legal advice, and it doesn&apos;t submit anything to HMRC for you.</li>
        <li>You&apos;re responsible for checking figures, and for your returns, payroll and payments. Please check anything important with your accountant.</li>
        <li>Worksbridge stores your workers&apos; bank details so you can pay them, but we don&apos;t make payments. Before paying anyone, check the bank details are right. We aren&apos;t responsible for money paid to the wrong account.</li>
      </ul>

      <h2>10. New features still being tested</h2>
      <p>We may mark some features as new or still being worked on, such as receipt scanning. These are offered as they are and may get things wrong, so check what they produce before relying on it. We may change or remove them.</p>

      <h2>11. Who owns Worksbridge</h2>
      <ul>
        <li>We own Worksbridge, including its software, design and content. While your plan, trial or free period is active, you may use it for your business under these terms. That right ends when your account ends.</li>
        <li>If you send us ideas or feedback, we can use them to improve Worksbridge without paying you or naming you. We won&apos;t share your business&apos;s data in doing so.</li>
      </ul>

      <h2>12. Keeping Worksbridge running</h2>
      <p>We work hard to keep Worksbridge available and secure, but we can&apos;t promise it will always be available or free of faults. We may need to pause it briefly for maintenance and will try to do this out of working hours. We may improve or change features over time. If we remove something important you rely on, we&apos;ll give you reasonable notice.</p>

      <h2>13. Suspending or ending your account</h2>
      <ul>
        <li>We may suspend or close an account that breaks these terms, isn&apos;t paid, or puts other customers or the service at risk. Where it&apos;s reasonable, we&apos;ll warn you first and give you a chance to put things right.</li>
        <li>If your account is closed, you can still ask us for a copy of your data for 30 days afterwards.</li>
        <li>We may delete accounts that have been read-only and unused for over 12 months, after warning you by email at least 30 days before.</li>
      </ul>

      <h2>14. Processing personal data for you</h2>
      <p>When we process personal data on your behalf, we will:</p>
      <ul>
        <li>process it only on your documented instructions (these terms and your use of Worksbridge), unless the law requires otherwise;</li>
        <li>make sure anyone who can access it is bound by confidentiality;</li>
        <li>keep it secure, including separating each business&apos;s data, encrypting it in transit and requiring secure logins;</li>
        <li>use only the sub-processors listed in our <a href="/privacy" className={a}>privacy notice</a>, under written terms giving the same protection, and tell you before adding new ones so you can object;</li>
        <li>help you respond to people exercising their data rights, and with security, breach reporting and impact assessments where needed;</li>
        <li>tell you without undue delay if we become aware of a personal data breach affecting your data;</li>
        <li>delete or return your data when you close your account, unless the law requires us to keep it. Deleted data stays in our encrypted backups until they expire, within 90 days;</li>
        <li>give you the information you reasonably need to show we meet these obligations.</li>
      </ul>
      <p>For anything about personal data, email {LEGAL.dataEmail}.</p>

      <h2>15. Our responsibility to you</h2>
      <ul>
        <li>Nothing in these terms limits our liability for death or personal injury caused by our negligence, for fraud, or for anything else the law doesn&apos;t allow us to limit.</li>
        <li>We aren&apos;t responsible for loss of profit, revenue, business, goodwill or data, or for any indirect loss. If data is lost through our fault, we&apos;ll restore it from our latest backup.</li>
        <li>We aren&apos;t responsible for losses caused by wrong information you or your staff enter, by your tax, CIS or payroll decisions, by payments you make, or by events outside our reasonable control.</li>
        <li>Otherwise, our total liability to you in any 12 months is limited to the amount you paid us in those 12 months, or £100 if that&apos;s more.</li>
      </ul>

      <h2>16. Your responsibility to us</h2>
      <p>If someone makes a claim against us because of data you put into Worksbridge without the right to, or because you broke these terms, you&apos;ll cover our reasonable costs and losses from that claim. We&apos;ll tell you about the claim promptly and let you have a say in how it&apos;s handled.</p>

      <h2>17. Changes to these terms</h2>
      <p>We may update these terms. If a change matters, we&apos;ll email the account owner at least 30 days before it takes effect. If you don&apos;t agree, you can cancel before then and we&apos;ll refund any time you&apos;ve paid for after the change. Small changes, such as clearer wording or new contact details, take effect when we publish them.</p>

      <h2>18. Problems and complaints</h2>
      <p>If something goes wrong, please email {LEGAL.email} first. We&apos;ll reply within 5 working days and try to put it right. Both of us will try to settle any dispute by talking before going to court.</p>

      <h2>19. General</h2>
      <ul>
        <li>These terms, the privacy notice and the refund policy are the whole agreement between us.</li>
        <li>We send notices by email to the account owner&apos;s email address, and you can send them to {LEGAL.email}. Emails about your account, billing and security are part of the service and you can&apos;t opt out of them.</li>
        <li>If any part of these terms can&apos;t be enforced, the rest still applies.</li>
        <li>If we don&apos;t enforce a right straight away, we can still enforce it later.</li>
        <li>No one else has any right to enforce these terms (the Contracts (Rights of Third Parties) Act 1999 doesn&apos;t apply).</li>
        <li>You can&apos;t transfer this agreement without our agreement. We may transfer it to another business that takes over Worksbridge, and we&apos;ll tell you if we do.</li>
        <li>These terms are governed by the law of England and Wales, and the courts of England and Wales deal with any dispute.</li>
      </ul>

      <h2>20. Contact</h2>
      <p>{legalName()}. Support: {LEGAL.email}. Personal data: {LEGAL.dataEmail}.</p>
    </>
  );
}
