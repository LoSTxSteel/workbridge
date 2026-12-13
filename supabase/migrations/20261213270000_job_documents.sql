-- Key documents on a job (RAMS, drawings, permits, photos). Managers and above upload and remove;
-- everyone working on the job can see them. Files live in a private storage bucket; the app hands out
-- short-lived links only after this table's rules say the person may see the document.
create table public.job_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  job_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  path text not null unique check (char_length(path) <= 500),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 4194304),
  content_type text check (char_length(content_type) <= 100),
  uploaded_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (business_id, job_id) references public.jobs(business_id, id) on delete cascade
);
create index on public.job_documents(job_id);
alter table public.job_documents enable row level security;
create policy "staff manage job documents" on public.job_documents for all to authenticated
  using (private.is_staff(business_id)) with check (private.is_staff(business_id));
create policy "team on the job read documents" on public.job_documents for select to authenticated
  using (exists (select 1 from public.job_assignments a where a.job_id = job_documents.job_id and a.employee_id = private.my_employee_id(job_documents.business_id)));
create policy "billing active to add" on public.job_documents as restrictive for insert to authenticated with check (private.can_change(business_id));
create policy "billing active to delete" on public.job_documents as restrictive for delete to authenticated using (private.can_change(business_id));
create trigger audit_job_documents after insert or update or delete on public.job_documents for each row execute function public.audit_row();

-- Private bucket: no direct access for logged-in users at all; the server uploads and signs links.
insert into storage.buckets (id, name, public, file_size_limit) values ('job-documents', 'job-documents', false, 4194304)
  on conflict (id) do nothing;
