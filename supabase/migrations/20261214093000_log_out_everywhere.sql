-- A login that has been logged out (on its own, or by "log out everywhere") loses database access at once,
-- not when its token runs out an hour later. Every role check goes through mfa_ok, so this covers all tables.
create or replace function private.mfa_ok()
 returns boolean language sql stable security definer set search_path to ''
as $$
  select (
      (select auth.jwt() ->> 'session_id') is null
      or exists (select 1 from auth.sessions s where s.id = ((select auth.jwt() ->> 'session_id'))::uuid)
    )
    and (
      coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
    )
$$;

-- Owner or admin: log every person in the business out of every device. Written to the audit log.
create or replace function public.log_out_team()
 returns integer language plpgsql security definer set search_path to ''
as $$
declare bid uuid; n integer;
begin
  select business_id into bid from public.members where user_id = (select auth.uid()) order by created_at limit 1;
  if bid is null or not private.is_admin(bid) then
    raise exception 'Only the owner or an admin can do this' using errcode = '42501';
  end if;
  insert into public.audit_log (business_id, actor_id, action, table_name, details)
  values (bid, (select auth.uid()), 'log_out_team', 'sessions', null);
  delete from auth.sessions where user_id in (select user_id from public.members where business_id = bid);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.log_out_team() from public, anon;
grant execute on function public.log_out_team() to authenticated;
