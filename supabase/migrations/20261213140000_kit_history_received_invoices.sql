-- Kit inspection history. Each inspection is kept; the kit item's last/next dates and status follow the newest one.
alter table public.kit add constraint kit_business_id_id_key unique (business_id, id);
create table public.kit_inspections (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kit_id uuid not null,
  inspected_on date not null check (inspected_on <= current_date + 1),
  inspected_by text check (char_length(inspected_by) <= 200),
  result text not null default 'pass' check (result in ('pass','fail')),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (business_id, kit_id) references public.kit(business_id, id) on delete cascade
);
create index on public.kit_inspections(kit_id, inspected_on desc);
alter table public.kit_inspections enable row level security;
create policy "staff manage kit inspections" on public.kit_inspections for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "billing active to add" on public.kit_inspections as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.kit_inspections as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.kit_inspections as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_kit_inspections after insert or update or delete on public.kit_inspections for each row execute function public.audit_row();

-- Keep existing "last inspected" dates as the first history entry.
insert into public.kit_inspections (business_id, kit_id, inspected_on, inspected_by)
  select business_id, id, last_inspected, inspected_by from public.kit where last_inspected is not null;

create function private.kit_follow_history() returns trigger language plpgsql set search_path = '' as $$
declare kid uuid := coalesce(new.kit_id, old.kit_id); latest record;
begin
  select inspected_on, inspected_by, result into latest from public.kit_inspections
    where kit_id = kid order by inspected_on desc, created_at desc limit 1;
  update public.kit k set
    last_inspected = latest.inspected_on,
    inspected_by = latest.inspected_by,
    next_inspection = case when latest.inspected_on is null then k.next_inspection
                           else (latest.inspected_on + make_interval(months => k.inspect_every_months))::date end,
    status = case when k.status = 'retired' then k.status
                  when latest.result = 'fail' then 'quarantined'
                  when latest.result = 'pass' then 'in_use' else k.status end
  where k.id = kid;
  return null;
end $$;
create trigger kit_follow_history after insert or update or delete on public.kit_inspections for each row execute function private.kit_follow_history();

-- "Bills to pay" is now "Received invoices" (same table, new page address and wording).
create or replace function private.bill_to_finances() returns trigger language plpgsql set search_path = '' as $$
declare tid uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.transactions where id = old.transaction_id;
    return old;
  end if;
  if new.status = 'paid' then
    new.paid_date := coalesce(new.paid_date, current_date);
    if new.transaction_id is null then
      insert into public.transactions (business_id, date, direction, amount, category, description, status, job_id, supplier, reference)
      values (new.business_id, new.paid_date, 'out', new.amount, new.category, 'Invoice from ' || new.supplier, 'paid', new.job_id, new.supplier, left(new.invoice_number, 100))
      returning id into tid;
      new.transaction_id := tid;
    else
      update public.transactions set date = new.paid_date, amount = new.amount, category = new.category, job_id = new.job_id,
        supplier = new.supplier, reference = left(new.invoice_number, 100)
      where id = new.transaction_id;
    end if;
  elsif new.transaction_id is not null then
    delete from public.transactions where id = new.transaction_id;
    new.transaction_id := null;
  end if;
  return new;
end $$;

create or replace view public.due_items with (security_invoker = true) as
  select business_id, 'hire:' || id || ':' || expected_return as source_key, 'Machinery hire' as category,
         machine || ' due back' as title, coalesce(supplier, '') as detail, '/machinery/' || id as href, expected_return as due_date
    from public.hires where actual_return is null and expected_return is not null
  union all
  select business_id, 'job:' || id || ':' || due_date, 'Job deadline', name || ' deadline', coalesce(site_address, ''), '/jobs/' || id, due_date
    from public.jobs where not archived and status in ('planned', 'in_progress', 'on_hold') and due_date is not null
  union all
  select business_id, 'tx:' || id || ':' || coalesce(due_date, date),
         case when direction = 'in' then 'Customer invoice' else 'Supplier payment' end,
         case when direction = 'in' then 'Customer payment due' else 'Supplier payment due' end,
         coalesce(description, category) || ' · £' || to_char(amount, 'FM999,999,990.00'), '/finances/' || id, coalesce(due_date, date)
    from public.transactions where status = 'unpaid'
  union all
  select c.business_id, 'cert:' || c.id || ':' || c.expires_on, case when c.kind = 'training' then 'Training' else 'Qualification' end,
         c.name || ' expires', e.full_name, '/employees/' || e.id, c.expires_on
    from public.employee_certificates c join public.employees e on e.id = c.employee_id and e.business_id = c.business_id
    where c.expires_on is not null and not e.archived and e.employment_status <> 'left'
  union all
  select business_id, 'mot:' || id || ':' || mot_due, 'Vehicle MOT', registration || ' MOT due', coalesce(make_model, ''), '/vehicles/' || id, mot_due
    from public.vehicles where not archived and mot_due is not null
  union all
  select business_id, 'insurance:' || id || ':' || insurance_due, 'Vehicle insurance', registration || ' insurance renewal', coalesce(make_model, ''), '/vehicles/' || id, insurance_due
    from public.vehicles where not archived and insurance_due is not null
  union all
  select business_id, 'tax:' || id || ':' || tax_due, 'Road tax', registration || ' road tax due', coalesce(make_model, ''), '/vehicles/' || id, tax_due
    from public.vehicles where not archived and tax_due is not null
  union all
  select business_id, 'service:' || id || ':' || service_due, 'Vehicle service', registration || ' service due', coalesce(make_model, ''), '/vehicles/' || id, service_due
    from public.vehicles where not archived and service_due is not null
  union all
  select business_id, 'renewal:' || id || ':' || due_date, category, name, coalesce(provider, ''), '/renewals/' || id, due_date
    from public.renewals where not archived
  union all
  select t.business_id, 'invoice:' || t.id || ':' || t.due_date, 'Customer invoice', t.number || ' payment due',
         c.company_name || ' · £' || to_char(t.balance, 'FM999,999,990.00') || ' outstanding', '/invoices/' || t.id, t.due_date
    from public.document_totals t join public.customers c on c.id = t.customer_id and c.business_id = t.business_id
    where t.kind = 'invoice' and t.balance > 0 and t.due_date is not null
  union all
  select business_id, 'bill:' || id || ':' || coalesce(due_date, invoice_date), 'Received invoice',
         'Pay ' || supplier || coalesce(' ' || invoice_number, ''), '£' || to_char(amount, 'FM999,999,990.00'), '/received-invoices/' || id, coalesce(due_date, invoice_date)
    from public.bills where status = 'unpaid' and not archived
  union all
  select business_id, 'kit:' || id || ':' || next_inspection, 'Kit inspection', name || ' inspection due', kind || coalesce(' · ' || serial_number, ''), '/kit/' || id, next_inspection
    from public.kit where not archived and status <> 'retired' and next_inspection is not null
  union all
  select business_id, 'kitretire:' || id || ':' || retire_by, 'Kit inspection', name || ' end of life (replace)', kind || coalesce(' · ' || serial_number, ''), '/kit/' || id, retire_by
    from public.kit where not archived and status <> 'retired' and retire_by is not null;

update public.notifications set href = replace(href, '/bills/', '/received-invoices/'), category = 'Received invoice' where href like '/bills/%';
