-- Indexes for foreign keys the performance advisor flagged (faster joins and deletes as data grows).
create index if not exists job_documents_business_id_job_id_idx on public.job_documents (business_id, job_id);
create index if not exists job_documents_uploaded_by_idx on public.job_documents (uploaded_by);
create index if not exists job_vehicles_business_id_hire_id_idx on public.job_vehicles (business_id, hire_id);
create index if not exists job_vehicles_business_id_vehicle_id_idx on public.job_vehicles (business_id, vehicle_id);
create index if not exists kit_business_id_employee_id_idx on public.kit (business_id, employee_id);
create index if not exists kit_inspections_business_id_kit_id_idx on public.kit_inspections (business_id, kit_id);
create index if not exists leave_requests_business_id_employee_id_idx on public.leave_requests (business_id, employee_id);
create index if not exists leave_requests_decided_by_idx on public.leave_requests (decided_by);
