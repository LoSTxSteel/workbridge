-- Logged-out visitors (anon) never read tables directly: take away their table rights.
-- RLS already blocked them; this is a second lock on the same door.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
-- TRUNCATE ignores RLS, so nobody outside the server should have it.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;

-- Who was put on which job, and invoice/quote line changes, now go in the audit log too.
create trigger audit_job_assignments after insert or delete or update on public.job_assignments for each row execute function audit_row();
create trigger audit_document_lines after insert or delete or update on public.document_lines for each row execute function audit_row();
