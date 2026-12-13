-- Server-only tables: RLS on, no policies, so only the service role (server) can read/write.
create table public.invite_sends (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  sent_at timestamptz not null default now()
);
alter table public.invite_sends enable row level security;

create table public.mfa_backup_codes (
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  primary key (user_id, code_hash)
);
alter table public.mfa_backup_codes enable row level security;
revoke all on public.invite_sends, public.mfa_backup_codes from anon, authenticated;
