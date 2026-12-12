-- Workbridge admin panel: see each business's contact details and team size, and correct them.
-- Only platform admins (public.platform_admins) can call these; everyone else gets "not allowed".

drop function public.businesses_for_review();
create function public.businesses_for_review()
returns table(id uuid, name text, status public.business_status, created_at timestamptz, reviewed_at timestamptz,
              owner_name text, owner_email text, owner_email_confirmed boolean, plan text, billing_status text,
              trial_ends_at timestamptz, email text, phone text, address text, company_number text, vat_number text,
              member_count int, current_period_end timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select b.id, b.name, b.status, b.created_at, b.reviewed_at, m.full_name, u.email::text, u.email_confirmed_at is not null,
           b.plan, b.billing_status, b.trial_ends_at, b.email, b.phone, b.address, b.company_number, b.vat_number,
           (select count(*)::int from public.members x where x.business_id = b.id), b.current_period_end
    from public.businesses b
    left join public.members m on m.business_id = b.id and m.role = 'owner'
    left join auth.users u on u.id = m.user_id
    order by (b.status = 'pending') desc, b.created_at desc;
end $$;

-- Correct a business's details or extend its free trial. Plans and payments stay with Stripe.
create function public.admin_update_business(bid uuid, p_name text, p_email text, p_phone text, p_address text,
                                             p_company_number text, p_vat_number text, p_trial_ends date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Business name is required'; end if;
  update public.businesses set
    name = trim(p_name),
    email = nullif(trim(p_email), ''),
    phone = nullif(trim(p_phone), ''),
    address = nullif(trim(p_address), ''),
    company_number = nullif(trim(p_company_number), ''),
    vat_number = nullif(trim(p_vat_number), ''),
    trial_ends_at = case when p_trial_ends is null then trial_ends_at else (p_trial_ends + time '23:59') at time zone 'Europe/London' end
  where id = bid;
  if not found then raise exception 'business not found'; end if;
end $$;

revoke all on function public.businesses_for_review() from public, anon;
revoke all on function public.admin_update_business(uuid, text, text, text, text, text, text, date) from public, anon;
grant execute on function public.businesses_for_review() to authenticated;
grant execute on function public.admin_update_business(uuid, text, text, text, text, text, text, date) to authenticated;
