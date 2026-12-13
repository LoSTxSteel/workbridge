-- Expenses no longer need approving: a team member's expense is recorded straight away ("approved"),
-- so it reaches Finances at once. If they used their own money, it shows as owed until a manager marks it paid back.
drop policy "employees add own expenses" on public.expenses;
drop policy "employees change own submitted expenses" on public.expenses;
drop policy "employees delete own submitted expenses" on public.expenses;
create policy "employees add own expenses" on public.expenses for insert to authenticated
  with check (employee_id = private.my_employee_id(business_id) and status = 'approved');
-- They can delete their own (a mistake) until it's been paid back. Changing amounts is left to managers.
create policy "employees delete own unpaid expenses" on public.expenses for delete to authenticated
  using (employee_id = private.my_employee_id(business_id) and status = 'approved');
alter table public.expenses alter column status set default 'approved';
