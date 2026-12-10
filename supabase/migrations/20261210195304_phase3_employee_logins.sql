-- A column-level revoke does nothing while the table-level grant exists, so grant UPDATE column by column instead.
revoke update on public.employees from anon, authenticated;
grant update (full_name, email, phone, job_title, employment_status, pay_type, pay_rate, start_date, login_role, notes, archived)
  on public.employees to authenticated;

-- Staff logins: when an employee has an email and a login role, link them to the matching *confirmed* account
-- and give them that role in the business. Clearing the role (or marking them as left) removes their access.
create function public.sync_employee_login() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if tg_op = 'DELETE' then
    if old.user_id is not null then
      delete from public.members where business_id = old.business_id and user_id = old.user_id and role <> 'owner';
    end if;
    return old;
  end if;

  if new.login_role is not null and new.employment_status <> 'left' and not new.archived and coalesce(trim(new.email), '') <> '' then
    select id into uid from auth.users where lower(email) = lower(trim(new.email)) and email_confirmed_at is not null limit 1;
  end if;

  -- Access removed or moved to a different account: drop the old membership (never the owner's).
  if tg_op = 'UPDATE' and old.user_id is not null and old.user_id is distinct from uid then
    delete from public.members where business_id = old.business_id and user_id = old.user_id and role <> 'owner';
  end if;

  new.user_id := uid;
  if uid is not null then
    insert into public.members (business_id, user_id, role, full_name)
    values (new.business_id, uid, new.login_role, left(new.full_name, 120))
    on conflict (business_id, user_id) do update
      set role = case when public.members.role = 'owner' then 'owner'::public.member_role else excluded.role end,
          full_name = excluded.full_name;
  end if;
  return new;
end $$;

create trigger employee_login_sync before insert or update of email, login_role, employment_status, archived, full_name on public.employees
  for each row execute function public.sync_employee_login();
create trigger employee_login_remove after delete on public.employees
  for each row execute function public.sync_employee_login();

-- When someone confirms their email, link any employee records waiting for that address.
create function public.link_confirmed_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    update public.employees set email = email  -- re-runs sync_employee_login for matching rows
    where lower(trim(email)) = lower(new.email) and login_role is not null and user_id is null;
  end if;
  return new;
end $$;
create trigger on_auth_user_confirmed after insert or update of email_confirmed_at on auth.users
  for each row execute function public.link_confirmed_user();

revoke execute on function public.sync_employee_login(), public.link_confirmed_user() from public, anon, authenticated;
