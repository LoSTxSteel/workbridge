-- When a trial ends or a plan lapses, the business becomes READ-ONLY instead of hidden:
-- people can still see and download their data (as our terms promise) but can't add, change or delete anything.

-- 1. Membership/role no longer depends on billing (still needs an active business and 2FA if switched on).
create or replace function private.my_role(bid uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m join public.businesses b on b.id = m.business_id
  where m.business_id = bid and m.user_id = (select auth.uid()) and b.status = 'active' and private.mfa_ok()
$$;

-- 2. Billing decides whether changes are allowed.
create function private.can_change(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.billing_ok(b) from public.businesses b where b.id = bid), false)
$$;
revoke all on function private.can_change(uuid) from public, anon;
grant execute on function private.can_change(uuid) to authenticated;

-- 3. On every business table: adding, changing and deleting also need billing in order (restrictive = AND-ed with the existing rules).
do $$
declare t text;
begin
  foreach t in array array['customers','jobs','job_assignments','employees','employee_certificates','hires','transactions',
                           'vehicles','renewals','documents','document_lines','document_payments','reminder_settings','members','notifications']
  loop
    execute format('create policy "billing active to add" on public.%I as restrictive for insert to authenticated with check (private.can_change(business_id))', t);
    execute format('create policy "billing active to change" on public.%I as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id))', t);
    execute format('create policy "billing active to delete" on public.%I as restrictive for delete to authenticated using (private.can_change(business_id))', t);
  end loop;
end $$;
