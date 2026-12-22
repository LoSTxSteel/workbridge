-- Health and safety: accident book, RAMS and site inductions with sign-off, toolbox talks.

-- ---------- Accident book ----------
-- Anyone in the business can report. Only owners and admins read the full book: injuries are health data (UK GDPR special category).
-- Reporters can read what they reported. No one can delete an entry; records are kept.
create table public.accidents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid,
  happened_at timestamptz not null,
  location text not null default '' check (char_length(location) <= 300),
  injured_name text not null check (char_length(injured_name) between 1 and 120),
  injured_is_worker boolean not null default true,
  what_happened text not null check (char_length(what_happened) between 1 and 4000),
  injury text not null default '' check (char_length(injury) <= 1000),
  first_aid text not null default '' check (char_length(first_aid) <= 1000),
  witnesses text not null default '' check (char_length(witnesses) <= 500),
  riddor text not null default 'unsure' check (riddor in ('no', 'unsure', 'specified', 'over_7_day', 'public_hospital', 'dangerous_occurrence')),
  riddor_reported_on date,
  reported_by uuid references auth.users(id) on delete set null default auth.uid(),
  reporter_name text not null default '' check (char_length(reporter_name) <= 120),
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete set null (job_id)
);
create index on public.accidents(business_id, happened_at desc);
alter table public.accidents enable row level security;

-- ---------- RAMS and site inductions: one current version per job ----------
create table public.safety_docs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  kind text not null check (kind in ('rams', 'induction')),
  title text not null check (char_length(title) between 1 and 200),
  sections jsonb not null default '[]' check (jsonb_typeof(sections) = 'array' and octet_length(sections::text) <= 40000),
  document_id uuid references public.job_documents(id) on delete set null,
  version int not null default 1,
  updated_at timestamptz not null default now(),
  unique (job_id, kind),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade
);
create index on public.safety_docs(business_id);
alter table public.safety_docs enable row level security;

-- Any change to what people signed makes it a new version, so everyone signs again.
create function private.bump_safety_version() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.title, new.sections, new.document_id) is distinct from (old.title, old.sections, old.document_id) then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
  end if;
  return new;
end $$;
create trigger bump_safety_version before update on public.safety_docs for each row execute function private.bump_safety_version();

create table public.safety_signoffs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  safety_doc_id uuid not null references public.safety_docs(id) on delete cascade,
  version int not null,
  employee_id uuid not null,
  signed_name text not null check (char_length(signed_name) between 2 and 120),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  signed_at timestamptz not null default now(),
  unique (safety_doc_id, version, employee_id),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);
create index on public.safety_signoffs(job_id);
alter table public.safety_signoffs enable row level security;

-- A sign-off is for the current version of a document on that job, by the logged-in person.
create function private.check_signoff() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.safety_docs d where d.id = new.safety_doc_id and d.job_id = new.job_id and d.business_id = new.business_id and d.version = new.version) then
    raise exception 'This has been updated since you opened it. Refresh and read it again.' using errcode = 'P0001';
  end if;
  new.user_id := (select auth.uid());
  new.signed_at := now();
  return new;
end $$;
create trigger check_signoff before insert on public.safety_signoffs for each row execute function private.check_signoff();

-- ---------- Toolbox talks ----------
create table public.toolbox_talks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid,
  topic text not null check (char_length(topic) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 4000),
  given_on date not null default current_date,
  given_by text not null default '' check (char_length(given_by) <= 120),
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete set null (job_id)
);
create index on public.toolbox_talks(business_id, given_on desc);
alter table public.toolbox_talks enable row level security;

create table public.toolbox_attendees (
  talk_id uuid not null references public.toolbox_talks(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  employee_id uuid not null,
  recorded_by uuid references auth.users(id) on delete set null default auth.uid(),
  primary key (talk_id, employee_id),
  foreign key (business_id, employee_id) references public.employees(business_id, id) on delete cascade
);
alter table public.toolbox_attendees enable row level security;

-- An attendee row must be in the same business as its talk.
create function private.check_attendee() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.toolbox_talks t where t.id = new.talk_id and t.business_id = new.business_id) then
    raise exception 'Talk not found.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger check_attendee before insert or update on public.toolbox_attendees for each row execute function private.check_attendee();

