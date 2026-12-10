-- Phase 4: vehicles, renewals, one central list of due dates, and scheduled notifications.
-- (Applied to the live database through Supabase; this file is the record of it.)

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  registration text not null check (char_length(registration) between 1 and 20),
  make_model text check (char_length(make_model) <= 100),
  mot_due date, insurance_due date, tax_due date, service_due date,
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);

create table public.renewals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  category text not null check (category in ('Business insurance', 'Equipment inspection', 'Licence or certificate', 'Contract', 'Other')),
  due_date date not null,
  provider text check (char_length(provider) <= 200),
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.reminder_settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  days_before int[] not null default '{30,14,7,3,1,0}' check (array_length(days_before, 1) between 1 and 10 and 0 <= all(days_before) and 365 >= all(days_before)),
  notify_overdue boolean not null default true
);

create table public.notifications (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  source_key text not null,     -- what it's about, including the due date
  stage int not null,           -- days before the due date this was sent; -1 = overdue
  category text not null,
  title text not null,
  detail text,
  href text not null check (href like '/%'),
  due_date date not null,
  created_at timestamptz not null default now(),
  read_at timestamptz, completed_at timestamptz, dismissed_at timestamptz,
  unique (business_id, source_key, stage)   -- never the same reminder twice
);
create index on public.notifications(business_id, created_at desc);
create index on public.vehicles(business_id);
create index on public.renewals(business_id, due_date);

alter table public.vehicles enable row level security;
alter table public.renewals enable row level security;
alter table public.reminder_settings enable row level security;
alter table public.notifications enable row level security;

create policy "staff manage vehicles" on public.vehicles for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "staff manage renewals" on public.renewals for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "staff read reminder settings" on public.reminder_settings for select to authenticated using (private.is_staff(business_id));
create policy "admins change reminder settings" on public.reminder_settings for all to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "staff read notifications" on public.notifications for select to authenticated using (private.is_staff(business_id));
create policy "staff update notifications" on public.notifications for update to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
revoke insert, delete, update on public.notifications from anon, authenticated;
grant update (read_at, completed_at, dismissed_at) on public.notifications to authenticated;

create trigger audit_vehicles after insert or update or delete on public.vehicles for each row execute function public.audit_row();
create trigger audit_renewals after insert or update or delete on public.renewals for each row execute function public.audit_row();

-- Every dated obligation in one place. security_invoker: each user only sees rows their role may see.
create view public.due_items with (security_invoker = true) as
  select business_id, 'hire:' || id || ':' || expected_return as source_key, 'Machinery hire' as category,
         machine || ' due back' as title, coalesce(supplier, '') as detail, '/machinery/' || id as href, expected_return as due_date
    from public.hires where actual_return is null and expected_return is not null
  union all
  select business_id, 'job:' || id || ':' || due_date, 'Job deadline', name || ' deadline', coalesce(site_address, ''), '/jobs/' || id, due_date
    from public.jobs where not archived and status in ('planned', 'in_progress', 'on_hold') and due_date is not null
  union all
  select business_id, 'tx:' || id || ':' || coalesce(due_date, date),
         case when direction = 'in' then 'Customer invoice' else 'Supplier payment' end,
         case when direction = 'in' then 'Customer payment due' else 'Supplier payment due' end,
         coalesce(description, category) || ' · £' || to_char(amount, 'FM999,999,990.00'), '/finances/' || id, coalesce(due_date, date)
    from public.transactions where status = 'unpaid'
  union all
  select c.business_id, 'cert:' || c.id || ':' || c.expires_on, case when c.kind = 'training' then 'Training' else 'Qualification' end,
         c.name || ' expires', e.full_name, '/employees/' || e.id, c.expires_on
    from public.employee_certificates c join public.employees e on e.id = c.employee_id and e.business_id = c.business_id
    where c.expires_on is not null and not e.archived and e.employment_status <> 'left'
  union all
  select business_id, 'mot:' || id || ':' || mot_due, 'Vehicle MOT', registration || ' MOT due', coalesce(make_model, ''), '/vehicles/' || id, mot_due
    from public.vehicles where not archived and mot_due is not null
  union all
  select business_id, 'insurance:' || id || ':' || insurance_due, 'Vehicle insurance', registration || ' insurance renewal', coalesce(make_model, ''), '/vehicles/' || id, insurance_due
    from public.vehicles where not archived and insurance_due is not null
  union all
  select business_id, 'tax:' || id || ':' || tax_due, 'Road tax', registration || ' road tax due', coalesce(make_model, ''), '/vehicles/' || id, tax_due
    from public.vehicles where not archived and tax_due is not null
  union all
  select business_id, 'service:' || id || ':' || service_due, 'Vehicle service', registration || ' service due', coalesce(make_model, ''), '/vehicles/' || id, service_due
    from public.vehicles where not archived and service_due is not null
  union all
  select business_id, 'renewal:' || id || ':' || due_date, category, name, coalesce(provider, ''), '/renewals/' || id, due_date
    from public.renewals where not archived;
grant select on public.due_items to authenticated;
revoke all on public.due_items from anon;

-- Creates today's notifications for every active business. Runs every morning, so reminders never
-- depend on someone opening the dashboard. Safe to run repeatedly: no duplicates.
create function public.generate_notifications(for_date date default (now() at time zone 'Europe/London')::date) returns int
language plpgsql security definer set search_path = '' as $$
declare made int;
begin
  insert into public.notifications (business_id, source_key, stage, category, title, detail, href, due_date)
  select d.business_id, d.source_key,
         case when d.due_date < for_date then -1 else d.due_date - for_date end,
         d.category,
         case when d.due_date < for_date then d.title || ' (overdue)' else d.title end,
         d.detail, d.href, d.due_date
  from public.due_items d
  join public.businesses b on b.id = d.business_id and b.status = 'active'
  left join public.reminder_settings s on s.business_id = d.business_id
  where ((d.due_date >= for_date and (d.due_date - for_date) = any(coalesce(s.days_before, '{30,14,7,3,1,0}')))
      or (d.due_date < for_date and coalesce(s.notify_overdue, true)))
    and not exists (select 1 from public.notifications n where n.business_id = d.business_id and n.source_key = d.source_key and n.completed_at is not null)
  on conflict (business_id, source_key, stage) do nothing;
  get diagnostics made = row_count;
  return made;
end $$;
revoke execute on function public.generate_notifications(date) from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('workbridge-daily-reminders', '5 6 * * *', $$select public.generate_notifications()$$);
