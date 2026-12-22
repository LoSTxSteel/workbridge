-- RIDDOR reminders open the Accident book tab, now that Health & safety has tabs.
do $$ begin
  execute 'create or replace view public.due_items with (security_invoker = true) as '
    || replace(rtrim(pg_get_viewdef('public.due_items'::regclass), '; '), '''/safety#accident-''', '''/safety?tab=accidents#accident-''');
end $$;
