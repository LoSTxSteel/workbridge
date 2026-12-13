-- Wages and Accommodation as cost categories (received invoices use the same list).
alter table public.bills drop constraint bills_category_check;
alter table public.bills add constraint bills_category_check check (category in ('Materials','Wages','Labour','Subcontractors','Fuel','Accommodation','Machinery hire','Vehicles','Insurance','Other costs'));
