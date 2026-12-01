-- Felixia Hub — Phase 15: several Facebook pictures per post (multi-photo posts)
-- Run in Supabase → SQL Editor → New query → paste → Run. Safe to run again.
-- (If you never ran phase2.sql … phase14.sql, run those first.)
-- graphic_url stays and always holds the FIRST picture, so older screens and rows keep working.

alter table content_cards add column if not exists graphic_urls text[] not null default '{}';
alter table card_versions add column if not exists graphic_urls text[] not null default '{}';

-- copy each existing single picture into the new list
update content_cards set graphic_urls = array[graphic_url]
  where coalesce(graphic_url, '') <> '' and cardinality(graphic_urls) = 0;
update card_versions set graphic_urls = array[graphic_url]
  where coalesce(graphic_url, '') <> '' and cardinality(graphic_urls) = 0;
