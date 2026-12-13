-- Team members' calendar: only jobs they're working on. Managers and above see every job on their own calendar.
create or replace view public.team_calendar_jobs with (security_barrier) as
  select j.id, j.business_id, j.name, j.status, j.start_date, j.due_date, true as mine
  from public.jobs j
  where private.my_role(j.business_id) is not null
    and not j.archived
    and exists (select 1 from public.job_assignments a join public.employees e on e.id = a.employee_id
                where a.job_id = j.id and e.user_id = (select auth.uid()));
alter table public.jobs drop column team_can_see;