-- Who reported an accident comes from the login, never from the form.
create function private.stamp_accident_reporter() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null then
    new.reported_by := (select auth.uid());
    new.reporter_name := coalesce((select m.full_name from public.members m where m.business_id = new.business_id and m.user_id = (select auth.uid())), '');
  end if;
  return new;
end $$;
create trigger stamp_accident_reporter before insert on public.accidents for each row execute function private.stamp_accident_reporter();

-- ---------- Access rules ----------
create policy "admins read accidents" on public.accidents for select to authenticated using (private.is_admin(business_id));
create policy "admins update accidents" on public.accidents for update to authenticated using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "members report accidents" on public.accidents for insert to authenticated with check (private.is_member(business_id));
create policy "reporters read their own" on public.accidents for select to authenticated using (reported_by = (select auth.uid()) and private.is_member(business_id));

create policy "staff manage safety docs" on public.safety_docs for all to authenticated using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "team read safety docs" on public.safety_docs for select to authenticated using (private.on_job(business_id, job_id));

create policy "staff read signoffs" on public.safety_signoffs for select to authenticated using (private.is_staff(business_id));
create policy "staff remove signoffs" on public.safety_signoffs for delete to authenticated using (private.is_staff(business_id));
create policy "team read signoffs" on public.safety_signoffs for select to authenticated using (private.on_job(business_id, job_id));
create policy "team sign for themselves" on public.safety_signoffs for insert to authenticated
  with check (private.on_job(business_id, job_id) and employee_id = private.my_employee_id(business_id));

create policy "staff manage talks" on public.toolbox_talks for all to authenticated using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "attendees read their talks" on public.toolbox_talks for select to authenticated
  using (exists (select 1 from public.toolbox_attendees a where a.talk_id = toolbox_talks.id and a.employee_id = private.my_employee_id(business_id)));
create policy "staff manage attendees" on public.toolbox_attendees for all to authenticated using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "attendees read their own" on public.toolbox_attendees for select to authenticated using (employee_id = private.my_employee_id(business_id));

-- Same billing rule as everything else: a lapsed account is read-only.
do $$ declare t text; begin
  foreach t in array array['accidents', 'safety_docs', 'safety_signoffs', 'toolbox_talks', 'toolbox_attendees'] loop
    execute format('create policy "billing active to add" on public.%I as restrictive for insert to authenticated with check (private.can_change(business_id))', t);
    execute format('create policy "billing active to change" on public.%I as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id))', t);
    execute format('create policy "billing active to delete" on public.%I as restrictive for delete to authenticated using (private.can_change(business_id))', t);
    execute format('create trigger audit_%s after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;

-- ---------- RIDDOR deadlines on the dashboard and in the daily reminders ----------
-- The daily job copies these into notifications, which managers can also read, so no names or injury details here.
-- 10 days for specified injuries, injured members of the public and dangerous occurrences; 15 days for over-7-day injuries (HSE).
do $$ begin
  execute 'create or replace view public.due_items with (security_invoker = true) as '
    || rtrim(pg_get_viewdef('public.due_items'::regclass), '; ')
    || $v$ union all select a.business_id, 'riddor:' || a.id || ':' || (a.happened_at at time zone 'Europe/London')::date, 'Health and safety',
      'Report an accident to the HSE (RIDDOR)', 'Accident on ' || to_char(a.happened_at at time zone 'Europe/London', 'DD Mon YYYY'), '/safety#accident-' || a.id,
      (a.happened_at at time zone 'Europe/London')::date + case when a.riddor = 'over_7_day' then 15 else 10 end
    from public.accidents a where a.riddor in ('specified', 'over_7_day', 'public_hospital', 'dangerous_occurrence') and a.riddor_reported_on is null $v$;
end $$;
