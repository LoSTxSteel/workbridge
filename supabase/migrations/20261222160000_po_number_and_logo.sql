-- Customer purchase order number on quotes and invoices; main contractors won't pay an invoice without it.
alter table public.documents add column po_number text check (char_length(po_number) <= 50);
grant update (po_number) on public.documents to authenticated;

-- Business logo for quotes and invoices, stored in the private job-documents bucket under <business>/logo/.
alter table public.businesses add column logo_path text check (char_length(logo_path) <= 300);
grant update (logo_path) on public.businesses to authenticated;
