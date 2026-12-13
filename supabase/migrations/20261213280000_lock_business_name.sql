-- Only Worksbridge (platform admins, or the server) can change a business's name. Owners contact support.
create function private.guard_business_name() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.name is distinct from old.name and (select auth.uid()) is not null and not private.is_platform_admin() then
    raise exception 'The business name can only be changed by Worksbridge support. Email support@worksbridge.co.uk.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_business_name before update on public.businesses for each row execute function private.guard_business_name();
