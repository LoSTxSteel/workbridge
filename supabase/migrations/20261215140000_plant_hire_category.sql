-- Rename the "Machinery hire" cost category to "Plant hire" (the UK trade term).
-- The check keeps the old name too, so a form opened before the deploy can still save.
alter table public.bills drop constraint bills_category_check;
alter table public.bills add constraint bills_category_check check (category in
  ('Materials','Wages','Labour','Subcontractors','Fuel','Accommodation','Plant hire','Machinery hire','Vehicles','Insurance','Other costs'));

update public.transactions set category = 'Plant hire' where category = 'Machinery hire';
update public.bills set category = 'Plant hire' where category = 'Machinery hire';
update public.notifications set category = 'Plant hire' where category = 'Machinery hire';

-- The demo seed writes the category too.
do $$ begin
  execute replace(pg_get_functiondef('private.seed_demo'::regproc), 'Machinery hire', 'Plant hire');
end $$;
