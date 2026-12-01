-- Felixia Hub — Phase 14: phone notifications (web push) for the client
-- Run in Supabase → SQL Editor → New query → paste → Run. Safe to run again.
-- One row per phone/browser that turned on notifications. Only the server (service role key) reads/writes it.

create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id);

-- no policies = the browser can't read or write it directly; /api/push/* does it with the server key
alter table push_subscriptions enable row level security;
