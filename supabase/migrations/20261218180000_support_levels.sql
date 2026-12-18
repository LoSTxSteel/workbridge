-- Support team: custom levels with a rank and tick-box permissions.
-- The Owner level (rank 0) has everything and can't be edited, deleted or given out from the app.
-- Rule of ranks: you can only create, edit, assign or remove levels and people ranked BELOW you (bigger rank number),
-- and you can't hand out a permission you don't have yourself.

create table public.support_levels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) between 1 and 40),
  rank int not null check (rank between 0 and 999),
  is_owner boolean not null default false,
  can_fix_logins boolean not null default false,
  can_import boolean not null default false,
  can_suspend boolean not null default false,
  can_billing boolean not null default false,   -- approve firms, free days, free accounts, edit business details
  can_manage_team boolean not null default false,
  created_at timestamptz not null default now(),
  check (is_owner = (rank = 0))
);
create unique index support_levels_one_owner on public.support_levels(is_owner) where is_owner;
alter table public.support_levels enable row level security;
revoke all on public.support_levels from anon, authenticated; -- read and written only through the functions below

insert into public.support_levels(name, rank, is_owner, can_fix_logins, can_import, can_suspend, can_billing, can_manage_team) values
  ('Owner', 0, true, true, true, true, true, true),
  ('Senior support', 10, false, true, true, true, false, false),
  ('Support agent', 20, false, true, false, false, false, false);

alter table public.platform_admins
  add column level_id uuid references public.support_levels(id),
  add column full_name text check (char_length(full_name) <= 80),
  add column added_by uuid references auth.users(id) on delete set null;
update public.platform_admins set level_id = (select id from public.support_levels where is_owner);
alter table public.platform_admins alter column level_id set not null;
create index on public.platform_admins(level_id);
create index on public.platform_admins(added_by);

create table public.support_team_log (
  id bigint generated always as identity primary key,
  by_user uuid references auth.users(id) on delete set null default auth.uid(),
  action text not null check (char_length(action) <= 80),
  detail text check (char_length(detail) <= 300),
  at timestamptz not null default now()
);
create index on public.support_team_log(by_user);
alter table public.support_team_log enable row level security;
revoke all on public.support_team_log from anon, authenticated;

-- In the support team at all (no 2FA needed): used only to send new staff to 2FA setup.
create function public.am_support_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;

create function private.my_support_level() returns public.support_levels language sql stable security definer set search_path = '' as $$
  select l.* from public.platform_admins pa join public.support_levels l on l.id = pa.level_id
  where pa.user_id = (select auth.uid()) and coalesce(private.is_platform_admin(), false)
$$;

create function private.support_can(perm text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select l.is_owner or case perm
      when 'view' then true
      when 'logins' then l.can_fix_logins when 'import' then l.can_import when 'suspend' then l.can_suspend
      when 'billing' then l.can_billing when 'team' then l.can_manage_team else false end
    from private.my_support_level() l where l.id is not null), false)
$$;

-- What the signed-in support person may do (for the screens; every action checks again in the database).
create function public.my_support_access() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when l.id is null then null else jsonb_build_object('level', l.name, 'rank', l.rank, 'owner', l.is_owner,
    'logins', l.is_owner or l.can_fix_logins, 'import', l.is_owner or l.can_import, 'suspend', l.is_owner or l.can_suspend,
    'billing', l.is_owner or l.can_billing, 'team', l.is_owner or l.can_manage_team) end
  from private.my_support_level() l
$$;

-- Existing support functions now check the right permission instead of "any admin".
do $$
declare f text; perm text; def text;
begin
  for f, perm in select * from (values ('review_business', 'billing'), ('set_complimentary', 'billing'), ('admin_update_business', 'billing'),
      ('admin_add_days', 'billing'), ('admin_set_status', 'suspend'), ('support_can_edit', 'import')) v(f, perm) loop
    select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = f;
    if def is null or position('private.is_platform_admin()' in def) = 0 then raise exception 'Unexpected definition for %', f; end if;
    execute replace(def, 'private.is_platform_admin()', format('private.support_can(%L)', perm));
  end loop;
end $$;

-- The team page: levels (by rank) and people.
create function public.support_team() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.support_can('team') then raise exception 'Not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'levels', coalesce((select jsonb_agg(to_jsonb(l) || jsonb_build_object('people', (select count(*) from public.platform_admins pa where pa.level_id = l.id)) order by l.rank, l.name) from public.support_levels l), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('user_id', pa.user_id, 'full_name', pa.full_name, 'email', u.email, 'level_id', pa.level_id,
        'rank', l.rank, 'added', pa.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'two_factor', exists (select 1 from auth.mfa_factors f where f.user_id = pa.user_id and f.status = 'verified')) order by l.rank, pa.full_name)
      from public.platform_admins pa join public.support_levels l on l.id = pa.level_id join auth.users u on u.id = pa.user_id), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('at', t.at, 'action', t.action, 'detail', t.detail, 'by', coalesce(pa.full_name, u.email)) order by t.at desc)
      from (select * from public.support_team_log order by at desc limit 30) t left join public.platform_admins pa on pa.user_id = t.by_user left join auth.users u on u.id = t.by_user), '[]'::jsonb));
end $$;

