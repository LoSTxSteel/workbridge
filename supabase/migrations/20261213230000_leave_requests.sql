-- Leave: employees ask, owners/admins/managers approve or decline. Approved leave shows on the Calendar.
create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  start_date date not null,
  end_date date not null,
  kind text not null default 'holiday' check (kind in ('holiday', 'sick', 'unpaid', 'other')),
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 366),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);
create index on public.leave_requests(business_id, start_date);
create index on public.leave_requests(employee_id);
alter table public.leave_requests enable row level security;

create policy "staff manage leave" on public.leave_requests for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
-- Employees: see and ask for their own leave only, always as "pending"; can cancel it while it's pending.
create policy "employees see own leave" on public.leave_requests for select to authenticated
  using (employee_id = private.my_employee_id(business_id));
create policy "employees ask for leave" on public.leave_requests for insert to authenticated
  with check (employee_id = private.my_employee_id(business_id) and status = 'pending' and decided_by is null and decided_at is null);
create policy "employees cancel pending leave" on public.leave_requests for delete to authenticated
  using (employee_id = private.my_employee_id(business_id) and status = 'pending');
create policy "billing active to add" on public.leave_requests as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.leave_requests as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.leave_requests as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_leave_requests after insert or update or delete on public.leave_requests for each row execute function public.audit_row();

-- Record who decided and when (can't be faked from the browser).
create function private.leave_decided() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    new.decided_by := null; new.decided_at := null;
  elsif new.status <> 'pending' and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    new.decided_by := (select auth.uid()); new.decided_at := now();
  elsif tg_op = 'UPDATE' then
    new.decided_by := old.decided_by; new.decided_at := old.decided_at;
  end if;
  return new;
end $$;
create trigger leave_decided before insert or update on public.leave_requests for each row execute function private.leave_decided();
