-- Supabase's one-time login link creates the demo login on first use, without sign-up details,
-- so no business exists yet: setup_demo makes the demo firm itself when it's missing.
create or replace function public.setup_demo(p_user uuid)
 returns uuid language plpgsql security definer set search_path to ''
as $$
declare bid uuid;
begin
  select m.business_id into bid from public.members m where m.user_id = p_user and m.role = 'owner' limit 1;
  if bid is null then
    insert into public.businesses (name, is_demo) values ('Demo Groundworks Ltd', true) returning id into bid;
    insert into public.members (business_id, user_id, role, full_name) values (bid, p_user, 'owner', 'Demo Owner');
  end if;
  update public.businesses set is_demo = true, status = 'active', plan = 'business', billing_status = 'comped',
    setup_completed_at = coalesce(setup_completed_at, now()), reviewed_at = coalesce(reviewed_at, now()),
    address = 'Unit 7, Aycliffe Business Park, Newton Aycliffe DL5 6XX', phone = '01325 555 0100',
    email = 'office@demo-groundworks.example', payment_terms_days = 30
  where id = bid;
  if not exists (select 1 from public.jobs where business_id = bid) then perform private.seed_demo(bid); end if;
  return bid;
end $$;
revoke execute on function public.setup_demo(uuid) from public, anon, authenticated;
grant execute on function public.setup_demo(uuid) to service_role;
