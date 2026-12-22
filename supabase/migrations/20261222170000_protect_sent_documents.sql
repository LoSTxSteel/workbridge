-- Sent quotes and invoices can't be deleted: HMRC expects an unbroken run of invoice numbers.
-- Void them instead. Only drafts can be deleted (the website already only offers delete on drafts).
drop policy "admins manage documents" on public.documents;
create policy "admins read documents" on public.documents for select to authenticated using (private.is_admin(business_id));
create policy "admins add documents" on public.documents for insert to authenticated with check (private.is_admin(business_id));
create policy "admins change documents" on public.documents for update to authenticated
  using (private.is_admin(business_id)) with check (private.is_admin(business_id));
create policy "admins delete draft documents" on public.documents for delete to authenticated
  using (private.is_admin(business_id) and status = 'draft');

-- Without this, a sent invoice could be set back to draft and then edited or deleted.
create function private.no_back_to_draft() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'draft' and old.status <> 'draft' then
    raise exception 'A sent quote or invoice can''t go back to draft. Void it instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger no_back_to_draft before update of status on public.documents for each row execute function private.no_back_to_draft();
