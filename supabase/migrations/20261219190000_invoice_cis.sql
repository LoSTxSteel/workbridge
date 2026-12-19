-- CIS on invoices. A subcontractor's invoice to a CIS contractor shows the deduction the contractor will take:
-- 20% (registered), 30% (not registered) or 0% (gross payment status), on the LABOUR lines only, never materials or VAT.
-- The contractor pays the rest, so what's owed (balance) is the total less the deduction.

alter table public.document_lines add column is_labour boolean not null default false;
alter table public.documents add column cis_rate smallint check (cis_rate in (0, 20, 30)); -- null: no CIS on this invoice

create or replace view public.document_totals with (security_invoker = true) as
select d.id, d.business_id, d.kind, d.number, d.status, d.customer_id, d.job_id, d.issue_date, d.due_date,
  coalesce(l.net, 0) as net,
  coalesce(l.vat, 0) as vat,
  coalesce(l.net, 0) + case when d.reverse_charge then 0 else coalesce(l.vat, 0) end as total,
  coalesce(p.paid, 0) as paid,
  case when d.kind = 'invoice' and d.status = 'sent'
    then greatest(coalesce(l.net, 0) + case when d.reverse_charge then 0 else coalesce(l.vat, 0) end
      - floor(coalesce(l.labour, 0) * coalesce(d.cis_rate, 0)) / 100 - coalesce(p.paid, 0), 0)
    else 0 end as balance,
  coalesce(l.labour, 0) as labour,
  floor(coalesce(l.labour, 0) * coalesce(d.cis_rate, 0)) / 100 as cis_deduction, -- rounded down to the penny
  coalesce(l.net, 0) + case when d.reverse_charge then 0 else coalesce(l.vat, 0) end
    - floor(coalesce(l.labour, 0) * coalesce(d.cis_rate, 0)) / 100 as amount_due
from public.documents d
left join (
  select document_id,
    sum(round(quantity * unit_price, 2)) as net,
    sum(round(round(quantity * unit_price, 2) * vat_rate / 100, 2)) as vat,
    sum(case when is_labour then round(quantity * unit_price, 2) else 0 end) as labour
  from public.document_lines group by document_id
) l on l.document_id = d.id
left join (select document_id, sum(amount) as paid from public.document_payments group by document_id) p on p.document_id = d.id;
