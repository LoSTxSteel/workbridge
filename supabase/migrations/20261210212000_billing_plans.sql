-- Subscriptions: plans, 14-day trial, and enforcement inside the database.
-- (Applied to the live database through Supabase; this file is the record of it.)
alter table public.businesses
  add column trial_ends_at timestamptz,
  add column billing_status text not null default 'trialing' check (billing_status in ('trialing', 'active', 'past_due', 'canceled', 'comped')),
  add column billing_interval text check (billing_interval in ('month', 'year')),
  add column current_period_end timestamptz,
  add column stripe_customer_id text unique,
  add column stripe_subscription_id text unique;
update public.businesses set plan = 'trial' where plan not in ('trial', 'starter', 'professional', 'business');
alter table public.businesses add constraint businesses_plan_check check (plan in ('trial', 'starter', 'professional', 'business'));
update public.businesses set trial_ends_at = now() + interval '14 days' where status = 'active' and trial_ends_at is null;

create function private.billing_ok(b public.businesses) returns boolean language sql stable set search_path = '' as $$
  select b.billing_status in ('active', 'past_due', 'comped') or (b.billing_status = 'trialing' and b.trial_ends_at > now())
$$;

create or replace function private.my_role(bid uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m join public.businesses b on b.id = m.business_id
  where m.business_id = bid and m.user_id = (select auth.uid()) and b.status = 'active' and private.billing_ok(b)
$$;

create function private.plan_allows(bid uuid, feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case feature when 'documents' then b.plan in ('trial', 'professional', 'business') or b.billing_status = 'comped' else true end
  from public.businesses b where b.id = bid
$$;
create function private.staff_limit(bid uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when b.billing_status = 'comped' or b.plan in ('trial', 'business') then null when b.plan = 'professional' then 20 else 5 end
  from public.businesses b where b.id = bid
$$;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

create policy "plan includes quotes and invoices" on public.documents as restrictive for insert to authenticated
  with check (private.plan_allows(business_id, 'documents'));

create function public.enforce_staff_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lim int := private.staff_limit(new.business_id); n int;
begin
  if lim is null or new.employment_status = 'left' or new.archived then return new; end if;
  select count(*) into n from public.employees
  where business_id = new.business_id and employment_status <> 'left' and not archived and id <> new.id;
  if n >= lim then
    raise exception 'Your plan includes up to % staff. Upgrade your plan to add more.', lim using errcode = '23514';
  end if;
  return new;
end $$;
create trigger enforce_staff_limit before insert or update of employment_status, archived on public.employees
  for each row execute function public.enforce_staff_limit();
revoke execute on function public.enforce_staff_limit() from public, anon, authenticated;

create or replace function public.review_business(bid uuid, new_status public.business_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_status = 'pending' then raise exception 'choose active, rejected or suspended'; end if;
  update public.businesses
     set status = new_status, reviewed_at = now(), reviewed_by = (select auth.uid()),
         trial_ends_at = case when new_status = 'active' and trial_ends_at is null then now() + interval '14 days' else trial_ends_at end
   where id = bid;
  if not found then raise exception 'business not found'; end if;
end $$;

create function public.set_complimentary(bid uuid, comped boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.businesses set billing_status = case when comped then 'comped' when stripe_subscription_id is not null then 'active' else 'trialing' end,
         plan = case when comped then 'business' else plan end
   where id = bid;
end $$;
revoke execute on function public.set_complimentary(uuid, boolean) from public, anon;
grant execute on function public.set_complimentary(uuid, boolean) to authenticated;

drop function public.businesses_for_review();
create function public.businesses_for_review()
returns table (id uuid, name text, status public.business_status, created_at timestamptz, reviewed_at timestamptz,
               owner_name text, owner_email text, owner_email_confirmed boolean, plan text, billing_status text, trial_ends_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select b.id, b.name, b.status, b.created_at, b.reviewed_at, m.full_name, u.email::text, u.email_confirmed_at is not null,
           b.plan, b.billing_status, b.trial_ends_at
    from public.businesses b
    left join public.members m on m.business_id = b.id and m.role = 'owner'
    left join auth.users u on u.id = m.user_id
    order by (b.status = 'pending') desc, b.created_at desc;
end $$;
revoke execute on function public.businesses_for_review() from public, anon;
grant execute on function public.businesses_for_review() to authenticated;
