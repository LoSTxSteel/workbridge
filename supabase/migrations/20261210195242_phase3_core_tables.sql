-- Phase 3: customers, jobs, employees, machinery hire, finances, timesheets.
-- Every row belongs to one business. Composite foreign keys (business_id, id) stop a record
-- in one business ever pointing at a record in another business.

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  company_name text not null check (char_length(company_name) between 1 and 200),
  contact_name text check (char_length(contact_name) <= 200),
  phone text check (char_length(phone) <= 50),
  email text check (char_length(email) <= 200),
  address text check (char_length(address) <= 500),
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);

create type public.job_status as enum ('planned', 'in_progress', 'on_hold', 'completed', 'cancelled');
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  customer_id uuid,
  site_address text check (char_length(site_address) <= 500),
  description text check (char_length(description) <= 5000),
  start_date date,
  due_date date,
  completed_date date,
  status public.job_status not null default 'planned',
  value numeric(12,2) check (value >= 0),
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, customer_id) references public.customers(business_id, id)
);

create type public.employment_status as enum ('employed', 'subcontractor', 'agency', 'left');
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 200),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 50),
  job_title text check (char_length(job_title) <= 200),
  employment_status public.employment_status not null default 'employed',
  pay_type text not null default 'hourly' check (pay_type in ('hourly', 'daily')),
  pay_rate numeric(10,2) check (pay_rate >= 0),
  start_date date,
  login_role public.member_role check (login_role is distinct from 'owner'), -- null = no login
  user_id uuid references auth.users(id) on delete set null,                  -- filled when their login is linked
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);

create table public.employee_certificates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  kind text not null default 'qualification' check (kind in ('qualification', 'training')),
  expires_on date,
  created_at timestamptz not null default now(),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);

create table public.job_assignments (
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  employee_id uuid not null,
  primary key (job_id, employee_id),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade,
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);

create table public.hires (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  machine text not null check (char_length(machine) between 1 and 200),
  machine_type text check (char_length(machine_type) <= 100),
  supplier text check (char_length(supplier) <= 200),
  reference text check (char_length(reference) <= 100),
  job_id uuid,
  start_date date not null,
  expected_return date,
  actual_return date,
  rate numeric(10,2) check (rate >= 0),
  rate_period text not null default 'day' check (rate_period in ('day', 'week')),
  notes text check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  check (expected_return is null or expected_return >= start_date),
  check (actual_return is null or actual_return >= start_date),
  foreign key (business_id, job_id) references public.jobs(business_id, id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  amount numeric(12,2) not null check (amount > 0),
  date date not null default current_date,
  category text not null check (char_length(category) between 1 and 100),
  description text check (char_length(description) <= 500),
  job_id uuid,
  customer_id uuid,
  supplier text check (char_length(supplier) <= 200),
  status text not null default 'paid' check (status in ('paid', 'unpaid')),
  due_date date,
  reference text check (char_length(reference) <= 100),
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id),
  foreign key (business_id, customer_id) references public.customers(business_id, id)
);

create type public.timesheet_status as enum ('open', 'submitted', 'approved', 'rejected');
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  job_id uuid,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  break_minutes int not null default 0 check (break_minutes between 0 and 600),
  status public.timesheet_status not null default 'open',
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  check (clock_out is null or clock_out > clock_in),
  check ((status = 'open') = (clock_out is null)),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade,
  foreign key (business_id, job_id) references public.jobs(business_id, id)
);
-- Only one active clock-in per employee.
create unique index time_entries_one_open on public.time_entries(employee_id) where clock_out is null;

create index on public.customers(business_id);
create index on public.jobs(business_id, status);
create index on public.employees(business_id);
create index on public.employee_certificates(business_id, expires_on);
create index on public.hires(business_id, expected_return);
create index on public.transactions(business_id, date);
create index on public.time_entries(business_id, clock_in);

-- ---------- Permission helpers ----------
create function private.is_staff(bid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role(bid) in ('owner', 'admin', 'manager'), false) $$;
create function private.is_admin(bid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role(bid) in ('owner', 'admin'), false) $$;
-- The employee record that belongs to the logged-in user (active businesses only).
create function private.my_employee_id(bid uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select e.id from public.employees e where e.business_id = bid and e.user_id = (select auth.uid())
    and private.my_role(bid) is not null limit 1 $$;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

alter table public.customers enable row level security;
alter table public.jobs enable row level security;
alter table public.employees enable row level security;
alter table public.employee_certificates enable row level security;
alter table public.job_assignments enable row level security;
alter table public.hires enable row level security;
alter table public.transactions enable row level security;
alter table public.time_entries enable row level security;

-- Customers & machinery hire: owners, admins and managers.
create policy "staff manage customers" on public.customers for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "staff manage hires" on public.hires for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));

-- Jobs: staff manage; employees can read the jobs they are assigned to.
create policy "staff manage jobs" on public.jobs for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "employees read assigned jobs" on public.jobs for select to authenticated
  using (exists (select 1 from public.job_assignments a where a.job_id = id and a.employee_id = private.my_employee_id(business_id)));
create policy "staff manage assignments" on public.job_assignments for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "employees read own assignments" on public.job_assignments for select to authenticated
  using (employee_id = private.my_employee_id(business_id));

-- Employees: owners/admins manage; managers read; everyone reads their own record.
create policy "admins manage employees" on public.employees for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "managers read employees" on public.employees for select to authenticated
  using (private.is_staff(business_id));
create policy "employees read themselves" on public.employees for select to authenticated
  using (user_id = (select auth.uid()) and private.my_role(business_id) is not null);
create policy "admins manage certificates" on public.employee_certificates for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "staff read certificates" on public.employee_certificates for select to authenticated
  using (private.is_staff(business_id) or employee_id = private.my_employee_id(business_id));

-- Finances: owners and admins only.
create policy "admins manage transactions" on public.transactions for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));

-- Timesheets: staff manage all; employees read/create/edit their own unapproved entries.
create policy "staff manage time entries" on public.time_entries for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "employees read own time" on public.time_entries for select to authenticated
  using (employee_id = private.my_employee_id(business_id));
create policy "employees add own time" on public.time_entries for insert to authenticated
  with check (employee_id = private.my_employee_id(business_id) and status in ('open', 'submitted'));
create policy "employees edit own unapproved time" on public.time_entries for update to authenticated
  using (employee_id = private.my_employee_id(business_id) and status in ('open', 'submitted', 'rejected'))
  with check (employee_id = private.my_employee_id(business_id) and status in ('open', 'submitted'));

-- (Superseded in the next migration: column-level revoke has no effect while the table grant exists.)
revoke update (user_id) on public.employees from authenticated;

-- Audit every change.
create trigger audit_customers after insert or update or delete on public.customers for each row execute function public.audit_row();
create trigger audit_jobs after insert or update or delete on public.jobs for each row execute function public.audit_row();
create trigger audit_employees after insert or update or delete on public.employees for each row execute function public.audit_row();
create trigger audit_certificates after insert or update or delete on public.employee_certificates for each row execute function public.audit_row();
create trigger audit_hires after insert or update or delete on public.hires for each row execute function public.audit_row();
create trigger audit_transactions after insert or update or delete on public.transactions for each row execute function public.audit_row();
create trigger audit_time_entries after insert or update or delete on public.time_entries for each row execute function public.audit_row();
