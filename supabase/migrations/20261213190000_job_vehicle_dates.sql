-- Remember when a vehicle/machine went on and off a job, so hire days on the job can be costed.
-- Taking it off (or completing the job) now sets off_job_on instead of deleting the row.
alter table public.job_vehicles add column on_job_from date not null default current_date, add column off_job_on date;
update public.job_vehicles set on_job_from = created_at::date;
alter table public.job_vehicles drop constraint job_vehicles_job_id_vehicle_id_key, drop constraint job_vehicles_job_id_hire_id_key;
create unique index job_vehicles_one_live_vehicle on public.job_vehicles(job_id, vehicle_id) where off_job_on is null;
create unique index job_vehicles_one_live_hire on public.job_vehicles(job_id, hire_id) where off_job_on is null;
alter table public.job_vehicles add constraint job_vehicles_dates check (off_job_on is null or off_job_on >= on_job_from);
create policy "billing active to change" on public.job_vehicles as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));

drop trigger guard_locked_assignment on public.job_vehicles;
create trigger guard_locked_assignment before insert or update or delete on public.job_vehicles for each row execute function private.guard_locked_assignment();

create or replace function private.release_completed_job() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from public.job_assignments where job_id = new.id;
  update public.job_vehicles set off_job_on = greatest(on_job_from, current_date) where job_id = new.id and off_job_on is null;
  return null;
end $$;
