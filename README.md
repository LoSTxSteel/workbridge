# Workbridge

**Everything your business needs. All in one place.**

A business management platform for construction, groundworks, civil engineering, landscaping and plant businesses.

## Progress tracker

| Phase | What | Status |
|---|---|---|
| 1 | Foundation: project, branding, navigation, dashboard with demo data | ✅ Built, waiting for the first Vercel deploy |
| 2 | Database (Supabase), sign-up, login, password reset, roles, data separation | ⏳ Next |
| 3 | Jobs, customers, employees, machinery, timesheets, finances | |
| 4 | Automatic reminders and notifications | |
| 5 | Quotes, invoices and PDFs | |
| 6 | Reports and analytics | |
| 7 | Launch preparation: security testing, backups, billing, privacy | |

## What's in Phase 1

- A dashboard with a financial overview (week, month, quarter, year or custom range), active jobs, machinery on hire, workforce today and a **Needs your attention** panel.
- A navigation sidebar on desktop and a slide-out menu on phones.
- Every section in the menu opens a "coming soon" page that says which phase builds it.
- **All figures are demonstration data** from `lib/demo-data.ts`. Nothing is saved yet.

## Where things live

| Path | What it is |
|---|---|
| `app/page.tsx` | The dashboard page |
| `app/layout.tsx` | The frame around every page (sidebar and top bar) |
| `app/[section]/page.tsx` | The "coming soon" page for sections that aren't built yet |
| `components/` | The building blocks of the dashboard (panels, cards, badges) |
| `lib/demo-data.ts` | The pretend business data |
| `lib/finance.ts` | The money calculations (cash flow and estimated profit are kept separate) |
| `lib/finance.check.ts` | A self-check for the money calculations |

## Running it on your own computer (optional)

You don't need to do this. Vercel builds the site for you. If you want to try it later:

1. Install Node.js (the "LTS" version) from https://nodejs.org
2. Open a terminal in this folder and run `npm install`, then `npm run dev`
3. Open http://localhost:3000
