-- Site diary: a dated note per job (weather, who was on site, delays, what got done), with photos.
-- Managers and above manage every entry. People working on the job read the diary and add their own entries and photos.
-- Allowed on completed jobs too, so finish photos can go on after the job is marked done.
create table public.job_diary (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  day date not null default current_date,
  note text not null check (char_length(note) between 1 and 4000),
  written_by uuid references auth.users(id) on delete set null default auth.uid(),
  author_name text not null default '' check (char_length(author_name) <= 120),
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade
);
create index on public.job_diary(job_id, day desc);
create index on public.job_diary(business_id);
alter table public.job_diary enable row level security;

-- Who wrote it comes from the login, never from the form.
create function private.stamp_diary_author() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null then
    new.written_by := (select auth.uid());
    new.author_name := coalesce((select m.full_name from public.members m where m.business_id = new.business_id and m.user_id = (select auth.uid())), '');
  end if;
  return new;
end $$;
create trigger stamp_diary_author before insert on public.job_diary for each row execute function private.stamp_diary_author();

-- On this job's team (the logged-in user's employee record is assigned to it).
create function private.on_job(bid uuid, jid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.job_assignments a where a.job_id = jid and a.business_id = bid and a.employee_id = private.my_employee_id(bid))
$$;
revoke all on function private.on_job(uuid, uuid) from public, anon;
grant execute on function private.on_job(uuid, uuid) to authenticated;

create policy "staff manage diary" on public.job_diary for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "team read diary" on public.job_diary for select to authenticated using (private.on_job(business_id, job_id));
create policy "team add diary" on public.job_diary for insert to authenticated with check (private.on_job(business_id, job_id));
create policy "billing active to add" on public.job_diary as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.job_diary as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.job_diary as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_job_diary after insert or update or delete on public.job_diary for each row execute function public.audit_row();

-- Photos on a diary entry are job documents with the entry's id, so they also show under Documents.
alter table public.job_documents add column diary_id uuid references public.job_diary(id) on delete cascade;
create index on public.job_documents(diary_id);

-- The team can add photos to the job (their own uploads only).
create policy "team add documents" on public.job_documents for insert to authenticated
  with check (private.on_job(business_id, job_id) and uploaded_by = (select auth.uid()));

-- A photo's entry must belong to the same job.
create function private.check_diary_job() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.diary_id is not null and not exists (select 1 from public.job_diary d where d.id = new.diary_id and d.job_id = new.job_id) then
    raise exception 'That diary entry belongs to another job.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger check_diary_job before insert or update on public.job_documents for each row execute function private.check_diary_job();
