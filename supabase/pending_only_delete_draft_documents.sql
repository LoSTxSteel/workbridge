-- WAITING FOR APPROVAL: stops sent quotes/invoices being deleted at the database level
-- (the website already only offers delete on drafts). Run in the Supabase SQL editor, or ask Claude to apply it.
drop policy "admins manage documents" on public.documents;
create policy "admins read documents" on public.documents for select to authenticated using (private.is_admin(business_id));
create policy "admins add documents" on public.documents for insert to authenticated with check (private.is_admin(business_id));
create policy "admins change documents" on public.documents for update to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "admins delete draft documents" on public.documents for delete to authenticated
  using (private.is_admin(business_id) and status = 'draft');
