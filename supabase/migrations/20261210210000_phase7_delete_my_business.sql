-- Owners can permanently delete their business and all its data (UK GDPR right to erasure).
-- They must type the business name exactly, so it can't happen by accident.
create or replace function public.delete_my_business(confirm_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare bid uuid;
begin
  select m.business_id into bid from public.members m join public.businesses b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.role = 'owner' and b.name = confirm_name
  limit 1;
  if bid is null then
    raise exception 'Only the owner can delete the business, and the name must match exactly.' using errcode = '42501';
  end if;
  -- Transactions first: their link to invoices can't be blanked while the business id is still required.
  delete from public.transactions where business_id = bid;
  delete from public.businesses where id = bid;  -- everything else is removed with it (on delete cascade)
end $$;
revoke execute on function public.delete_my_business(text) from public, anon;
grant execute on function public.delete_my_business(text) to authenticated;
