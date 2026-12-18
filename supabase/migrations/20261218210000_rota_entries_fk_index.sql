-- Index the rota's employee link (Supabase advisor).
create index if not exists rota_entries_business_employee_idx on public.rota_entries(business_id, employee_id);
