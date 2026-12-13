-- What a normal team member (employee login) can see and do. No money and no other people's details.

-- 1. Their own qualifications and training (for their reminders).
create policy "employees read own certificates" on public.employee_certificates for select to authenticated
  using (employee_id = private.my_employee_id(business_id));

-- 2. Their own expenses: add, change or delete while still "submitted". Approving stays with managers.
create policy "employees read own expenses" on public.expenses for select to authenticated
  using (employee_id = private.my_employee_id(business_id));
create policy "employees add own expenses" on public.expenses for insert to authenticated
  with check (employee_id = private.my_employee_id(business_id) and status = 'submitted');
create policy "employees change own submitted expenses" on public.expenses for update to authenticated
  using (employee_id = private.my_employee_id(business_id) and status = 'submitted')
  with check (employee_id = private.my_employee_id(business_id) and status = 'submitted');
create policy "employees delete own submitted expenses" on public.expenses for delete to authenticated
  using (employee_id = private.my_employee_id(business_id) and status = 'submitted');

-- 3. Calendar: their own jobs, plus jobs a manager has ticked "show to the whole team". Dates and names only.
alter table public.jobs add column team_can_see boolean not null default false;
create view public.team_calendar_jobs with (security_barrier) as
  select j.id, j.business_id, j.name, j.status, j.start_date, j.due_date,
         exists (select 1 from public.job_assignments a join public.employees e on e.id = a.employee_id
                 where a.job_id = j.id and e.user_id = (select auth.uid())) as mine
  from public.jobs j
  where private.my_role(j.business_id) is not null
    and not j.archived
    and (j.team_can_see or exists (select 1 from public.job_assignments a join public.employees e on e.id = a.employee_id
                                   where a.job_id = j.id and e.user_id = (select auth.uid())));
revoke all on public.team_calendar_jobs from anon, public;
grant select on public.team_calendar_jobs to authenticated;
