# Worksbridge

**Everything your business needs. All in one place.**

A business management platform for construction, groundworks, civil engineering, landscaping and plant businesses.

## Progress tracker

| Phase | What | Status |
|---|---|---|
| 1 | Foundation: project, branding, navigation, dashboard with demo data | ✅ Done — live on Netlify |
| 2 | Database (Supabase), sign-up, login, password reset, roles, approval, data separation | ✅ Done — security test passing, sign-up and approval tested live |
| 3 | Jobs, customers, employees (incl. staff logins), machinery, timesheets, finances | ✅ Built — permission tests passing; dashboard uses real data |
| 4 | Automatic reminders and notifications | ✅ Built — runs every morning at 06:05; reminder tests passing |
| 5 | Quotes, invoices and PDFs | ✅ Built — totals, payments and permissions tested |
| 6 | Reports and analytics | ✅ Built — report figures and CSV safety tested |
| 7 | Launch preparation: security testing, backups, billing, privacy | 🔨 Partly done — see launch checklist below |

## What's in Phase 1

- A dashboard with a financial overview (week, month, quarter, year or custom range), active jobs, machinery on hire, workforce today and a **Needs your attention** panel.
- A navigation sidebar on desktop and a slide-out menu on phones.
- Every section in the menu opens a "coming soon" page that says which phase builds it.
- **All figures are demonstration data** from `lib/demo-data.ts`. Nothing is saved yet.

## Hosting

- **Website:** Netlify, at https://workbridge-4vv0.netlify.app (visitor protection is on while testing; switch it off before launch).
- **Database and logins:** Supabase project `xwotbwafpitxaftqhfzx` (EU, Frankfurt).

## Phase 2: accounts and security

- **Sign up** (`/signup`) creates a business and makes you its **owner**. New businesses start as **pending** and can't use Worksbridge until approved.
- **Approvals** (`/admin`): Worksbridge staff approve, reject or suspend business accounts. Only people in the `platform_admins` table can open it. The database locks every pending, rejected or suspended business out of its data.
- **Log in, log out, forgot password and reset password** all work through Supabase Auth.
- **Roles:** owner, admin, manager, employee. Only owners and admins can change the business or the team.
- **Data separation** is enforced inside the database (Row Level Security), not just by hiding buttons.
- **Audit log:** changes to the business and the team are recorded automatically.
- **Security test:** `supabase/tests/business_isolation_test.sql` tries to read and change another business's data as different users. It must end with `ALL SECURITY CHECKS PASSED`.
- **Database changes** are kept in `supabase/migrations/`.

## Phase 3: running the business

- **Customers, jobs, employees, machinery hire and finances**: add, edit, search, archive and delete.
- **Job pages** show the team, the machinery on the job, and the job's finances: labour (from timesheets), hire costs, other costs and estimated profit.
- **Staff logins**: give an employee a login type and an email, and they sign up at `/join`. They're linked automatically once their email is confirmed. Remove the login type to remove their access.
- **Timesheets**: clock in and out, breaks, submit for approval. Managers approve, reject or correct times (kept in the audit log), and can add entries for staff without a login. Only one clock-in can be open at a time.
- **Who sees what**: owners and admins see everything. Managers run jobs, customers, machinery and timesheets but don't see finances. Employees only see their timesheets and their assigned jobs, never job values.
- **Dark mode** is the default; the moon/sun button switches it.
- **Tests**: `supabase/tests/phase3_permissions_test.sql`, plus `lib/*.check.ts` for money, costs and form checks.

## Phase 4: reminders

- **Vehicles** (MOT, insurance, road tax, service) and **Renewals** (business insurance, equipment inspections, licences, contracts) have their own sections.
- Everything with a date (hire returns, job deadlines, unpaid invoices, supplier payments, qualifications, training, vehicles, renewals) is collected in one database view, `due_items`.
- **Every morning at 06:05** a scheduled job in the database creates reminders at 30, 14, 7, 3 and 1 days before, on the day, and once overdue. These intervals can be changed on the Reminders page. Each reminder is only created once.
- **Bell** in the top bar shows unread reminders. The **Reminders page** lets you mark read, complete (stop reminding) or dismiss.
- Only approved businesses get reminders; employees don't see business reminders.

## Phase 5: quotes and invoices

- **Quotes and invoices** with line items, quantities, prices and UK VAT (20%, 5%, 0%). Totals are worked out to the penny in the database (`document_totals`) and match the website exactly.
- Numbers are given automatically: QUO-0001, INV-0001 (separately for each business).
- **Drafts** can be edited; once **sent**, a document is locked. Sent documents can be voided but not edited.
- Quotes can become a **job** (value = total before VAT) or a draft **invoice** with the same lines.
- **Payments** reduce the balance; a fully paid invoice is marked paid automatically. Each payment also appears in Finances as money in.
- Unpaid invoices appear in reminders on their due date. **Download PDF** produces a real A4 PDF with your business details from **Settings**.
- Owners and admins only.

## Phase 6: reports

- **Reports** (owners and admins): money received and spent, net cash flow, a month-by-month chart, spending by category, **profit by job** (labour, hire and other costs against value, invoiced and received) and **labour by employee**, for this month, quarter, year or any dates.
- **CSV downloads** of transactions, profit by job and labour. Cells that start with `=`, `+`, `-` or `@` are made safe so spreadsheets can't run them as formulas.

## Moving in and construction tax

