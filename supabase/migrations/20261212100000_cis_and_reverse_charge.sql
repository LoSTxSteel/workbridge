-- CIS (Construction Industry Scheme) deductions for subcontractors, and the VAT domestic reverse charge on invoices.

-- Subcontractor CIS status, as HMRC tells you when you verify them: gross (0%), registered (20%), unregistered (30%).
alter table public.employees
  add column cis_status text check (cis_status in ('gross', 'registered', 'unregistered')),
  add column utr text check (utr ~ '^[0-9]{10}$');
grant update (cis_status, utr) on public.employees to authenticated;

-- A subcontractor payment is a normal "money out" transaction (amount = their invoice excluding VAT, the full cost),
-- plus which subcontractor it was for, the materials part (no deduction on materials) and the tax held back for HMRC.
alter table public.transactions
  add column employee_id uuid,
  add column cis_materials numeric(12,2) check (cis_materials >= 0),
  add column cis_deduction numeric(12,2) check (cis_deduction >= 0),
  add constraint transactions_employee_fk foreign key (business_id, employee_id)
    references public.employees(business_id, id) on delete set null (employee_id),
  add constraint transactions_cis_parts check (
    (cis_deduction is null and cis_materials is null)
    or (employee_id is not null and direction = 'out' and cis_materials is not null and cis_deduction is not null
        and cis_materials <= amount and cis_deduction <= amount - cis_materials)
  );
create index on public.transactions(business_id, employee_id) where employee_id is not null;

-- Reverse charge: the customer accounts for the VAT to HMRC, so it's shown on the invoice but not added to the total.
alter table public.documents add column reverse_charge boolean not null default false;
grant update (reverse_charge) on public.documents to authenticated;

create or replace view public.document_totals with (security_invoker = true) as
select d.id, d.business_id, d.kind, d.number, d.status, d.customer_id, d.job_id, d.issue_date, d.due_date,
  coalesce(l.net, 0) as net,
  coalesce(l.vat, 0) as vat,
  coalesce(l.net, 0) + case when d.reverse_charge then 0 else coalesce(l.vat, 0) end as total,
  coalesce(p.paid, 0) as paid,
  case when d.kind = 'invoice' and d.status = 'sent'
    then greatest(coalesce(l.net, 0) + case when d.reverse_charge then 0 else coalesce(l.vat, 0) end - coalesce(p.paid, 0), 0)
    else 0 end as balance
from public.documents d
left join (
  select document_id, sum(round(quantity * unit_price, 2)) as net,
         sum(round(round(quantity * unit_price, 2) * vat_rate / 100, 2)) as vat
  from public.document_lines group by document_id
) l on l.document_id = d.id
left join (select document_id, sum(amount) as paid from public.document_payments group by document_id) p on p.document_id = d.id;
