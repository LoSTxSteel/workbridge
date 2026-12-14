-- GDPR storage limitation: delete old records nobody needs, every night. The periods match the privacy notice.
create or replace function private.purge_old_records()
 returns void language sql security definer set search_path to ''
as $$
  delete from public.audit_log where created_at < now() - interval '2 years';
  delete from public.webhook_log where received_at < now() - interval '90 days';
  delete from public.trusted_devices where expires_at < now();
  delete from public.invite_sends where sent_at < now() - interval '30 days';
  delete from public.notifications where coalesce(completed_at, dismissed_at) < now() - interval '1 year';
$$;
revoke execute on function private.purge_old_records() from public;
select cron.schedule('purge-old-records', '40 3 * * *', 'select private.purge_old_records()');

-- The Worksbridge admin panel can see every business: its users must have two-step verification switched on.
create or replace function private.is_platform_admin()
 returns boolean language sql stable security definer set search_path to ''
as $$
  select private.mfa_ok()
     and exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
     and exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
$$;