- **Import data** (menu → Import data): customers, employees, jobs, vehicles, machinery, renewals and finances from a CSV file or cells pasted from Excel/Google Sheets. Downloadable templates, automatic column matching (incl. Sage/Xero/QuickBooks names), UK dates, a preview before anything is saved, plain-English problems per row, and re-running the same file skips rows already added. Logins are never imported.
- **CIS** (menu → CIS, owners/admins): set each subcontractor's CIS status and UTR on their employee page; record payments and Worksbridge works out the deduction (labour only, rounded down to the penny), what to pay them, and the monthly CIS300 figures (6th–5th months, due on the 19th), with a CSV for your accountant. Submitting to HMRC is still done on HMRC's website.
- **VAT reverse charge**: tick it on a quote or invoice; VAT is shown but not added to the total, and the PDF carries HMRC's wording.

## Phase 7: launch preparation

Done:
- Friendly error, “not found” and loading screens.
- Browser security headers (no embedding in other sites, no content sniffing, strict referrer, no camera/microphone/location access).
- **Account page** (click your name in the sidebar): change password; owners and admins can **download all data** (JSON); owners can **permanently delete the business** after typing its name (tested: removes everything, touches nothing else).
- Draft **Privacy** and **Terms** pages at `/privacy` and `/terms`. These need completing with legal advice.

### Launch checklist (needs you)

- [x] Netlify: switch off visitor password protection so customers can reach the site.
- [ ] Netlify (paid plans) or a custom domain via Cloudflare: point your domain at the site, then update the Supabase Site URL and redirect URLs.
- [ ] Supabase: connect a proper email service (e.g. Resend) so sign-up and reset emails aren't limited to a few per hour, and brand the email templates.
- [ ] Supabase: switch on leaked-password protection (Authentication settings).
- [ ] Supabase Pro (about $25/month) for daily backups before real customers rely on it.
- [ ] Approve the database change that stops sent invoices being deleted (prepared, waiting for your OK).
- [ ] Complete the privacy notice and terms; register with the ICO if required.
- [ ] Stripe: see **Subscriptions** below.
- [ ] Netlify Pro (about $19/month) and ask Netlify to move functions to **Frankfurt** (next to the database). This is the biggest speed improvement left.

## Subscriptions

| Plan | Monthly | Yearly | Staff | Includes |
|---|---|---|---|---|
| Starter | £29 | £290 | 5 | Jobs, customers, timesheets, machinery, vehicles, finances, reminders |
| Professional | £59 | £590 | 20 | + quotes, invoices, reports, CSV exports |
| Business | £99 | £990 | Unlimited | + priority support |

- **14-day free trial**, starting when Worksbridge approves the business. Prices exclude VAT; yearly = 2 months free.
- Enforced in the database: when a trial ends or a subscription is cancelled, the business's data is locked (owners can still reach **Plan & billing**); Starter can't create quotes/invoices and is limited to 5 staff, Professional to 20. A failed payment gets a grace period while Stripe retries.
- Worksbridge admins can give a business **free access** from `/admin` (your own business has it).
- Payments go through **Stripe Checkout** (card, Apple Pay, Google Pay, and UK Direct Debit once enabled). Customers manage or cancel in Stripe's billing portal. Stripe tells Worksbridge about changes through `/api/stripe/webhook`, and every message is signature-checked.

**To switch on payments** (in Stripe, then Netlify → Site configuration → Environment variables):
1. Create the 3 products with a monthly and a yearly GBP price each (6 prices).
2. Add: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_STARTER_MONTH`, `STRIPE_PRICE_STARTER_YEAR`, `STRIPE_PRICE_PROFESSIONAL_MONTH`, `STRIPE_PRICE_PROFESSIONAL_YEAR`, `STRIPE_PRICE_BUSINESS_MONTH`, `STRIPE_PRICE_BUSINESS_YEAR`.
3. Add a webhook endpoint `https://<your site>/api/stripe/webhook` for `checkout.session.completed` and `customer.subscription.*` events, and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
4. Add `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Settings → API keys, the *secret* key). This must only ever go in Netlify's environment variables.
5. Optional: `STRIPE_VAT_RATE_ID` (a 20% UK VAT rate) once VAT-registered; `STRIPE_BACS=1` once Stripe has approved Direct Debit; turn on Apple Pay / Google Pay and the customer portal in Stripe settings.

## Where things live

| Path | What it is |
|---|---|
| `app/(app)/` | Pages for logged-in members: the dashboard and "coming soon" sections |
| `app/(app)/layout.tsx` | Checks you're logged in, then draws the sidebar and top bar |
| `app/(auth)/` | Log in, sign up, forgot password and reset password pages |
| `app/auth/actions.ts` | What happens when those forms are submitted (with input checks) |
| `app/auth/confirm/route.ts` | Where links in emails land |
| `lib/supabase/` | The connection to the database |
| `proxy.ts` | Keeps people logged in by renewing their session |
| `app/admin/` | Worksbridge staff page for approving business accounts |
| `supabase/` | Database changes and the security test |
| `components/` | The building blocks of the dashboard (panels, cards, badges) |
| `lib/demo-data.ts` | The pretend business data |
| `lib/finance.ts` | The money calculations (cash flow and estimated profit are kept separate) |
| `lib/finance.check.ts` | A self-check for the money calculations |

## Running it on your own computer (optional)

You don't need to do this. Netlify builds the site automatically every time the code on GitHub changes. If you want to try it later:

1. Install Node.js (the "LTS" version) from https://nodejs.org
2. Open a terminal in this folder and run `npm install`, then `npm run dev`
3. Open http://localhost:3000
