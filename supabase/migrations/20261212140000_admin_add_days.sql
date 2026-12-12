-- Admin panel: give a business extra free days.
-- Paying: pushes their next payment date back (the website then tells Stripe). Everyone else: extends their free trial.
create function public.admin_add_days(bid uuid, days int)
returns table(subscription_id text, new_end timestamptz)
language plpgsql security definer set search_path = '' as $$
declare b public.businesses;
begin
  if not private.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if days is null or days < 1 or days > 365 then raise exception 'Days must be between 1 and 365'; end if;
  select * into b from public.businesses where id = bid for update;
  if not found then raise exception 'business not found'; end if;
  if b.stripe_subscription_id is not null and b.billing_status in ('active', 'past_due') then
    new_end := greatest(coalesce(b.current_period_end, now()), now()) + make_interval(days => days);
    update public.businesses set current_period_end = new_end where id = bid;
    subscription_id := b.stripe_subscription_id;
  else
    new_end := greatest(coalesce(b.trial_ends_at, now()), now()) + make_interval(days => days);
    update public.businesses set trial_ends_at = new_end,
      billing_status = case when b.billing_status = 'comped' then 'comped' else 'trialing' end where id = bid;
    subscription_id := null;
  end if;
  return next;
end $$;
revoke all on function public.admin_add_days(uuid, int) from public, anon;
grant execute on function public.admin_add_days(uuid, int) to authenticated;
