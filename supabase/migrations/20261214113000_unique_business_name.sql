-- One account per business: names are compared ignoring capitals and extra spaces.
create unique index if not exists businesses_name_unique
  on public.businesses (lower(regexp_replace(btrim(name), '\s+', ' ', 'g')));

-- The sign-up form asks this before creating an account, so it can say why. The index above is the real guard.
create or replace function public.business_name_taken(p_name text)
 returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (
    select 1 from public.businesses
    where lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim(p_name), '\s+', ' ', 'g'))
  )
$$;
revoke execute on function public.business_name_taken(text) from public;
grant execute on function public.business_name_taken(text) to anon, authenticated;
