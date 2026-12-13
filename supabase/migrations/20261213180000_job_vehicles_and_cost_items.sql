-- Vehicles and plant on a job: a vehicle the business owns, or a machine it's currently hiring.
alter table public.hires add constraint hires_business_id_id_key unique (business_id, id);
create table public.job_vehicles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  vehicle_id uuid,
  hire_id uuid,
  created_at timestamptz not null default now(),
  check ((vehicle_id is null) <> (hire_id is null)),
  unique (job_id, vehicle_id),
  unique (job_id, hire_id),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade,
  foreign key (business_id, vehicle_id) references public.vehicles(business_id, id) on delete cascade,
  foreign key (business_id, hire_id) references public.hires(business_id, id) on delete cascade
);
create index on public.job_vehicles(business_id, job_id);
alter table public.job_vehicles enable row level security;
create policy "staff manage job vehicles" on public.job_vehicles for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "billing active to add" on public.job_vehicles as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to delete" on public.job_vehicles as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_job_vehicles after insert or update or delete on public.job_vehicles for each row execute function public.audit_row();
create trigger guard_locked_assignment before insert or delete on public.job_vehicles for each row execute function private.guard_locked_assignment();

-- When a job is marked completed, free up its people and vehicles.
create function private.release_completed_job() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from public.job_assignments where job_id = new.id;
  delete from public.job_vehicles where job_id = new.id;
  return null;
end $$;
create trigger release_completed_job after update of status on public.jobs for each row
  when (new.status = 'completed' and old.status is distinct from 'completed') execute function private.release_completed_job();

-- What was bought and how much, on costs.
alter table public.transactions
  add column quantity numeric(12,3) check (quantity > 0),
  add column unit text check (char_length(unit) <= 30);
