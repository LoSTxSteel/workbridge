-- Owned plant certificates are either test certificates or inspection certificates (e.g. LOLER thorough examination reports).
alter table public.plant_certificates add column kind text not null default 'test' check (kind in ('test', 'inspection'));
