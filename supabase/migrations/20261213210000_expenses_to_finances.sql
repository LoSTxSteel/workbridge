-- Approved expenses go into Finances as money out, so Finances and Reports show all spending.
-- Paid with the worker's own money: "not paid yet" (owed to them) until marked "paid back".
-- Rejected or back to submitted: removed again.
alter table public.expenses add column transaction_id uuid; -- plain id, kept in step by the trigger

-- Runs with owner rights because managers approve expenses but can't write Finances. So it never trusts a
-- transaction_id sent by the browser, and only ever touches rows of the expense's own business.
create function private.expense_to_finances() returns trigger language plpgsql security definer set search_path = '' as $$
declare tid uuid; cat text; st text;
begin
  if tg_op = 'INSERT' then new.transaction_id := null; elsif tg_op = 'UPDATE' then new.transaction_id := old.transaction_id; end if;
  if tg_op = 'DELETE' then
    delete from public.transactions where id = old.transaction_id and business_id = old.business_id;
    return old;
  end if;
  if new.status in ('approved', 'paid_back') then
    cat := case new.category when 'Fuel' then 'Fuel' when 'Materials' then 'Materials' when 'Vehicle repairs' then 'Vehicles' else 'Other costs' end;
    st := case when new.paid_with = 'own' and new.status = 'approved' then 'unpaid' else 'paid' end;
    if new.transaction_id is null then
      insert into public.transactions (business_id, date, direction, amount, category, description, status, job_id, supplier)
      values (new.business_id, new.date, 'out', new.amount, cat, left('Expense: ' || new.description, 500), st, new.job_id, new.supplier)
      returning id into tid;
      new.transaction_id := tid;
    else
      update public.transactions set date = new.date, amount = new.amount, category = cat, status = st, job_id = new.job_id,
        supplier = new.supplier, description = left('Expense: ' || new.description, 500)
      where id = new.transaction_id and business_id = new.business_id;
    end if;
  elsif new.transaction_id is not null then
    delete from public.transactions where id = new.transaction_id and business_id = new.business_id;
    new.transaction_id := null;
  end if;
  return new;
end $$;
create trigger expense_to_finances before insert or update on public.expenses for each row execute function private.expense_to_finances();
create trigger expense_to_finances_delete after delete on public.expenses for each row execute function private.expense_to_finances();

-- Existing approved / paid back expenses: add them now.
update public.expenses set status = status where status in ('approved', 'paid_back');
revoke all on function private.expense_to_finances() from public, anon, authenticated;
