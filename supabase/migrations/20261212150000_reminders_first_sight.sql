-- Reminders: anything newly inside the reminder window is flagged straight away, not only on the next milestone day.
create or replace function public.generate_notifications(for_date date default ((now() at time zone 'Europe/London'))::date)
returns integer language plpgsql security definer set search_path = '' as $$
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
      or (d.due_date >= for_date
          and (d.due_date - for_date) <= (select max(x) from unnest(coalesce(s.days_before, '{30,14,7,3,1,0}')) x)
          and not exists (select 1 from public.notifications n where n.business_id = d.business_id and n.source_key = d.source_key))
      or (d.due_date < for_date and coalesce(s.notify_overdue, true)))
    and not exists (select 1 from public.notifications n where n.business_id = d.business_id and n.source_key = d.source_key and n.completed_at is not null)
  on conflict (business_id, source_key, stage) do nothing;
  get diagnostics made = row_count;
  return made;
end $$;
revoke execute on function public.generate_notifications(date) from public, anon, authenticated;