-- Create (p_id null) or edit a level below your own rank.
create function public.support_level_save(p_id uuid, p_name text, p_rank int, p_logins boolean, p_import boolean, p_suspend boolean, p_billing boolean, p_team boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me public.support_levels; old public.support_levels; new_id uuid;
begin
  me := private.my_support_level();
  if me.id is null or not private.support_can('team') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'Give the level a name (up to 40 letters)' using errcode = '22023'; end if;
  if p_rank is null or p_rank <= me.rank or p_rank > 999 then raise exception 'Rank must be lower than your own (a bigger number than %)', me.rank using errcode = '22023'; end if;
  if not me.is_owner and ((p_logins and not me.can_fix_logins) or (p_import and not me.can_import) or (p_suspend and not me.can_suspend)
      or (p_billing and not me.can_billing) or (p_team and not me.can_manage_team)) then
    raise exception 'You can''t give a level something you can''t do yourself' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.support_levels(name, rank, can_fix_logins, can_import, can_suspend, can_billing, can_manage_team)
    values (trim(p_name), p_rank, p_logins, p_import, p_suspend, p_billing, p_team) returning id into new_id;
    insert into public.support_team_log(action, detail) values ('Level created', trim(p_name) || ', rank ' || p_rank);
    return new_id;
  end if;
  select * into old from public.support_levels where id = p_id;
  if old.id is null or old.is_owner or old.rank <= me.rank then raise exception 'You can only change levels ranked below you' using errcode = '42501'; end if;
  update public.support_levels set name = trim(p_name), rank = p_rank, can_fix_logins = p_logins, can_import = p_import,
    can_suspend = p_suspend, can_billing = p_billing, can_manage_team = p_team where id = p_id;
  insert into public.support_team_log(action, detail) values ('Level changed', trim(p_name) || ', rank ' || p_rank);
  return p_id;
end $$;

create function public.support_level_delete(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me public.support_levels; old public.support_levels;
begin
  me := private.my_support_level();
  if me.id is null or not private.support_can('team') then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into old from public.support_levels where id = p_id;
  if old.id is null or old.is_owner or old.rank <= me.rank then raise exception 'You can only remove levels ranked below you' using errcode = '42501'; end if;
  if exists (select 1 from public.platform_admins where level_id = p_id) then raise exception 'Move everyone off this level first' using errcode = '22023'; end if;
  delete from public.support_levels where id = p_id;
  insert into public.support_team_log(action, detail) values ('Level removed', old.name);
end $$;

-- Add someone (by the email of an existing login) or move them to another level. Both people and levels must rank below you.
create function public.support_staff_add(p_email text, p_name text, p_level uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me public.support_levels; lvl public.support_levels; uid uuid;
begin
  me := private.my_support_level();
  if me.id is null or not private.support_can('team') then raise exception 'Not allowed' using errcode = '42501'; end if;
  select * into lvl from public.support_levels where id = p_level;
  if lvl.id is null or lvl.rank <= me.rank then raise exception 'Pick a level ranked below yours' using errcode = '22023'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'No login with that email yet' using errcode = '22023'; end if;
  if exists (select 1 from public.platform_admins where user_id = uid) then raise exception 'They''re already in the support team' using errcode = '22023'; end if;
  insert into public.platform_admins(user_id, level_id, full_name, added_by) values (uid, p_level, nullif(left(trim(p_name), 80), ''), (select auth.uid()));
  insert into public.support_team_log(action, detail) values ('Person added', coalesce(nullif(trim(p_name), ''), p_email) || ' as ' || lvl.name);
end $$;

create function public.support_staff_set_level(p_user uuid, p_level uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me public.support_levels; lvl public.support_levels; cur int; who text;
begin
  me := private.my_support_level();
  if me.id is null or not private.support_can('team') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'You can''t change your own level' using errcode = '22023'; end if;
  select l.rank, coalesce(pa.full_name, u.email) into cur, who from public.platform_admins pa join public.support_levels l on l.id = pa.level_id join auth.users u on u.id = pa.user_id where pa.user_id = p_user;
  select * into lvl from public.support_levels where id = p_level;
  if cur is null or cur <= me.rank or lvl.id is null or lvl.rank <= me.rank then raise exception 'You can only manage people and levels ranked below you' using errcode = '42501'; end if;
  update public.platform_admins set level_id = p_level where user_id = p_user;
  insert into public.support_team_log(action, detail) values ('Level changed for person', who || ' → ' || lvl.name);
end $$;

create function public.support_staff_remove(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me public.support_levels; cur int; who text;
begin
  me := private.my_support_level();
  if me.id is null or not private.support_can('team') then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'You can''t remove yourself' using errcode = '22023'; end if;
  select l.rank, coalesce(pa.full_name, u.email) into cur, who from public.platform_admins pa join public.support_levels l on l.id = pa.level_id join auth.users u on u.id = pa.user_id where pa.user_id = p_user;
  if cur is null or cur <= me.rank then raise exception 'You can only remove people ranked below you' using errcode = '42501'; end if;
  delete from public.platform_admins where user_id = p_user;
  insert into public.support_team_log(action, detail) values ('Person removed', who);
end $$;

revoke all on function public.am_support_staff(), public.my_support_access(), public.support_team(),
  public.support_level_save(uuid, text, int, boolean, boolean, boolean, boolean, boolean), public.support_level_delete(uuid),
  public.support_staff_add(text, text, uuid), public.support_staff_set_level(uuid, uuid), public.support_staff_remove(uuid) from public, anon;
grant execute on function public.am_support_staff(), public.my_support_access(), public.support_team(),
  public.support_level_save(uuid, text, int, boolean, boolean, boolean, boolean, boolean), public.support_level_delete(uuid),
  public.support_staff_add(text, text, uuid), public.support_staff_set_level(uuid, uuid), public.support_staff_remove(uuid) to authenticated;
