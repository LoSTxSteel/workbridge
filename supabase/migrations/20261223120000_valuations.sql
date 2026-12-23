-- Valuations (applications for payment) and variations, for jobs paid in stages against a contract sum.
-- A valuation records the value of work done to date; the draft invoice it makes is for the increase since the last one.
create table public.job_variations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  ref text not null check (char_length(ref) between 1 and 20),
  description text not null check (char_length(description) between 1 and 1000),
  amount numeric(12, 2) not null check (amount between -10000000 and 10000000), -- negative for an omission
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade
);
create index on public.job_variations(job_id);
alter table public.job_variations enable row level security;

create table public.job_valuations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  number int not null check (number > 0),
  valued_on date not null default current_date,
  contract_done numeric(12, 2) not null check (contract_done >= 0),   -- value of the original contract work done to date
  variations_done numeric(12, 2) not null default 0,                 -- value of approved variations done to date
  previous numeric(12, 2) not null check (previous >= 0),            -- gross to date at the last valuation
  notes text not null default '' check (char_length(notes) <= 2000),
  invoice_id uuid references public.documents(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (job_id, number),
  check (contract_done + variations_done >= previous),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade
);
alter table public.job_valuations enable row level security;

-- Money: owners and admins only, like invoices. A lapsed account is read-only.
do $$ declare t text; begin
  foreach t in array array['job_variations', 'job_valuations'] loop
    execute format('create policy "admins manage" on public.%I for all to authenticated using (private.is_admin(business_id)) with check (private.is_admin(business_id))', t);
    execute format('create policy "billing active to add" on public.%I as restrictive for insert to authenticated with check (private.can_change(business_id))', t);
    execute format('create policy "billing active to change" on public.%I as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id))', t);
    execute format('create policy "billing active to delete" on public.%I as restrictive for delete to authenticated using (private.can_change(business_id))', t);
    execute format('create trigger audit_%s after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;
