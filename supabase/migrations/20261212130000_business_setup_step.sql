-- When the owner finished the first-login setup (contact details, company and VAT numbers).
alter table public.businesses add column setup_completed_at timestamptz;
grant update (setup_completed_at) on public.businesses to authenticated;
