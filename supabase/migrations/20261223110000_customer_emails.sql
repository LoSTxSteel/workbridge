-- Emailing customers: invoices and credit notes, statements, and automatic overdue reminders.
-- Every email is logged. The server writes the log (with the service key), so it can't be faked from a browser.
create table public.document_emails (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  kind text not null check (kind in ('document', 'statement', 'reminder')),
  step smallint check (step between 1 and 4), -- which overdue reminder: 1, 7, 14 or 30 days late
  to_email text not null check (char_length(to_email) <= 254),
  sent_by uuid references auth.users(id) on delete set null,
  sent_at timestamptz not null default now(),
  check ((kind = 'reminder') = (step is not null))
);
create unique index document_emails_one_reminder_per_step on public.document_emails(document_id, step) where kind = 'reminder';
create index on public.document_emails(business_id, sent_at desc);
create index on public.document_emails(document_id);
alter table public.document_emails enable row level security;
create policy "admins read customer emails" on public.document_emails for select to authenticated using (private.is_admin(business_id));

-- Automatic reminders are off until the firm turns them on. Any invoice can be left out.
alter table public.businesses add column auto_reminders boolean not null default false;
grant update (auto_reminders) on public.businesses to authenticated;
alter table public.documents add column no_reminders boolean not null default false;
grant update (no_reminders) on public.documents to authenticated;
