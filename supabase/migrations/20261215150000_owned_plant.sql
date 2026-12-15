-- Owned plant (machines the firm owns, next to Plant hire), with test certificates (LOLER, PUWER, service).
-- Same rules as vehicles: owners, admins and managers manage; nothing changes while billing is off or in the demo.
create table public.plant (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  plant_type text check (plant_type in ('Excavator','Dumper','Roller','Telehandler','Access platform','Lifting equipment','Attachment','Small plant','Other')),
  make_model text check (char_length(make_model) <= 100),
  serial_number text check (char_length(serial_number) <= 100),
  fleet_number text check (char_length(fleet_number) <= 50),
  exam_due date,      -- next thorough examination (LOLER) or inspection
  service_due date,
  notes text check (char_length(notes) <= 5000),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);
create index on public.plant(business_id);
alter table public.plant enable row level security;
create policy "staff manage plant" on public.plant for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "billing active to add" on public.plant as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.plant as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.plant as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_plant after insert or update or delete on public.plant for each row execute function public.audit_row();

-- Certificate files live in the private job-documents bucket under <business>/plant/<plant>/; the server signs short links.
create table public.plant_certificates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  plant_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  path text not null unique check (char_length(path) <= 500),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 4194304),
  content_type text check (char_length(content_type) <= 100),
  expires_on date,
  uploaded_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (business_id, plant_id) references public.plant(business_id, id) on delete cascade
);
create index on public.plant_certificates(plant_id);
create index on public.plant_certificates(business_id);
alter table public.plant_certificates enable row level security;
create policy "staff manage plant certificates" on public.plant_certificates for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "billing active to add" on public.plant_certificates as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to change" on public.plant_certificates as restrictive for update to authenticated using (private.can_change(business_id)) with check (private.can_change(business_id));
create policy "billing active to delete" on public.plant_certificates as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_plant_certificates after insert or update or delete on public.plant_certificates for each row execute function public.audit_row();

-- Every certificate emailed out is logged; the app allows 30 a day per firm so it can't be used to send spam.
create table public.certificate_emails (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  certificate_id uuid references public.plant_certificates(id) on delete set null,
  sent_to text not null check (char_length(sent_to) <= 254),
  sent_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.certificate_emails(business_id, created_at);
create index on public.certificate_emails(certificate_id);
alter table public.certificate_emails enable row level security;
create policy "staff log and read sent certificates" on public.certificate_emails for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id) and sent_by = auth.uid());
create policy "billing active to send" on public.certificate_emails as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "no edits to the log" on public.certificate_emails as restrictive for update to authenticated using (false);
create policy "no deletes from the log" on public.certificate_emails as restrictive for delete to authenticated using (false);
create trigger audit_certificate_emails after insert or update or delete on public.certificate_emails for each row execute function public.audit_row();

revoke all on public.plant, public.plant_certificates, public.certificate_emails from anon;
grant select, insert, update, delete on public.plant, public.plant_certificates to authenticated;
grant select, insert on public.certificate_emails to authenticated;

-- Reminders: thorough examination, service and certificate expiry dates on owned plant.
-- Also renames the hire reminders' category to match "Plant hire".
do $$
declare v text := rtrim(pg_get_viewdef('public.due_items'::regclass), '; ');
begin
  v := replace(v, '''Machinery hire''::text', '''Plant hire''::text');
  execute 'create or replace view public.due_items with (security_invoker = true) as ' || v || $q$
UNION ALL
 SELECT plant.business_id, ('plantexam:' || plant.id || ':') || plant.exam_due, 'Plant inspection'::text,
    plant.name || ' thorough examination due', coalesce(plant.make_model, '') || coalesce(' · ' || plant.serial_number, ''),
    '/plant/' || plant.id, plant.exam_due
   FROM public.plant
  WHERE NOT plant.archived AND plant.exam_due IS NOT NULL
UNION ALL
 SELECT plant.business_id, ('plantservice:' || plant.id || ':') || plant.service_due, 'Plant service'::text,
    plant.name || ' service due', coalesce(plant.make_model, '') || coalesce(' · ' || plant.serial_number, ''),
    '/plant/' || plant.id, plant.service_due
   FROM public.plant
  WHERE NOT plant.archived AND plant.service_due IS NOT NULL
UNION ALL
 SELECT c.business_id, ('plantcert:' || c.id || ':') || c.expires_on, 'Plant certificate'::text,
    c.name || ' expires', p.name, '/plant/' || p.id, c.expires_on
   FROM public.plant_certificates c
     JOIN public.plant p ON p.id = c.plant_id AND p.business_id = c.business_id
  WHERE c.expires_on IS NOT NULL AND NOT p.archived$q$;
end $$;
update public.notifications set category = 'Plant hire' where category = 'Machinery hire';
