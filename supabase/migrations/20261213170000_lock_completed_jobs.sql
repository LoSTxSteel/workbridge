-- Completed jobs are locked. Still allowed: marking the customer paid, archiving, money received,
-- received invoices (late supplier bills), expenses and hire returns. Only the owner can reopen or delete.
-- Not blocked: server-side work (no logged-in user) and changes made by other triggers or cascades
-- (pg_trigger_depth() > 1), e.g. a paid received invoice or deleting a whole business.
create function private.job_locked(jid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jobs where id = jid and status = 'completed')
$$;

create function private.guard_completed_job() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status <> 'completed' or (select auth.uid()) is null or pg_trigger_depth() > 1 then return coalesce(new, old); end if;
  if tg_op = 'DELETE' or new.status <> 'completed' then
    if private.my_role(old.business_id) = 'owner' then return coalesce(new, old); end if;
    raise exception 'This job is completed and locked. Only the business owner can reopen or delete it.' using errcode = 'P0001';
  end if;
  if (to_jsonb(new) - 'customer_paid_on' - 'archived') is distinct from (to_jsonb(old) - 'customer_paid_on' - 'archived') then
    raise exception 'This job is completed and locked, so its details can''t be changed. The owner can reopen it.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_completed_job before update or delete on public.jobs for each row execute function private.guard_completed_job();

-- Team on a completed job.
create function private.guard_locked_assignment() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is not null and pg_trigger_depth() = 1 and private.job_locked(coalesce(new.job_id, old.job_id)) then
    raise exception 'This job is completed and locked, so its team can''t be changed.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger guard_locked_assignment before insert or delete on public.job_assignments for each row execute function private.guard_locked_assignment();

-- Costs (money out) on a completed job. Rows made by a paid received invoice come from a trigger, so they're let through.
create function private.guard_locked_costs() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or pg_trigger_depth() > 1 then return coalesce(new, old); end if;
  if (tg_op <> 'INSERT' and old.direction = 'out' and private.job_locked(old.job_id))
     or (tg_op <> 'DELETE' and new.direction = 'out' and private.job_locked(new.job_id)) then
    raise exception 'This job is completed and locked, so its costs can''t be changed.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger guard_locked_costs before insert or update or delete on public.transactions for each row execute function private.guard_locked_costs();

-- Deleting the whole business clears money rows first; let that through the lock.
create or replace function public.delete_my_business(confirm_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare bid uuid;
begin
  select m.business_id into bid from public.members m join public.businesses b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.role = 'owner' and b.name = confirm_name
  limit 1;
  if bid is null then
    raise exception 'Only the owner can delete the business, and the name must match exactly.' using errcode = '42501';
  end if;
  perform set_config('app.deleting_business', '1', true);
  -- Transactions first: their link to invoices can't be blanked while the business id is still required.
  delete from public.transactions where business_id = bid;
  delete from public.businesses where id = bid;  -- everything else is removed with it (on delete cascade)
end $$;

create or replace function private.guard_locked_costs() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select auth.uid()) is null or pg_trigger_depth() > 1 or current_setting('app.deleting_business', true) = '1' then return coalesce(new, old); end if;
  if (tg_op <> 'INSERT' and old.direction = 'out' and private.job_locked(old.job_id))
     or (tg_op <> 'DELETE' and new.direction = 'out' and private.job_locked(new.job_id)) then
    raise exception 'This job is completed and locked, so its costs can''t be changed.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
