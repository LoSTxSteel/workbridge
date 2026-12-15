-- Pay records and bank details for each worker.
-- Who can see: the worker themselves, and the firm's owners, admins and managers. Nobody else.
-- Bank details: encrypted in the database (key in Supabase Vault), never readable from a table,
-- only through the functions below. Seeing them in full, or changing them, needs a fresh 6-digit 2FA code
-- (an aal2 session), and every look or change is logged where the worker can see it.
-- Lawful basis: paying staff (contract) and keeping pay records for HMRC (legal obligation).

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'bank_details_key', 'Encrypts workers'' bank details');

-- The worker themselves, or the firm's owners/admins/managers.
create function private.can_see_pay(bid uuid, emp uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.mfa_ok() and (private.is_staff(bid) or private.my_employee_id(bid) = emp)
$$;

-- This session passed a 2FA code (not just a remembered device), and hasn't been logged out.
create function private.code_checked() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    and exists (select 1 from auth.sessions s where s.id = ((select auth.jwt() ->> 'session_id'))::uuid)
$$;

create function private.bank_key() returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'bank_details_key'
$$;

create table public.employee_bank_details (
  employee_id uuid primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  account_name text not null check (char_length(account_name) between 1 and 70),
  sort_code bytea not null,       -- encrypted
  account_number bytea not null,  -- encrypted
  last4 text not null check (last4 ~ '^\d{4}$'),
  sort_last2 text not null check (sort_last2 ~ '^\d{2}$'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  delete_after timestamptz,       -- set when the worker leaves; cleared if they come back
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);
create index on public.employee_bank_details(business_id);
alter table public.employee_bank_details enable row level security; -- no policies: only the functions below reach it
revoke all on public.employee_bank_details from anon, authenticated;

-- Who looked at or changed a worker's bank details. The worker and the firm's owners/admins can read it.
create table public.bank_access_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  action text not null check (action in ('viewed', 'changed', 'removed')),
  by_user uuid references auth.users(id) on delete set null default auth.uid(),
  by_name text,
  created_at timestamptz not null default now(),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);
create index on public.bank_access_log(employee_id, created_at desc);
create index on public.bank_access_log(business_id);
alter table public.bank_access_log enable row level security;
create policy "worker and admins read the log" on public.bank_access_log for select to authenticated
  using (private.mfa_ok() and (private.is_admin(business_id) or private.my_employee_id(business_id) = employee_id));
revoke all on public.bank_access_log from anon, authenticated;
grant select on public.bank_access_log to authenticated; -- rows are only written by the functions below

create function private.log_bank(bid uuid, emp uuid, what text) returns void language sql security definer set search_path = '' as $$
  insert into public.bank_access_log (business_id, employee_id, action, by_name)
  values (bid, emp, what, (select coalesce(nullif(m.full_name, ''), u.email) from public.members m join auth.users u on u.id = m.user_id
                           where m.user_id = (select auth.uid()) and m.business_id = bid limit 1))
$$;

-- Masked summary (name, last 4 digits) for anyone allowed to see pay. No code needed for this.
create function public.bank_details_summary(emp uuid)
returns table (account_name text, sort_last2 text, last4 text, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or not private.can_see_pay(bid, emp) then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select b.account_name, b.sort_last2, b.last4, b.updated_at from public.employee_bank_details b where b.employee_id = emp;
end $$;

-- Full details: needs a fresh 2FA code, and is logged.
create function public.reveal_bank_details(emp uuid)
returns table (account_name text, sort_code text, account_number text)
language plpgsql volatile security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or not private.can_see_pay(bid, emp) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not private.code_checked() then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  if not exists (select 1 from public.employee_bank_details b where b.employee_id = emp) then return; end if;
  perform private.log_bank(bid, emp, 'viewed');
  return query select b.account_name,
    extensions.pgp_sym_decrypt(b.sort_code, private.bank_key()),
    extensions.pgp_sym_decrypt(b.account_number, private.bank_key())
  from public.employee_bank_details b where b.employee_id = emp;
end $$;

-- Add or change: needs a fresh 2FA code, an active (non-demo) firm, UK sort code and account number. Logged.
create function public.set_bank_details(emp uuid, p_name text, p_sort text, p_number text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or not private.can_see_pay(bid, emp) or not private.can_change(bid) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not private.code_checked() then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  if p_sort !~ '^\d{6}$' then raise exception 'A sort code is 6 digits' using errcode = '22023'; end if;
  if p_number !~ '^\d{8}$' then raise exception 'An account number is 8 digits' using errcode = '22023'; end if;
  if char_length(trim(p_name)) not between 1 and 70 then raise exception 'Enter the name on the account' using errcode = '22023'; end if;
  insert into public.employee_bank_details (employee_id, business_id, account_name, sort_code, account_number, last4, sort_last2, updated_at, updated_by)
  values (emp, bid, trim(p_name), extensions.pgp_sym_encrypt(p_sort, private.bank_key()), extensions.pgp_sym_encrypt(p_number, private.bank_key()),
          right(p_number, 4), right(p_sort, 2), now(), (select auth.uid()))
  on conflict (employee_id) do update set account_name = excluded.account_name, sort_code = excluded.sort_code, account_number = excluded.account_number,
    last4 = excluded.last4, sort_last2 = excluded.sort_last2, updated_at = now(), updated_by = excluded.updated_by, delete_after = null;
  perform private.log_bank(bid, emp, 'changed');
end $$;

create function public.remove_bank_details(emp uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or not private.can_see_pay(bid, emp) or not private.can_change(bid) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if not private.code_checked() then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  delete from public.employee_bank_details where employee_id = emp;
  perform private.log_bank(bid, emp, 'removed');
end $$;

revoke all on function public.bank_details_summary(uuid), public.reveal_bank_details(uuid), public.set_bank_details(uuid, text, text, text), public.remove_bank_details(uuid) from public, anon;
grant execute on function public.bank_details_summary(uuid), public.reveal_bank_details(uuid), public.set_bank_details(uuid, text, text, text), public.remove_bank_details(uuid) to authenticated;
-- The key and the log writer are only for the functions above (can_see_pay stays callable: the pay_records policy uses it).
revoke all on function private.bank_key(), private.log_bank(uuid, uuid, text) from public, anon, authenticated;

-- When a worker leaves, their bank details are deleted 90 days later (time for final pay). Coming back cancels it.
create function private.bank_on_leave() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.employee_bank_details set delete_after = case when new.employment_status = 'left' then now() + interval '90 days' else null end
  where employee_id = new.id;
  return new;
end $$;
create trigger bank_on_leave after update of employment_status on public.employees for each row
  when (old.employment_status is distinct from new.employment_status) execute function private.bank_on_leave();

-- Pay records: what each worker was paid. Staff (owners, admins, managers) record them; workers see their own.
create table public.pay_records (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  paid_on date not null,
  period text check (char_length(period) <= 50),
  gross numeric(12,2) not null check (gross >= 0),
  tax numeric(12,2) not null default 0 check (tax >= 0),
  ni numeric(12,2) not null default 0 check (ni >= 0),
  pension numeric(12,2) not null default 0 check (pension >= 0),
  other_deductions numeric(12,2) not null default 0 check (other_deductions >= 0),
  net numeric(12,2) generated always as (gross - tax - ni - pension - other_deductions) stored,
  method text not null default 'Bank transfer' check (method in ('Bank transfer', 'Cash', 'Cheque', 'Other')),
  notes text check (char_length(notes) <= 500),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (gross >= tax + ni + pension + other_deductions),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);
create index on public.pay_records(employee_id, paid_on desc);
create index on public.pay_records(business_id, paid_on);
alter table public.pay_records enable row level security;
create policy "worker and staff read pay" on public.pay_records for select to authenticated using (private.can_see_pay(business_id, employee_id));
create policy "staff record pay" on public.pay_records for insert to authenticated with check (private.mfa_ok() and private.is_staff(business_id));
create policy "staff change pay" on public.pay_records for update to authenticated using (private.mfa_ok() and private.is_staff(business_id)) with check (private.mfa_ok() and private.is_staff(business_id));
create policy "staff remove pay" on public.pay_records for delete to authenticated using (private.mfa_ok() and private.is_staff(business_id));
create policy "billing active to add" on public.pay_records as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.pay_records as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.pay_records as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_pay_records after insert or update or delete on public.pay_records for each row execute function public.audit_row();
revoke all on public.pay_records from anon;
grant select, insert, update, delete on public.pay_records to authenticated;

-- Retention: pay records 6 years after the tax year ends (minimum wage rule); bank details 90 days after leaving;
-- the access log 2 years.
create or replace function private.purge_old_records() returns void language sql security definer set search_path = '' as $$
  delete from public.audit_log where created_at < now() - interval '2 years';
  delete from public.webhook_log where received_at < now() - interval '90 days';
  delete from public.trusted_devices where expires_at < now();
  delete from public.invite_sends where sent_at < now() - interval '30 days';
  delete from public.notifications where coalesce(completed_at, dismissed_at) < now() - interval '1 year';
  delete from public.pay_records where paid_on < now() - interval '7 years';
  delete from public.employee_bank_details where delete_after < now();
  delete from public.bank_access_log where created_at < now() - interval '2 years';
$$;
