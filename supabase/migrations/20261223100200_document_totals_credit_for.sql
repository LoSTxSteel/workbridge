-- Show which invoice a credit note is for, so credits can be listed and added up by invoice.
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
  coalesce(c.credited, 0) as credited,
  d.credit_for
from due d left join credits c on c.credit_for = d.id;
