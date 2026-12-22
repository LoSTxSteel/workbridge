-- Supabase's checker flags these two views as "security definer". That is on purpose: staff can't read the
-- jobs or customers tables, and these views show them only the jobs they are assigned to (checked 22 Dec 2026:
-- an employee saw only their own job, and 0 rows from jobs and customers directly).
-- Switching them to security invoker would mean opening jobs and customers to every employee, which is worse.
-- Logged-out visitors have no reason to touch them, so take that access away.
revoke all on public.my_assigned_jobs, public.team_calendar_jobs from anon;
comment on view public.my_assigned_jobs is 'Security definer on purpose: a staff member''s own assigned jobs only. See migration 20261222171000.';
comment on view public.team_calendar_jobs is 'Security definer on purpose: a staff member''s own assigned jobs only. See migration 20261222171000.';
