-- LodgeNet card payments through Stripe Connect: each lodge or club can have its own Stripe Express account under
-- LodgeNet's Stripe platform, so card payments on its website go straight to its own bank.
-- Paste into the Supabase SQL editor and Run, after schema.sql. Safe to run again.
--
-- api/connect.js (officers) and api/pay.js (the public pay page) read and write this table with the service role.
-- Row Level Security is on with no policies and no grants for anon/authenticated, so the site itself can't read it.
-- Deleting a lodge deletes the row; the Stripe account stays at Stripe and can be found by its metadata.lodge_id.

create table if not exists public.lodge_stripe(
  lodge_id uuid primary key references public.lodges(id) on delete cascade,
  account_id text not null unique,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  details_submitted boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lodge_stripe enable row level security;
revoke all on public.lodge_stripe from anon, authenticated;
