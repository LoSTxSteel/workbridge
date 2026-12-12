// DRAFT: a starting point only. Have it checked (e.g. by a solicitor or the ICO's guidance) and fill in the [brackets] before launch.
export const metadata = { title: "Privacy notice — Workbridge" };

export default function PrivacyPage() {
  return (
    <>
      <p className="rounded-lg bg-amber-50 p-3 font-medium text-amber-800">Draft — to be completed before launch.</p>
      <h1>Privacy notice</h1>
      <p>Workbridge is provided by [your company name], [registered address] (&ldquo;we&rdquo;). This notice explains what personal data Workbridge holds and how it is used.</p>
      <h2>Who is responsible</h2>
      <p>Each business that uses Workbridge controls the data it enters about its own customers and staff (it is the &ldquo;controller&rdquo;). We process that data on its behalf (we are the &ldquo;processor&rdquo;). For your own Workbridge login and billing details, we are the controller.</p>
      <h2>What we hold</h2>
      <ul>
        <li>Login details: name, email address and a securely scrambled (hashed) password.</li>
        <li>Business records entered by users: customers, jobs, employees, timesheets, qualifications, vehicles, finances, quotes and invoices.</li>
        <li>An audit log of changes, so businesses can see who changed what.</li>
      </ul>
      <h2>Where it is stored</h2>
      <p>Data is stored with Supabase in the European Union (Frankfurt) and the website is hosted by Netlify. Payments are handled by Stripe. If you use the support chat, your messages and, when you are logged in, your name, email and business name are shared with Crisp (Crisp IM SAS, France) so we can reply. [Add sub-processors and the safeguards that apply.]</p>
      <h2>How long we keep it</h2>
      <p>Until the business deletes it or closes its account. Owners can download all their data and permanently delete their business from the Account page at any time. [Add any backup retention period.]</p>
      <h2>Your rights</h2>
      <p>You can ask for a copy of your data, ask us to correct or delete it, or object to how it is used. Contact [email address]. You can also complain to the Information Commissioner&apos;s Office (ico.org.uk).</p>
    </>
  );
}
