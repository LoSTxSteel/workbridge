-- "Remember this device" for 14 days: a device that passed the 2FA code can skip it at its next logins.
-- The browser keeps a random token (httpOnly cookie); the server sends it to the database as the x-wb-device header;
-- only its SHA-256 hash is stored here. No policies: only the functions below touch this table.
create table if not exists public.trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.trusted_devices enable row level security;
revoke all on public.trusted_devices from anon, authenticated;
create index if not exists trusted_devices_user_id_idx on public.trusted_devices (user_id);

-- Does this request come from a remembered device of the logged-in user?
create or replace function private.device_trusted()
 returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (
    select 1 from public.trusted_devices d
    where d.user_id = (select auth.uid()) and d.expires_at > now()
      and d.token_hash = encode(sha256(convert_to(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-wb-device', ''), 'UTF8')), 'hex')
  )
$$;

-- Every role check goes through here: a live login, and 2FA done (code this session, or a remembered device).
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
      or private.device_trusted()
    )
$$;

-- Called right after a correct code with "remember" ticked. Only a session that really passed 2FA can add a device.
create or replace function public.trust_this_device(p_hash text)
 returns void language plpgsql security definer set search_path to ''
as $$
begin
  if (select auth.uid()) is null or coalesce((select auth.jwt() ->> 'aal'), '') <> 'aal2' then
    raise exception 'Enter your 2FA code first' using errcode = '42501';
  end if;
  delete from public.trusted_devices where user_id = (select auth.uid()) and expires_at <= now();
  insert into public.trusted_devices (user_id, token_hash, expires_at) values ((select auth.uid()), p_hash, now() + interval '14 days');
end $$;

create or replace function public.device_is_trusted()
 returns boolean language sql stable security definer set search_path to ''
as $$ select private.device_trusted() $$;

-- "Log me out on all devices" also forgets every remembered device.
create or replace function public.forget_my_devices()
 returns void language sql security definer set search_path to ''
as $$ delete from public.trusted_devices where user_id = (select auth.uid()) $$;

revoke execute on function public.trust_this_device(text), public.device_is_trusted(), public.forget_my_devices() from public, anon;
grant execute on function public.trust_this_device(text), public.device_is_trusted(), public.forget_my_devices() to authenticated;

-- "Log out the whole team" forgets the team's remembered devices too.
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
  delete from public.trusted_devices where user_id in (select user_id from public.members where business_id = bid);
  delete from auth.sessions where user_id in (select user_id from public.members where business_id = bid);
  get diagnostics n = row_count;
  return n;
end $$;
