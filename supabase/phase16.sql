-- Felixia Hub — Phase 16: Performance numbers per published post (typed by the manager)
-- Run in Supabase → SQL Editor → New query → paste → Run. Safe to run again.
-- (If you never ran phase2.sql … phase15.sql, run those first.)
-- Shape: { "facebook": { "interactions": 0, "views": 0, "viewers": 0 }, "tiktok": { "views": 0, "likes": 0, "comments": 0 } }

alter table content_cards add column if not exists stats jsonb not null default '{}'::jsonb;
