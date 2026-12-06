-- Push notifications move from Netlify Functions to Supabase Edge Functions (December 2026: Netlify
-- went down for good, and the sites moved to GitHub Pages). Run once in the project's SQL editor,
-- after the steps in docs/push.md.
--
-- Two tables replace Netlify Blobs:
--   push_records  one row per app and browser: its push subscription and upcoming reminders
--   push_meta     small values an app's functions remember between runs (topics already announced)
-- Nothing in them is anyone's progress: only reminder texts and times, keyed by a hash of each
-- browser's push endpoint. No accounts.
--
-- Row-level security is on, with no policies and no grants: only the functions read and write them,
-- with the service role key Supabase gives every function. Browsers never touch them directly.

create table if not exists public.push_records (
  app text not null check (app in ('structura', 'dsa-atlas', 'studia')),
  key text not null,
  record jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (app, key)
);

create table if not exists public.push_meta (
  app text not null check (app in ('structura', 'dsa-atlas', 'studia')),
  name text not null,
  value jsonb not null,
  primary key (app, name)
);

alter table public.push_records enable row level security;
alter table public.push_meta enable row level security;
revoke all on public.push_records, public.push_meta from anon, authenticated;

-- The timers. pg_cron runs a job on a schedule; pg_net lets the job call a function over HTTP.
-- The functions' address and a shared secret come from Vault (docs/push.md, step 3), so neither is
-- written here. The send functions refuse any call without the secret.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.call_push_function(fn text) returns bigint
language sql security definer set search_path = public, extensions as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'functions_url') || '/' || fn,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
$$;
revoke all on function public.call_push_function(text) from public, anon, authenticated;

-- Studia's daily-plan reminders and Structura's new-topic announcements: every 15 minutes.
-- DSA Atlas's revision reminder: every hour, at the learner's chosen hour.
select cron.schedule('studia-push-send', '*/15 * * * *', $$ select public.call_push_function('studia-push-send') $$);
select cron.schedule('structura-push-send', '*/15 * * * *', $$ select public.call_push_function('structura-push-send') $$);
select cron.schedule('dsa-atlas-reminders', '0 * * * *', $$ select public.call_push_function('dsa-atlas-reminders') $$);
