-- Move permission helpers out of the public API; policies keep working (they reference the functions directly).
create schema if not exists private;
grant usage on schema private to authenticated;
alter function public.my_role(uuid) set schema private;
alter function public.is_member(uuid) set schema private;
alter function public.has_role(uuid, public.member_role[]) set schema private;
alter function private.is_member(uuid) set search_path = '';
create or replace function private.is_member(bid uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select private.my_role(bid) is not null $$;
create or replace function private.has_role(bid uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce(private.my_role(bid) = any(roles), false) $$;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- Supabase's own helper: only needed by the database itself, not by website visitors.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
