-- Support panel. Worksbridge support (platform admins with 2FA) can see a firm's account details and fix logins.
-- Touching the firm's own data (importing for them) only works while the firm's owner or admin has let support in.
-- Everything support does is logged, and the firm's owners and admins can read that log.

alter table public.businesses add column support_access_until timestamptz;

-- Only set_support_access() may change it, so an owner can't grant years of access by editing the row.
create function private.guard_support_access() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.support_access_until is distinct from old.support_access_until and coalesce(current_setting('wb.support_access', true), '') <> 'on' then
    raise exception 'Use the Support access setting to change this' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_support_access before update on public.businesses for each row execute function private.guard_support_access();

create table public.support_actions (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  by_user uuid references auth.users(id) on delete set null default auth.uid(),
  by_support boolean not null,
  action text not null check (char_length(action) between 1 and 80),
  detail text check (char_length(detail) <= 500),
  at timestamptz not null default now()
);
create index on public.support_actions(business_id, at desc);
create index on public.support_actions(by_user);
alter table public.support_actions enable row level security;
create policy "support and the firm's owners read support actions" on public.support_actions for select to authenticated
  using ((select private.is_platform_admin()) or coalesce((select private.my_role(business_id)) in ('owner', 'admin'), false));
revoke all on public.support_actions from anon, authenticated;
grant select on public.support_actions to authenticated; -- written only by the functions below

-- Owner or admin of the firm: let support in for 1-30 days, or 0 to remove access now.
create function public.set_support_access(bid uuid, days int) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare until timestamptz;
begin
  if coalesce(private.my_role(bid) in ('owner', 'admin'), false) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  if days is null or days < 0 or days > 30 then raise exception 'Days must be 0 to 30' using errcode = '22023'; end if;
  until := case when days = 0 then null else now() + make_interval(days => days) end;
  perform set_config('wb.support_access', 'on', true);
  update public.businesses set support_access_until = until where id = bid;
  insert into public.support_actions(business_id, by_support, action, detail)
  values (bid, false, case when days = 0 then 'Support access removed' else 'Support access allowed' end,
          case when days = 0 then null else 'For ' || days || ' days' end);
  return until;
end $$;

-- Support writes its own log lines (for steps done through the login service, like a 2FA reset).
create function public.admin_log(bid uuid, p_action text, p_detail text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  insert into public.support_actions(business_id, by_support, action, detail) values (bid, true, left(p_action, 80), left(p_detail, 500));
end $$;

-- True only for support, and only while the firm has let support in.
create function public.support_can_edit(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_platform_admin(), false)
     and exists (select 1 from public.businesses b where b.id = bid and b.support_access_until > now())
$$;

-- Suspend or reactivate, with the reason kept in the log.
create function public.admin_set_status(bid uuid, suspend boolean, reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if char_length(coalesce(trim(reason), '')) < 3 then raise exception 'Give a reason' using errcode = '22023'; end if;
  update public.businesses set status = case when suspend then 'suspended' else 'active' end::public.business_status,
    reviewed_at = now(), reviewed_by = (select auth.uid()) where id = bid;
  if not found then raise exception 'business not found'; end if;
  insert into public.support_actions(business_id, by_support, action, detail)
  values (bid, true, case when suspend then 'Account suspended' else 'Account reactivated' end, left(trim(reason), 500));
end $$;

-- Account details for the support page: the firm, its logins and how much it has stored. No job, money or staff records.
create function public.admin_firm_detail(bid uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'Not allowed' using errcode = '42501'; end if;
  return (
    select jsonb_build_object(
      'business', jsonb_build_object('id', b.id, 'name', b.name, 'status', b.status, 'plan', b.plan, 'billing_status', b.billing_status,
        'trial_ends_at', b.trial_ends_at, 'support_access_until', b.support_access_until, 'created_at', b.created_at, 'email', b.email, 'phone', b.phone),
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'full_name', m.full_name, 'role', m.role, 'email', u.email,
          'confirmed', u.email_confirmed_at is not null, 'last_sign_in_at', u.last_sign_in_at,
          'two_factor', exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified'),
          'other_firms', (select count(*) from public.members o where o.user_id = m.user_id and o.business_id <> b.id))
          order by m.role, m.full_name)
        from public.members m join auth.users u on u.id = m.user_id where m.business_id = b.id), '[]'::jsonb),
      'counts', jsonb_build_object(
        'customers', (select count(*) from public.customers x where x.business_id = b.id),
        'employees', (select count(*) from public.employees x where x.business_id = b.id),
        'jobs', (select count(*) from public.jobs x where x.business_id = b.id),
        'vehicles', (select count(*) from public.vehicles x where x.business_id = b.id),
        'plant_hire', (select count(*) from public.hires x where x.business_id = b.id),
        'owned_plant', (select count(*) from public.plant x where x.business_id = b.id),
        'transactions', (select count(*) from public.transactions x where x.business_id = b.id),
        'expenses', (select count(*) from public.expenses x where x.business_id = b.id)),
      'log', coalesce((
        select jsonb_agg(jsonb_build_object('at', a.at, 'action', a.action, 'detail', a.detail, 'by_support', a.by_support) order by a.at desc)
        from (select * from public.support_actions s where s.business_id = b.id order by s.at desc limit 30) a), '[]'::jsonb))
    from public.businesses b where b.id = bid);
end $$;

revoke all on function public.set_support_access(uuid, int), public.admin_log(uuid, text, text), public.support_can_edit(uuid),
  public.admin_set_status(uuid, boolean, text), public.admin_firm_detail(uuid) from public, anon;
grant execute on function public.set_support_access(uuid, int), public.admin_log(uuid, text, text), public.support_can_edit(uuid),
  public.admin_set_status(uuid, boolean, text), public.admin_firm_detail(uuid) to authenticated;
