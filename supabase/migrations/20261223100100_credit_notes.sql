-- Credit notes: always for one sent invoice, they reduce what the customer owes on it.
alter table public.documents add column credit_for uuid references public.documents(id) on delete restrict;
alter table public.documents add constraint credit_note_has_invoice check ((kind = 'credit_note') = (credit_for is not null));
create index on public.documents(credit_for) where credit_for is not null;

-- Numbering: CN-0001 and so on, a separate run from invoices.
create or replace function public.number_document() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.document_counters (business_id, kind, last_number) values (new.business_id, new.kind, 1)
  on conflict (business_id, kind) do update set last_number = public.document_counters.last_number + 1
  returning last_number into n;
  new.number := case new.kind when 'quote' then 'QUO-' when 'credit_note' then 'CN-' else 'INV-' end || lpad(n::text, 4, '0');
  return new;
end $$;

-- Totals: same sums as before, plus "credited" (issued credit notes). An invoice's balance now takes credits off.
create or replace view public.document_totals with (security_invoker = true) as
with base as (
  select d.id, d.business_id, d.kind, d.number, d.status, d.customer_id, d.job_id, d.issue_date, d.due_date, d.reverse_charge, d.credit_for,
    coalesce(l.net, 0) as net, coalesce(l.vat, 0) as vat,
    coalesce(l.net, 0) + case when d.reverse_charge then 0 else coalesce(l.vat, 0) end as total,
    coalesce(p.paid, 0) as paid, coalesce(l.labour, 0) as labour,
    floor(coalesce(l.labour, 0) * coalesce(d.cis_rate::int, 0)) / 100 as cis_deduction,
    floor(coalesce(l.net, 0) * coalesce(d.retention_rate, 0)) / 100 as retention
  from public.documents d
  left join (select document_id, sum(round(quantity * unit_price, 2)) as net,
      sum(round(round(quantity * unit_price, 2) * vat_rate / 100, 2)) as vat,
      sum(case when is_labour then round(quantity * unit_price, 2) else 0 end) as labour
    from public.document_lines group by document_id) l on l.document_id = d.id
  left join (select document_id, sum(amount) as paid from public.document_payments group by document_id) p on p.document_id = d.id
), due as (
  select b.*, b.total - b.cis_deduction - b.retention as amount_due from base b
), credits as (
  select credit_for, sum(amount_due) as credited from due where kind = 'credit_note' and status = 'sent' group by credit_for
)
select d.id, d.business_id, d.kind, d.number, d.status, d.customer_id, d.job_id, d.issue_date, d.due_date, d.net, d.vat, d.total, d.paid,
  case when d.kind = 'invoice' and d.status = 'sent' then greatest(d.amount_due - d.paid - coalesce(c.credited, 0), 0) else 0 end as balance,
  d.labour, d.cis_deduction, d.amount_due, d.retention,
  coalesce(c.credited, 0) as credited
from due d left join credits c on c.credit_for = d.id;

-- Paid when payments plus credits cover the amount due (after CIS and retention), not the full total.
-- Before this, an invoice with CIS or retention could never show as paid.
create or replace function public.settle_document(doc uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t record; want public.document_status;
begin
  select * into t from public.document_totals where id = doc;
  if t.kind = 'invoice' and t.status in ('sent', 'paid') then
    want := case when t.amount_due > 0 and t.paid + t.credited >= t.amount_due then 'paid' else 'sent' end;
    update public.documents set status = want where id = doc and status is distinct from want;
  end if;
end $$;
revoke all on function public.settle_document(uuid) from public, anon, authenticated;

create or replace function public.settle_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.settle_document(coalesce(new.document_id, old.document_id));
  return null;
end $$;

-- A credit note must be for a sent invoice of the same business, and the credits can't add up to more than the invoice.
create or replace function private.check_credit_note() returns trigger language plpgsql security definer set search_path = '' as $$
declare inv record; others numeric; mine numeric;
begin
  if new.kind <> 'credit_note' then return new; end if;
  select id, business_id, kind, status, amount_due into inv from public.document_totals where id = new.credit_for;
  if inv.id is null or inv.business_id <> new.business_id or inv.kind <> 'invoice' or inv.status not in ('sent', 'paid') then
    raise exception 'A credit note must be for a sent invoice.' using errcode = 'P0001';
  end if;
  if new.status = 'sent' and (tg_op = 'INSERT' or old.status <> 'sent') then
    select coalesce(sum(amount_due), 0) into others from public.document_totals where credit_for = new.credit_for and kind = 'credit_note' and status = 'sent' and id <> new.id;
    select amount_due into mine from public.document_totals where id = new.id;
    if coalesce(mine, 0) <= 0 then raise exception 'Add at least one line before issuing the credit note.' using errcode = 'P0001'; end if;
    if others + mine > inv.amount_due + 0.005 then
      raise exception 'This would credit more than the invoice was for. Credits so far: £%, invoice: £%.', others, inv.amount_due using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger check_credit_note before insert or update on public.documents for each row execute function private.check_credit_note();

-- Issuing or voiding a credit note re-settles its invoice.
create or replace function private.settle_credited_invoice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'credit_note' and new.status is distinct from old.status then perform public.settle_document(new.credit_for); end if;
  return null;
end $$;
create trigger settle_credited_invoice after update of status on public.documents for each row execute function private.settle_credited_invoice();
