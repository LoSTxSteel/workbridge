-- Referrals: "give a month, get a month". Each firm has a code for its sign-up link. When a firm that signed up
-- with a code makes its first payment, both firms get a month's subscription off (once per referred firm).
alter table public.businesses add column referral_code text not null unique default substr(md5(gen_random_uuid()::text), 1, 8) check (referral_code ~ '^[a-z0-9]{8}$');
alter table public.businesses add column referred_by uuid references public.businesses(id) on delete set null check (referred_by <> id);

-- One reward per referred firm. Written only by the server (payment webhook), so no access rules for users.
create table public.referral_rewards (
  referred_business uuid primary key references public.businesses(id) on delete cascade,
  referrer uuid references public.businesses(id) on delete set null,
  rewarded_at timestamptz not null default now()
);
alter table public.referral_rewards enable row level security;
