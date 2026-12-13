-- Bills: invoices received from suppliers that the business has to pay. Owners and admins only (like Finances).
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  supplier text not null check (char_length(supplier) between 1 and 200),
  invoice_number text check (char_length(invoice_number) <= 200),
  invoice_date date not null default current_date,
  due_date date,
  amount numeric(12,2) not null check (amount > 0),
  vat numeric(12,2) check (vat >= 0 and vat <= amount),
  category text not null default 'Materials' check (category in ('Materials','Machinery hire','Fuel','Labour','Subcontractors','Vehicles','Insurance','Other costs')),
  job_id uuid,
  status text not null default 'unpaid' check (status in ('unpaid','paid')),
  paid_date date,
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete set null (job_id)
);
create index on public.bills(business_id, due_date);
create index on public.bills(business_id, job_id) where job_id is not null;
alter table public.bills enable row level security;
create policy "admins manage bills" on public.bills for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "billing active to add" on public.bills as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.bills as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.bills as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_bills after insert or update or delete on public.bills for each row execute function public.audit_row();

-- Kit: harnesses, lanyards, lifting gear, ladders... with inspection dates. Owners, admins and managers.
create table public.kit (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  kind text not null default 'Harness' check (kind in ('Harness','Lanyard','Fall arrest block','Lifting chains or slings','Lifting accessory','Ladder or steps','Scaffold tower','Other')),
  serial_number text check (char_length(serial_number) <= 200),
  employee_id uuid,
  last_inspected date,
  inspect_every_months smallint not null default 6 check (inspect_every_months in (1,3,6,12)),
  next_inspection date,
  inspected_by text check (char_length(inspected_by) <= 200),
  retire_by date,
  status text not null default 'in_use' check (status in ('in_use','quarantined','retired')),
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete set null (employee_id)
);
create index on public.kit(business_id, next_inspection);
alter table public.kit enable row level security;
create policy "staff manage kit" on public.kit for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "billing active to add" on public.kit as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.kit as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.kit as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_kit after insert or update or delete on public.kit for each row execute function public.audit_row();

-- Fill "next inspection" from "last inspected" + interval, unless the user typed their own date.
create function private.kit_next_inspection() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.last_inspected is not null and (
       new.next_inspection is null
       or (tg_op = 'UPDATE' and new.next_inspection is not distinct from old.next_inspection
           and (new.last_inspected is distinct from old.last_inspected or new.inspect_every_months <> old.inspect_every_months))) then
    new.next_inspection := (new.last_inspected + make_interval(months => new.inspect_every_months))::date;
  end if;
  return new;
end $$;
create trigger kit_next_inspection before insert or update on public.kit for each row execute function private.kit_next_inspection();

-- Add bills and kit to the reminders tracker (same columns, appended at the end).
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
  select business_id, 'bill:' || id || ':' || coalesce(due_date, invoice_date), 'Bill to pay',
         supplier || coalesce(' ' || invoice_number, '') || ' to pay', '£' || to_char(amount, 'FM999,999,990.00'), '/bills/' || id, coalesce(due_date, invoice_date)
    from public.bills where status = 'unpaid' and not archived
  union all
  select business_id, 'kit:' || id || ':' || next_inspection, 'Kit inspection', name || ' inspection due', kind || coalesce(' · ' || serial_number, ''), '/kit/' || id, next_inspection
    from public.kit where not archived and status <> 'retired' and next_inspection is not null
  union all
  select business_id, 'kitretire:' || id || ':' || retire_by, 'Kit inspection', name || ' end of life (replace)', kind || coalesce(' · ' || serial_number, ''), '/kit/' || id, retire_by
    from public.kit where not archived and status <> 'retired' and retire_by is not null;
