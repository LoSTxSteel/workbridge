-- Short download links for emailing a certificate (worksbridge.co.uk/c/<token>), valid 7 days.
-- Only the server (service role) reads this table: the token itself is the permission, so nobody can list them.
create table public.certificate_links (
  token text primary key check (char_length(token) between 20 and 64),
  business_id uuid not null references public.businesses(id) on delete cascade,
  certificate_id uuid not null references public.plant_certificates(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on public.certificate_links(certificate_id);
create index on public.certificate_links(business_id);
create index on public.certificate_links(expires_at);
alter table public.certificate_links enable row level security;
revoke all on public.certificate_links from anon, authenticated;
-- purge_old_records also deletes expired links (see the live function).
