-- Staff rota: where each person is each day (a job, or a place like "Yard" or "Training").
-- Owners, admins and managers set it. Workers see their own row, or the whole team if a manager allows it.
-- Days with nothing set fill in from approved leave, then from the jobs the person is assigned to (Mon-Fri).

create table public.rota_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  day date not null,
  job_id uuid,
  place text check (char_length(place) between 1 and 60),
  note text check (char_length(note) <= 200),
  updated_by uuid references auth.users(id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (employee_id, day),
  check (job_id is not null or place is not null),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade,
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade
);
create index on public.rota_entries(business_id, day);
create index on public.rota_entries(business_id, job_id);
create index on public.rota_entries(updated_by);

create table public.rota_settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  team_visible boolean not null default false -- false: workers see only their own row
);

alter table public.rota_entries enable row level security;
alter table public.rota_settings enable row level security;
-- Reading goes through rota_week() below (it needs names a worker can't otherwise read). Direct access is staff only.
create policy "staff manage rota" on public.rota_entries for all to authenticated
  using ((select private.mfa_ok()) and (select private.is_staff(business_id))) with check ((select private.mfa_ok()) and (select private.is_staff(business_id)));
create policy "billing active to add" on public.rota_entries as restrictive for insert to authenticated with check ((select private.can_change(business_id)));
create policy "billing active to change" on public.rota_entries as restrictive for update to authenticated using ((select private.can_change(business_id))) with check ((select private.can_change(business_id)));
create policy "billing active to delete" on public.rota_entries as restrictive for delete to authenticated using ((select private.can_change(business_id)));
create policy "staff manage rota settings" on public.rota_settings for all to authenticated
  using ((select private.mfa_ok()) and (select private.is_staff(business_id))) with check ((select private.mfa_ok()) and (select private.is_staff(business_id)));
create policy "billing active to change settings" on public.rota_settings as restrictive for insert to authenticated with check ((select private.can_change(business_id)));
create policy "billing active to update settings" on public.rota_settings as restrictive for update to authenticated using ((select private.can_change(business_id))) with check ((select private.can_change(business_id)));
create trigger audit_rota_entries after insert or update or delete on public.rota_entries for each row execute function public.audit_row();
create trigger audit_rota_settings after insert or update or delete on public.rota_settings for each row execute function public.audit_row();
revoke all on public.rota_entries, public.rota_settings from anon;
grant select, insert, update, delete on public.rota_entries, public.rota_settings to authenticated;

-- One week of the rota for the caller's business: one row per person per day.
create function public.rota_week(week_start date)
returns table (employee_id uuid, full_name text, day date, kind text, job_id uuid, label text, note text)
language plpgsql stable security definer set search_path = '' as $$
declare
  bid uuid := (select m.business_id from public.members m where m.user_id = (select auth.uid()) order by m.created_at limit 1);
  staff boolean;
  me uuid;
  everyone boolean;
begin
  if bid is null or private.my_role(bid) is null or coalesce(private.mfa_ok(), false) is not true then raise exception 'Not allowed' using errcode = '42501'; end if;
  staff := coalesce(private.is_staff(bid), false);
  me := private.my_employee_id(bid);
  everyone := staff or coalesce((select s.team_visible from public.rota_settings s where s.business_id = bid), false);
  return query
  select e.id, e.full_name, d.day::date,
    case when r.id is not null then (case when r.job_id is not null then 'job' else 'place' end)
         when l.id is not null then 'leave'
         when a.job_id is not null then 'auto'
         else 'none' end,
    coalesce(r.job_id, a.job_id),
    coalesce(rj.name, r.place,
             case when l.id is null then null when l.kind = 'holiday' then 'Holiday' when l.kind = 'sick' then 'Off sick' when l.kind = 'unpaid' then 'Unpaid leave' else 'Leave' end,
             a.name),
    r.note
  from public.employees e
  cross join generate_series(week_start, week_start + 6, interval '1 day') as d(day)
  left join public.rota_entries r on r.employee_id = e.id and r.day = d.day::date
  left join public.jobs rj on rj.id = r.job_id and rj.business_id = bid
  left join lateral (
    select lr.id, lr.kind from public.leave_requests lr
    where lr.employee_id = e.id and lr.status = 'approved' and d.day::date between lr.start_date and lr.end_date limit 1
  ) l on r.id is null
  left join lateral (
    select j.id as job_id, j.name from public.job_assignments ja join public.jobs j on j.id = ja.job_id and j.business_id = bid
    where ja.employee_id = e.id and j.status in ('planned', 'in_progress') and not j.archived
      and j.start_date is not null and d.day::date between j.start_date and coalesce(j.due_date, j.start_date)
      and extract(isodow from d.day) <= 5
    order by j.start_date desc limit 1
  ) a on r.id is null and l.id is null
  where e.business_id = bid and not e.archived and e.employment_status is distinct from 'left'
    and (everyone or e.id = me)
  order by e.full_name, d.day;
end $$;
revoke all on function public.rota_week(date) from public, anon;
grant execute on function public.rota_week(date) to authenticated;
