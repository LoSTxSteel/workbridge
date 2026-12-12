-- Expenses: money spent on the job or for the business (fuel, materials, tools...), with who spent it and whether it's approved.
-- Owners, admins and managers can add, see and change them; employees can't see them.
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  date date not null default current_date,
  description text not null check (char_length(description) between 1 and 200),
  category text not null check (category in ('Fuel','Materials','Tools','Small plant','PPE and workwear','Travel and parking','Food and subsistence','Vehicle repairs','Office and phone','Other')),
  amount numeric(12,2) not null check (amount > 0),
  vat numeric(12,2) check (vat >= 0 and vat <= amount),
  supplier text check (char_length(supplier) <= 200),
  job_id uuid,
  employee_id uuid,
  paid_with text not null default 'company' check (paid_with in ('company','own','cash')),
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','paid_back')),
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  -- links stay inside the same business
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete set null (job_id),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete set null (employee_id)
);
create index on public.expenses(business_id, date);
create index on public.expenses(business_id, job_id) where job_id is not null;
create index on public.expenses(business_id, employee_id) where employee_id is not null;

alter table public.expenses enable row level security;
create policy "staff manage expenses" on public.expenses for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "billing active to add" on public.expenses as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.expenses as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.expenses as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_expenses after insert or update or delete on public.expenses for each row execute function public.audit_row();
