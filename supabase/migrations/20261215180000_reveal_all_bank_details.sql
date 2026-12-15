-- Staff pay page: owners, admins and managers see everyone's bank details in one go, after a fresh 2FA code.
-- Each worker's details are logged as viewed, so the worker still sees who looked.
create function public.reveal_all_bank_details(bid uuid)
returns table (employee_id uuid, account_name text, sort_code text, account_number text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if bid is null or coalesce(private.mfa_ok() and private.is_staff(bid), false) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  if private.code_checked() is not true then raise exception 'Enter your 6-digit code first' using errcode = '42501'; end if;
  perform private.log_bank(bid, b.employee_id, 'viewed') from public.employee_bank_details b where b.business_id = bid;
  return query select b.employee_id, b.account_name,
    extensions.pgp_sym_decrypt(b.sort_code, private.bank_key()),
    extensions.pgp_sym_decrypt(b.account_number, private.bank_key())
  from public.employee_bank_details b where b.business_id = bid;
end $$;
revoke all on function public.reveal_all_bank_details(uuid) from public, anon;
grant execute on function public.reveal_all_bank_details(uuid) to authenticated;
