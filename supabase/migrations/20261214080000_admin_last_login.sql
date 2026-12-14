-- Admin list: when anyone in the business last logged in, and whether the owner agreed to marketing emails.
drop function public.businesses_for_review();
create function public.businesses_for_review()
returns table(id uuid, name text, status business_status, created_at timestamptz, reviewed_at timestamptz, owner_name text, owner_email text,
  owner_email_confirmed boolean, plan text, billing_status text, trial_ends_at timestamptz, email text, phone text, address text,
  company_number text, vat_number text, member_count integer, current_period_end timestamptz, last_login timestamptz, owner_marketing boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select b.id, b.name, b.status, b.created_at, b.reviewed_at, m.full_name, u.email::text, u.email_confirmed_at is not null,
           b.plan, b.billing_status, b.trial_ends_at, b.email, b.phone, b.address, b.company_number, b.vat_number,
           (select count(*)::int from public.members x where x.business_id = b.id), b.current_period_end,
           (select max(lu.last_sign_in_at) from public.members x join auth.users lu on lu.id = x.user_id where x.business_id = b.id),
           coalesce((u.raw_user_meta_data ->> 'marketing_opt_in')::boolean, false)
    from public.businesses b
    left join public.members m on m.business_id = b.id and m.role = 'owner'
    left join auth.users u on u.id = m.user_id
    order by (b.status = 'pending') desc, b.created_at desc;
end $$;
revoke all on function public.businesses_for_review() from public, anon;
grant execute on function public.businesses_for_review() to authenticated;

-- "Last seen": a full login doesn't happen often on a remembered device, so the app also notes use (at most every 6 hours).
alter table public.members add column last_seen_at timestamptz;
create function public.touch_last_seen() returns void language sql security definer set search_path = '' as $$
  update public.members set last_seen_at = now()
  where user_id = (select auth.uid()) and (last_seen_at is null or last_seen_at < now() - interval '6 hours');
$$;
revoke all on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;
