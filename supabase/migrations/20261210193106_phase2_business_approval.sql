-- New businesses start as 'pending' and can't use Workbridge until a Workbridge (platform) admin approves them.

create type public.business_status as enum ('pending', 'active', 'rejected', 'suspended');
alter table public.businesses
  add column status public.business_status not null default 'pending',
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users(id) on delete set null;

-- Workbridge staff who can review businesses. RLS on with no policies = invisible to the website.
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;

create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;

-- A role only counts while the business is ACTIVE. Every permission check (and all future business data) goes through this.
create or replace function private.my_role(bid uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m join public.businesses b on b.id = m.business_id
  where m.business_id = bid and m.user_id = (select auth.uid()) and b.status = 'active'
$$;

-- Belonging regardless of status: lets a pending owner see their own business and its approval status, nothing more.
create function private.belongs_to(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where business_id = bid and user_id = (select auth.uid()))
$$;

drop policy "members read their business" on public.businesses;
create policy "members read their business" on public.businesses
  for select to authenticated using (private.belongs_to(id));
drop policy "members read team" on public.members;
create policy "members read team" on public.members
  for select to authenticated using (private.belongs_to(business_id));

-- Owners/admins may only change the business NAME. Status, plan and review fields are off-limits.
revoke update on public.businesses from anon, authenticated;
grant update (name) on public.businesses to authenticated;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- Platform admin tools (each checks the caller is a platform admin).
create function public.businesses_for_review()
returns table (id uuid, name text, status public.business_status, created_at timestamptz,
               reviewed_at timestamptz, owner_name text, owner_email text, owner_email_confirmed boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select b.id, b.name, b.status, b.created_at, b.reviewed_at, m.full_name, u.email::text, u.email_confirmed_at is not null
    from public.businesses b
    left join public.members m on m.business_id = b.id and m.role = 'owner'
    left join auth.users u on u.id = m.user_id
    order by (b.status = 'pending') desc, b.created_at desc;
end $$;

create function public.review_business(bid uuid, new_status public.business_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_status = 'pending' then raise exception 'choose active, rejected or suspended'; end if;
  update public.businesses set status = new_status, reviewed_at = now(), reviewed_by = (select auth.uid()) where id = bid;
  if not found then raise exception 'business not found'; end if;
end $$;

revoke execute on function public.businesses_for_review(), public.review_business(uuid, public.business_status) from public, anon;
grant execute on function public.businesses_for_review(), public.review_business(uuid, public.business_status) to authenticated;
