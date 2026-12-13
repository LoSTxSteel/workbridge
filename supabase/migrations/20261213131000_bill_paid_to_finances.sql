-- When a bill is marked paid, add a matching "money out" row to Finances. Unpaid again (or deleted) removes it.
-- Plain id, no foreign key: the trigger keeps it in step (an FK "set null" would clash with the trigger).
alter table public.bills add column transaction_id uuid;

create function private.bill_to_finances() returns trigger language plpgsql set search_path = '' as $$
declare tid uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.transactions where id = old.transaction_id;
    return old;
  end if;
  if new.status = 'paid' then
    new.paid_date := coalesce(new.paid_date, current_date);
    if new.transaction_id is null then
      insert into public.transactions (business_id, date, direction, amount, category, description, status, job_id, supplier, reference)
      values (new.business_id, new.paid_date, 'out', new.amount, new.category, 'Bill from ' || new.supplier, 'paid', new.job_id, new.supplier, left(new.invoice_number, 100))
      returning id into tid;
      new.transaction_id := tid;
    else
      update public.transactions set date = new.paid_date, amount = new.amount, category = new.category, job_id = new.job_id,
        supplier = new.supplier, reference = left(new.invoice_number, 100)
      where id = new.transaction_id;
    end if;
  elsif new.transaction_id is not null then
    delete from public.transactions where id = new.transaction_id;
    new.transaction_id := null;
  end if;
  return new;
end $$;
create trigger bill_to_finances before insert or update on public.bills for each row execute function private.bill_to_finances();
create trigger bill_to_finances_delete after delete on public.bills for each row execute function private.bill_to_finances();
