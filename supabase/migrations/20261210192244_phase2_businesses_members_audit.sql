-- Phase 2: businesses, members with roles, audit log, and Row Level Security.

create type public.member_role as enum ('owner', 'admin', 'manager', 'employee');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  plan text not null default 'trial',           -- ready for subscription billing later
  created_at timestamptz not null default now()
);

create table public.members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'employee',
  full_name text not null default '' check (char_length(full_name) <= 120),
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index members_user_id_idx on public.members(user_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_business_idx on public.audit_log(business_id, created_at desc);

alter table public.businesses enable row level security;
alter table public.members enable row level security;
alter table public.audit_log enable row level security;

-- Helpers used by every policy. SECURITY DEFINER avoids policies recursing into members' own policy.
create function public.my_role(bid uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select role from public.members where business_id = bid and user_id = (select auth.uid())
$$;

create function public.is_member(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role(bid) is not null
$$;

create function public.has_role(bid uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role(bid) = any(roles), false)
$$;

revoke execute on function public.my_role, public.is_member, public.has_role from anon;

-- businesses: members can see their business; owners/admins can rename it.
-- No insert/delete policy: businesses are only created by the sign-up trigger below.
create policy "members read their business" on public.businesses
  for select to authenticated using (public.is_member(id));
create policy "owners and admins update business" on public.businesses
  for update to authenticated
  using (public.has_role(id, array['owner','admin']::public.member_role[]))
  with check (public.has_role(id, array['owner','admin']::public.member_role[]));

-- members: everyone in a business sees the team; owners/admins manage it.
create policy "members read team" on public.members
  for select to authenticated using (public.is_member(business_id));
create policy "owners and admins add members" on public.members
  for insert to authenticated
  with check (public.has_role(business_id, array['owner','admin']::public.member_role[]) and role <> 'owner');
create policy "owners and admins change members" on public.members
  for update to authenticated
  using (public.has_role(business_id, array['owner','admin']::public.member_role[]) and role <> 'owner')
  with check (public.has_role(business_id, array['owner','admin']::public.member_role[]) and role <> 'owner');
create policy "owners and admins remove members" on public.members
  for delete to authenticated
  using (public.has_role(business_id, array['owner','admin']::public.member_role[]) and role <> 'owner');

-- audit_log: only owners/admins read it; rows are written by triggers only.
create policy "owners and admins read audit log" on public.audit_log
  for select to authenticated using (public.has_role(business_id, array['owner','admin']::public.member_role[]));

-- Generic audit trigger for business tables (reused in Phase 3).
create function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log (business_id, actor_id, action, table_name, record_id, details)
  values (
    coalesce((r->>'business_id')::uuid, (r->>'id')::uuid),
    auth.uid(), lower(tg_op), tg_table_name,
    coalesce(r->>'id', r->>'user_id'),
    case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new)) else r end
  );
  return coalesce(new, old);
end $$;

create trigger audit_businesses after update on public.businesses for each row execute function public.audit_row();
create trigger audit_members after insert or update or delete on public.members for each row execute function public.audit_row();

-- Sign-up: when someone registers with a business name, create the business and make them its owner.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare bid uuid;
begin
  if coalesce(trim(new.raw_user_meta_data->>'business_name'), '') <> '' then
    insert into public.businesses (name) values (left(trim(new.raw_user_meta_data->>'business_name'), 120))
    returning id into bid;
    insert into public.members (business_id, user_id, role, full_name)
    values (bid, new.id, 'owner', left(coalesce(trim(new.raw_user_meta_data->>'full_name'), ''), 120));
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
