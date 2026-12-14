-- LodgeNet Email tab (assets/email.js, server api/mail.js).
-- Paste into the Supabase SQL editor and Run, after schema.sql. Safe to run again.
--
-- Row Level Security is on with no policies, and anon/authenticated have no grants: only the server (service role)
-- reads or writes these tables. The browser never sees a mailbox token.

-- a lodge's connected Gmail or Outlook mailboxes. token is the OAuth refresh token, encrypted by api/mail.js (AES-256-GCM).
-- day/sent count today's sends, so a mailbox stays under its provider's daily limit.
create table if not exists public.lodge_mail_accounts(
  id uuid primary key default gen_random_uuid(),
  lodge_id uuid not null references public.lodges(id) on delete cascade,
  provider text not null check (provider in ('google','microsoft')),
  email text not null,
  name text,
  token text not null,
  day date,
  sent int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (lodge_id, provider, email)
);
create index if not exists lodge_mail_accounts_lodge on public.lodge_mail_accounts(lodge_id);
alter table public.lodge_mail_accounts enable row level security;
revoke all on public.lodge_mail_accounts from anon, authenticated;

-- people who chose Unsubscribe on a lodge's list email. List sends skip them (personal emails from a mailbox don't).
create table if not exists public.lodge_mail_optouts(
  lodge_id uuid not null references public.lodges(id) on delete cascade,
  email text not null,
  at timestamptz not null default now(),
  primary key (lodge_id, email)
);
alter table public.lodge_mail_optouts enable row level security;
revoke all on public.lodge_mail_optouts from anon, authenticated;

-- list mail sent through LodgeNet's mail service (Resend), per lodge per day, for the daily cap.
create table if not exists public.lodge_mail_usage(
  lodge_id uuid not null references public.lodges(id) on delete cascade,
  day date not null,
  sent int not null default 0,
  primary key (lodge_id, day)
);
alter table public.lodge_mail_usage enable row level security;
revoke all on public.lodge_mail_usage from anon, authenticated;
