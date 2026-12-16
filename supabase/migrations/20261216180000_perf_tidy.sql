-- Database health advice (Supabase advisors): index the new tables' foreign keys, and stop one policy re-checking the login per row.
create index if not exists bank_access_log_business_employee_idx on public.bank_access_log(business_id, employee_id);
create index if not exists bank_access_log_by_user_idx on public.bank_access_log(by_user);
create index if not exists certificate_emails_sent_by_idx on public.certificate_emails(sent_by);
create index if not exists certificate_links_created_by_idx on public.certificate_links(created_by);
create index if not exists employee_bank_details_business_employee_idx on public.employee_bank_details(business_id, employee_id);
create index if not exists employee_bank_details_updated_by_idx on public.employee_bank_details(updated_by);
create index if not exists pay_records_business_employee_idx on public.pay_records(business_id, employee_id);
create index if not exists pay_records_created_by_idx on public.pay_records(created_by);
create index if not exists plant_certificates_business_plant_idx on public.plant_certificates(business_id, plant_id);
create index if not exists plant_certificates_uploaded_by_idx on public.plant_certificates(uploaded_by);
drop policy "staff log and read sent certificates" on public.certificate_emails;
create policy "staff log and read sent certificates" on public.certificate_emails for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id) and sent_by = (select auth.uid()));
