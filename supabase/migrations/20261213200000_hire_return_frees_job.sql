-- When a hired machine goes back, take it off any job it's on (on the return date).
create function private.hire_returned() returns trigger language plpgsql set search_path = '' as $$
begin
  update public.job_vehicles set off_job_on = greatest(on_job_from, new.actual_return)
    where hire_id = new.id and off_job_on is null;
  return null;
end $$;
create trigger hire_returned after update of actual_return on public.hires for each row
  when (new.actual_return is not null and old.actual_return is null) execute function private.hire_returned();
