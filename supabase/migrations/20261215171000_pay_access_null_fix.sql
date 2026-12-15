-- Security fix: can_see_pay returned NULL (not false) for a worker who isn't linked to that record or an outsider,
-- and "if not NULL" in plpgsql doesn't raise, so the bank functions let them through. Always true or false now.
create or replace function private.can_see_pay(bid uuid, emp uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.mfa_ok() and (private.is_staff(bid) or coalesce(private.my_employee_id(bid) = emp, false)), false)
$$;

-- Belt and braces: the bank functions refuse unless the checks are definitely true.
create or replace function public.bank_details_summary(emp uuid)
returns table (account_name text, sort_last2 text, last4 text, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or private.can_see_pay(bid, emp) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  return query select b.account_name, b.sort_last2, b.last4, b.updated_at from public.employee_bank_details b where b.employee_id = emp;
end $$;

create or replace function public.reveal_bank_details(emp uuid)
returns table (account_name text, sort_code text, account_number text)
language plpgsql volatile security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or private.can_see_pay(bid, emp) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  if private.code_checked() is not true then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  if not exists (select 1 from public.employee_bank_details b where b.employee_id = emp) then return; end if;
  perform private.log_bank(bid, emp, 'viewed');
  return query select b.account_name,
    extensions.pgp_sym_decrypt(b.sort_code, private.bank_key()),
    extensions.pgp_sym_decrypt(b.account_number, private.bank_key())
  from public.employee_bank_details b where b.employee_id = emp;
end $$;

create or replace function public.set_bank_details(emp uuid, p_name text, p_sort text, p_number text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or private.can_see_pay(bid, emp) is not true or private.can_change(bid) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  if private.code_checked() is not true then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  if coalesce(p_sort, '') !~ '^\d{6}$' then raise exception 'A sort code is 6 digits' using errcode = '22023'; end if;
  if coalesce(p_number, '') !~ '^\d{8}$' then raise exception 'An account number is 8 digits' using errcode = '22023'; end if;
  if coalesce(char_length(trim(p_name)), 0) not between 1 and 70 then raise exception 'Enter the name on the account' using errcode = '22023'; end if;
  insert into public.employee_bank_details (employee_id, business_id, account_name, sort_code, account_number, last4, sort_last2, updated_at, updated_by)
  values (emp, bid, trim(p_name), extensions.pgp_sym_encrypt(p_sort, private.bank_key()), extensions.pgp_sym_encrypt(p_number, private.bank_key()),
          right(p_number, 4), right(p_sort, 2), now(), (select auth.uid()))
  on conflict (employee_id) do update set account_name = excluded.account_name, sort_code = excluded.sort_code, account_number = excluded.account_number,
    last4 = excluded.last4, sort_last2 = excluded.sort_last2, updated_at = now(), updated_by = excluded.updated_by, delete_after = null;
  perform private.log_bank(bid, emp, 'changed');
end $$;

create or replace function public.remove_bank_details(emp uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare bid uuid := (select e.business_id from public.employees e where e.id = emp);
begin
  if bid is null or private.can_see_pay(bid, emp) is not true or private.can_change(bid) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  if private.code_checked() is not true then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  delete from public.employee_bank_details where employee_id = emp;
  perform private.log_bank(bid, emp, 'removed');
end $$;
