-- Only signed-in users may call the permission helpers (Postgres grants EXECUTE to PUBLIC by default).
revoke execute on function public.my_role(uuid), public.is_member(uuid), public.has_role(uuid, public.member_role[]) from public, anon;
grant execute on function public.my_role(uuid), public.is_member(uuid), public.has_role(uuid, public.member_role[]) to authenticated;
revoke execute on function public.audit_row(), public.handle_new_user() from public, anon, authenticated;

-- Don't write audit rows for a business that is being deleted (its members cascade-delete with it).
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  bid uuid := coalesce((r->>'business_id')::uuid, (r->>'id')::uuid);
begin
  if not exists (select 1 from public.businesses where id = bid) then
    return coalesce(new, old);
  end if;
  insert into public.audit_log (business_id, actor_id, action, table_name, record_id, details)
  values (
    bid, auth.uid(), lower(tg_op), tg_table_name,
    coalesce(r->>'id', r->>'user_id'),
    case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new)) else r end
  );
  return coalesce(new, old);
end $$;
revoke execute on function public.audit_row() from public, anon, authenticated;
