-- Sign-up records the company number (limited companies) and blocks a second account for the same company.
create unique index if not exists businesses_company_number_unique on public.businesses (company_number) where company_number is not null and company_number <> '';

create or replace function public.handle_new_user()
 returns trigger language plpgsql security definer set search_path to ''
as $$
declare bid uuid;
begin
  if coalesce(trim(new.raw_user_meta_data->>'business_name'), '') <> '' then
    insert into public.businesses (name, company_number)
    values (left(trim(new.raw_user_meta_data->>'business_name'), 120),
            nullif(upper(left(trim(coalesce(new.raw_user_meta_data->>'company_number', '')), 8)), ''))
    returning id into bid;
    insert into public.members (business_id, user_id, role, full_name)
    values (bid, new.id, 'owner', left(coalesce(trim(new.raw_user_meta_data->>'full_name'), ''), 120));
  end if;
  return new;
end $$;

create or replace function public.company_number_taken(p_number text)
 returns boolean language sql stable security definer set search_path to ''
as $$ select exists (select 1 from public.businesses where company_number = upper(trim(p_number))) $$;
revoke execute on function public.company_number_taken(text) from public;
grant execute on function public.company_number_taken(text) to anon, authenticated;
