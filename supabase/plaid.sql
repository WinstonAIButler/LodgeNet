-- LodgeNet bank connections (Plaid) for the Treasury tab.
-- Paste into the Supabase SQL editor and Run, after schema.sql. Safe to run again.
--
-- api/plaid.js keeps each connected bank's Plaid access token here. Row Level Security is on and there are no policies,
-- and anon/authenticated have no grants, so nobody can read this table from the site; only the server (service role) can.
-- Deleting a lodge deletes its bank connections with it. (Remove the item at Plaid first with Disconnect if you can.)

create table if not exists public.lodge_bank_items(
  id uuid primary key default gen_random_uuid(),
  lodge_id uuid not null references public.lodges(id) on delete cascade,
  item_id text not null unique,
  access_token text not null,
  institution text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists lodge_bank_items_lodge on public.lodge_bank_items(lodge_id);
alter table public.lodge_bank_items enable row level security;
revoke all on public.lodge_bank_items from anon, authenticated;
