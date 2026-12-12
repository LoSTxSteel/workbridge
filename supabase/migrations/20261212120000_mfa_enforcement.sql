-- Two-factor: once someone has a verified authenticator, their data opens only after they've entered a code this session (aal2).
create function private.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
$$;

create or replace function private.my_role(bid uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m join public.businesses b on b.id = m.business_id
  where m.business_id = bid and m.user_id = (select auth.uid()) and b.status = 'active' and private.billing_ok(b) and private.mfa_ok()
$$;

create or replace function private.belongs_to(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.mfa_ok() and exists (select 1 from public.members where business_id = bid and user_id = (select auth.uid()))
$$;

create or replace function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.mfa_ok() and exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;

revoke all on function private.mfa_ok() from public, anon;
grant execute on function private.mfa_ok() to authenticated;
