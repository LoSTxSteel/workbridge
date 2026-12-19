-- Kit items get certificates too (same table, viewer, links and email log as owned plant).
-- Each certificate belongs to exactly one machine or one kit item.
alter table public.plant_certificates alter column plant_id drop not null;
alter table public.plant_certificates add column kit_id uuid;
alter table public.plant_certificates add constraint plant_certificates_business_id_kit_id_fkey foreign key (business_id, kit_id) references public.kit(business_id, id) on delete cascade;
alter table public.plant_certificates add constraint plant_certificates_one_owner check (num_nonnulls(plant_id, kit_id) = 1);
create index plant_certificates_business_kit_idx on public.plant_certificates(business_id, kit_id);
