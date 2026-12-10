-- Phase 5: quotes and invoices. Owners and admins only (financial information).
-- (Applied to the live database through Supabase; this file is the record of it.
--  The due_items view was also re-created here to add unpaid invoices — see the phase 4 file for the other parts.)

alter table public.businesses
  add column address text check (char_length(address) <= 500),
  add column phone text check (char_length(phone) <= 50),
  add column email text check (char_length(email) <= 200),
  add column vat_number text check (char_length(vat_number) <= 30),
  add column company_number text check (char_length(company_number) <= 30),
  add column bank_details text check (char_length(bank_details) <= 500),
  add column payment_terms_days int not null default 30 check (payment_terms_days between 0 and 365);
grant update (address, phone, email, vat_number, company_number, bank_details, payment_terms_days) on public.businesses to authenticated;

create type public.document_kind as enum ('quote', 'invoice');
create type public.document_status as enum ('draft', 'sent', 'accepted', 'declined', 'paid', 'void');

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind public.document_kind not null,
  number text not null,
  customer_id uuid not null,
  job_id uuid,
  from_quote_id uuid,
  issue_date date not null default current_date,
  due_date date,
  status public.document_status not null default 'draft',
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, kind, number),
  check (kind = 'invoice' or status in ('draft', 'sent', 'accepted', 'declined', 'void')),
  check (kind = 'quote' or status in ('draft', 'sent', 'paid', 'void')),
  foreign key (business_id, customer_id) references public.customers(business_id, id),
  foreign key (business_id, job_id) references public.jobs(business_id, id),
  foreign key (business_id, from_quote_id) references public.documents(business_id, id)
);

create table public.document_lines (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  document_id uuid not null,
  position int not null default 0,
  description text not null check (char_length(description) between 1 and 500),
  quantity numeric(12,2) not null check (quantity > 0 and quantity <= 1000000),
  unit_price numeric(12,2) not null check (unit_price >= 0 and unit_price <= 100000000),
  vat_rate numeric(5,2) not null default 20 check (vat_rate in (0, 5, 20)),
  foreign key (business_id, document_id) references public.documents(business_id, id) on delete cascade
);

create table public.document_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  document_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default current_date,
  method text check (char_length(method) <= 50),
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (business_id, document_id) references public.documents(business_id, id) on delete cascade
);

alter table public.transactions add column document_id uuid;
alter table public.transactions add foreign key (business_id, document_id) references public.documents(business_id, id) on delete set null;

create index on public.documents(business_id, kind, issue_date desc);
create index on public.documents(business_id, customer_id);
create index on public.documents(business_id, job_id);
create index on public.documents(business_id, from_quote_id);
create index on public.document_lines(business_id, document_id);
create index on public.document_payments(business_id, document_id);
create index on public.document_payments(transaction_id);
create index on public.transactions(business_id, document_id);

alter table public.documents enable row level security;
alter table public.document_lines enable row level security;
alter table public.document_payments enable row level security;
create policy "admins manage documents" on public.documents for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "admins manage document lines" on public.document_lines for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "admins manage document payments" on public.document_payments for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));

create table public.document_counters (
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind public.document_kind not null,
  last_number int not null default 0,
  primary key (business_id, kind)
);
alter table public.document_counters enable row level security;

create function public.number_document() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.document_counters (business_id, kind, last_number) values (new.business_id, new.kind, 1)
  on conflict (business_id, kind) do update set last_number = public.document_counters.last_number + 1
  returning last_number into n;
  new.number := case when new.kind = 'quote' then 'QUO-' else 'INV-' end || lpad(n::text, 4, '0');
  return new;
end $$;
create trigger number_document before insert on public.documents for each row execute function public.number_document();
revoke execute on function public.number_document() from public, anon, authenticated;
revoke update on public.documents from anon, authenticated;
grant update (customer_id, job_id, issue_date, due_date, status, notes) on public.documents to authenticated;

create view public.document_totals with (security_invoker = true) as
  select d.id, d.business_id, d.kind, d.number, d.status, d.customer_id, d.job_id, d.issue_date, d.due_date,
         coalesce(l.net, 0) as net, coalesce(l.vat, 0) as vat, coalesce(l.net, 0) + coalesce(l.vat, 0) as total,
         coalesce(p.paid, 0) as paid,
         case when d.kind = 'invoice' and d.status = 'sent' then greatest(coalesce(l.net, 0) + coalesce(l.vat, 0) - coalesce(p.paid, 0), 0) else 0 end as balance
  from public.documents d
  left join (select document_id, sum(round(quantity * unit_price, 2)) as net, sum(round(round(quantity * unit_price, 2) * vat_rate / 100, 2)) as vat
             from public.document_lines group by document_id) l on l.document_id = d.id
  left join (select document_id, sum(amount) as paid from public.document_payments group by document_id) p on p.document_id = d.id;
grant select on public.document_totals to authenticated;
revoke all on public.document_totals from anon;

create function public.settle_invoice() returns trigger
language plpgsql security definer set search_path = '' as $$
declare doc uuid := coalesce(new.document_id, old.document_id); t record;
begin
  select * into t from public.document_totals where id = doc;
  if t.kind = 'invoice' and t.status in ('sent', 'paid') then
    update public.documents set status = case when t.paid >= t.total and t.total > 0 then 'paid'::public.document_status else 'sent'::public.document_status end
    where id = doc and status is distinct from (case when t.paid >= t.total and t.total > 0 then 'paid'::public.document_status else 'sent'::public.document_status end);
  end if;
  return null;
end $$;
create trigger settle_invoice after insert or update or delete on public.document_payments for each row execute function public.settle_invoice();
revoke execute on function public.settle_invoice() from public, anon, authenticated;

create trigger audit_documents after insert or update or delete on public.documents for each row execute function public.audit_row();
create trigger audit_document_payments after insert or update or delete on public.document_payments for each row execute function public.audit_row();

-- Lines can only be changed while a quote or invoice is still a draft.
create function public.lock_sent_lines() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.documents where id = coalesce(new.document_id, old.document_id) and status <> 'draft') then
    raise exception 'This document has been sent, so its lines can''t be changed. Make a new one instead.' using errcode = '23514';
  end if;
  return coalesce(new, old);
end $$;
create trigger lock_sent_lines before insert or update or delete on public.document_lines for each row execute function public.lock_sent_lines();
revoke execute on function public.lock_sent_lines() from public, anon, authenticated;

-- due_items re-created with one extra branch for unpaid invoices:
--   select t.business_id, 'invoice:' || t.id || ':' || t.due_date, 'Customer invoice', t.number || ' payment due',
--          c.company_name || ' · £' || to_char(t.balance, 'FM999,999,990.00') || ' outstanding', '/invoices/' || t.id, t.due_date
--     from public.document_totals t join public.customers c on c.id = t.customer_id and c.business_id = t.business_id
--     where t.kind = 'invoice' and t.balance > 0 and t.due_date is not null;
