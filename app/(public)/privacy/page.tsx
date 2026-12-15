import { LEGAL, legalName } from "@/lib/legal";

export const metadata = { title: "Privacy and cookies · Worksbridge" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy and cookies</h1>
      <p className="text-slate-500">Last updated {LEGAL.updated}</p>
      <p>
        This notice explains what personal data Worksbridge holds, why, who we share it with and your rights. It is provided by {legalName()}{LEGAL.ico ? `, registered with the Information Commissioner\u2019s Office under number ${LEGAL.ico}` : ""}.
        Contact us about privacy at {LEGAL.email}.
      </p>

      <h2>Who is responsible for your data</h2>
      <ul>
        <li><strong>Your Worksbridge account and billing:</strong> for the details of the people who sign up and log in, and for billing, we are the controller.</li>
        <li><strong>Records a business keeps in Worksbridge:</strong> for the customers, staff and other people a business records in Worksbridge, that business is the controller and we are its processor. If you&apos;re a customer or employee of a business that uses Worksbridge, please contact that business first about your data.</li>
        <li><strong>Visitors to this website:</strong> for the limited data we collect when you browse or use the chat, we are the controller.</li>
      </ul>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> name, email address, business name and contact details, and your password, which we store only in scrambled (hashed) form. If you turn on two-step verification, the secret for your authenticator app.</li>
        <li><strong>Business records:</strong> whatever a business chooses to enter, such as customers, jobs, staff details (including qualifications, pay rates, a record of what each worker was paid, their bank details and, for subcontractors, a tax reference), vehicles, plant hire, finances, quotes and invoices.</li>
        <li><strong>A record of changes:</strong> who changed what and when, to keep accounts secure and settle mistakes.</li>
        <li><strong>Billing:</strong> your plan, payment status and invoices. Card and bank details are handled by Stripe. We never see your full card number.</li>
        <li><strong>Support messages:</strong> anything you send us through the chat or by email.</li>
        <li><strong>Technical data:</strong> IP address, browser and device type, and logs of requests, which our hosting providers collect to keep the service running and secure.</li>
      </ul>

      <h2>Why we use it, and our lawful basis</h2>
      <ul>
        <li><strong>To provide Worksbridge and your account</strong> (contract): logging you in, storing your records, sending invites and password resets, reminders.</li>
        <li><strong>To take payments and keep tax records</strong> (contract and legal obligation).</li>
        <li><strong>To keep Worksbridge secure</strong>, prevent fraud and check new business accounts (legitimate interests).</li>
        <li><strong>To answer support requests</strong> and tell you about important changes to the service or these policies (legitimate interests).</li>
        <li><strong>To send news and offers</strong>, only if you ticked the box to agree when you signed up (consent). You can withdraw at any time by emailing us or using the unsubscribe link.</li>
        <li>We don&apos;t sell personal data, use it for advertising, or use it to train AI models.</li>
      </ul>

      <h2>Who we share it with</h2>
      <p>We use these trusted providers (sub-processors) to run Worksbridge. Each is bound by a contract to protect the data and use it only to provide its service to us.</p>
      <ul>
        <li><strong>Supabase</strong>: database and logins. Data is stored in the European Union (Frankfurt, Germany).</li>
        <li><strong>Netlify</strong>: website hosting. Pages may be processed on servers in the United States and elsewhere.</li>
        <li><strong>Stripe</strong>: payments and billing.</li>
        <li><strong>Crisp</strong> (Crisp IM SAS, France): the support chat. If you&apos;re logged in when you chat, your name, email and business name are shared so we know who we&apos;re talking to.</li>
        <li><strong>Resend</strong>: sends our emails, such as invites, password resets and messages from support. Emails pass through servers in the United States.</li>
        <li><strong>GitHub</strong>: stores our weekly backups. Each backup is encrypted before it leaves our database, and GitHub can&apos;t read it.</li>
      </ul>
      <p>We may also share data where the law requires it, or with professional advisers under a duty of confidentiality.</p>

      <h2>Data sent outside the UK</h2>
      <p>Some providers process data outside the UK. Where they do, we make sure the transfer is protected, for example because the country has a UK adequacy decision (such as EU countries) or by using the UK International Data Transfer Addendum to the EU standard contractual clauses.</p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Business records: for as long as the business keeps its account, until it deletes them, or until the business account is closed and deleted.</li>
        <li>If a subscription ends, the account is paused and the data kept so the business can come back or download it. We may delete accounts paused and unused for over 12 months, after 30 days&apos; warning by email.</li>
        <li>Billing records: 6 years, as required for UK tax.</li>
        <li>Workers&apos; pay records: deleted automatically 7 years after the payment (UK payroll and minimum wage records must be kept for up to 6 years after the tax year).</li>
        <li>Workers&apos; bank details: deleted automatically 90 days after the worker is marked as left (time for a final payment), or straight away if removed.</li>
        <li>The log of who viewed or changed bank details: 2 years.</li>
        <li>Support chats: up to 2 years after the conversation, unless we need them longer for a dispute.</li>
        <li>The record of changes: 2 years, then deleted automatically.</li>
        <li>Backups: each weekly backup is kept for 90 days. Data you delete stays in older backups until they expire, then it&apos;s gone.</li>
        <li>&ldquo;Remember this device&rdquo;: 14 days, or until you log out of all devices.</li>
      </ul>

      <h2>How we protect it</h2>
      <p>Each business&apos;s data is kept separate, and every request is checked against who you are and what your role allows. Connections are encrypted, passwords are hashed, two-step verification is available on every account, and changes are logged.</p>
      <p>Workers&apos; bank details get extra protection. They&apos;re encrypted in the database, and only the worker and their employer&apos;s owners, admins and managers can see them. Even then, they show masked (last 4 digits) until someone enters a fresh two-step verification code. Every time they&apos;re shown in full or changed, it&apos;s logged where the worker can see it, and the worker is emailed whenever they change.</p>

      <h2>Your rights</h2>
      <p>You have the right to:</p>
      <ul>
        <li>get a copy of your personal data;</li>
        <li>have it corrected if it&apos;s wrong, or deleted;</li>
        <li>restrict or object to how we use it;</li>
        <li>take your data elsewhere. Account owners can download everything from the Account page.</li>
      </ul>
      <p>
        To use these rights, email {LEGAL.email}. We&apos;ll reply within one month. If you&apos;re unhappy with how we&apos;ve handled your data, you can complain to the
        Information Commissioner&apos;s Office at ico.org.uk or on 0303 123 1113, but please contact us first so we can try to put it right.
      </p>

      <h2>Cookies</h2>
      <p>Cookies are small files a website stores in your browser. We keep them to a minimum.</p>
      <ul>
        <li><strong>Login cookies</strong> (strictly necessary): keep you logged in securely. Worksbridge can&apos;t work without them.</li>
        <li><strong>Theme cookie</strong> (strictly necessary): remembers if you chose dark or light mode.</li>
        <li><strong>Remember this device cookies</strong> (strictly necessary): only set if you tick &ldquo;Remember this device&rdquo; at the two-step code. They let this device skip the code for 14 days.</li>
        <li><strong>Trial reminder cookie</strong> (strictly necessary): remembers that you closed the &ldquo;choose a plan&rdquo; reminder, for 20 hours.</li>
        <li><strong>Support chat cookies</strong> (Crisp): only set if you click Help to open the chat. They remember your conversation between pages and visits.</li>
        <li><strong>Payment cookies</strong> (Stripe): set on Stripe&apos;s own payment pages to process payments and prevent fraud.</li>
      </ul>
      <p>We don&apos;t use advertising or tracking cookies. You can delete or block cookies in your browser settings, but you&apos;ll need login cookies to use Worksbridge.</p>

      <h2>Children</h2>
      <p>Worksbridge is for businesses and isn&apos;t meant for anyone under 18.</p>

      <h2>Changes</h2>
      <p>We&apos;ll update this notice when how we use data changes, and change the date at the top. If a change matters, we&apos;ll tell account owners by email.</p>
    </>
  );
}
