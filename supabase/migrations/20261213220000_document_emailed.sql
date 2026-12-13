-- When a quote/invoice was last emailed to the customer, and to whom.
alter table public.documents add column emailed_at timestamptz, add column emailed_to text check (char_length(emailed_to) <= 254);
