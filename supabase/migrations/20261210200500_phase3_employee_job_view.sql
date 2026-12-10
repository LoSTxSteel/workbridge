-- Employees must not see job values. Instead of reading the jobs table, they get a view of their
-- assigned jobs with no money columns.
drop policy "employees read assigned jobs" on public.jobs;

create view public.my_assigned_jobs with (security_barrier) as
  select j.id, j.business_id, j.name, j.site_address, j.description, j.start_date, j.due_date, j.status, c.company_name as customer_name
  from public.jobs j
  join public.job_assignments a on a.job_id = j.id
  join public.employees e on e.id = a.employee_id and e.business_id = j.business_id
  left join public.customers c on c.id = j.customer_id and c.business_id = j.business_id
  where e.user_id = (select auth.uid())
    and private.my_role(j.business_id) is not null
    and not j.archived;

revoke all on public.my_assigned_jobs from anon, public;
grant select on public.my_assigned_jobs to authenticated;
