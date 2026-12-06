# Push notifications and "Write a note" on Supabase

In December 2026 Netlify went down for good, and the four sites moved to GitHub Pages. GitHub Pages
only serves files, so the small server functions moved to **Supabase Edge Functions**: short
programs that run on Supabase's servers when called. They run in the same Supabase project as the
Studia account.

## What runs where

| Function | Repo | Called by | What it does |
|---|---|---|---|
| `studia-push` | studia | the Today page | saves a browser's push subscription and its reminders |
| `studia-push-send` | studia | a timer, every 15 min | sends the daily plan's reminders (11:00, 17:00, 21:30) |
| `structura-push` | structura | Structura | saves a browser's subscription (new-topic announcements) |
| `structura-push-send` | structura | a timer, every 15 min | announces topics added since the last run |
| `structura-notion-note` | structura | "Write a note" | appends a sealed note to the owner's Notion |
| `dsa-atlas-push` | dsa-atlas | DSA Atlas | saves a device's subscription, reminder hour and due dates |
| `dsa-atlas-reminders` | dsa-atlas | a timer, every hour | "N problems to revise today", at each device's chosen hour |
| `dsa-atlas-notion-note` | dsa-atlas | "Save to Notion" | appends a sealed note to the owner's Notion |

They store their data in two tables, `push_records` and `push_meta`
(`supabase/migrations/20261206120000_push.sql`). Only the functions can read them. Nothing in them
is anyone's progress: just reminder texts, times and push subscriptions.

A **timer** here is a `pg_cron` job: Postgres runs it on a schedule, and it calls the function over
HTTP with `pg_net`. The call carries a shared secret, `CRON_SECRET`, so nobody else can make the
send functions run.

## Setup, once (the owner)

1. **Make VAPID keys** (the key pair that signs every push) on your computer:
   `npx web-push generate-vapid-keys`. You can reuse the pair you had on Netlify. One pair now
   serves every app, because they all live on one address.
2. **Add the functions' secrets** in Supabase: **Edge Functions → Secrets**:
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a `mailto:` address)
   - `CRON_SECRET`: any long random text, for example the output of `openssl rand -hex 32`
   - For "Write a note": `STRUCTURA_NOTION_TOKEN`, `STRUCTURA_NOTION_PASSPHRASE`,
     `STRUCTURA_NOTION_ROOT_PAGE_ID`, and the same three starting `DSA_ATLAS_`. Use the values you
     had on Netlify. A passphrase must match the one the site was built with.
3. **Tell the timers where to call.** In the **SQL editor**, run this once, with your project's
   reference id and the same `CRON_SECRET`:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1', 'functions_url');
   select vault.create_secret('<the CRON_SECRET from step 2>', 'cron_secret');
   ```
   **Vault** is Supabase's store for secrets inside the database. These two never appear in a repo.
4. **Run the migration** `supabase/migrations/20261206120000_push.sql` in the SQL editor. It makes
   the two tables and starts the three timers. If it says `pg_cron` or `pg_net` isn't available,
   turn them on first under **Database → Extensions**.
5. **Let GitHub deploy the functions.** In each of the three repos (studia, structura, dsa-atlas), add:
   - Actions **variable** `SUPABASE_PROJECT_REF`: your project's reference id
   - Actions **secret** `SUPABASE_ACCESS_TOKEN`: a personal access token from
     supabase.com → Account → Access Tokens

   Then run **Deploy Supabase functions** from each repo's Actions tab, once.
6. **Point the sites at the functions.** Add these Actions **variables**, then re-run each site's
   **Deploy to GitHub Pages**:
   - studia: `VITE_PUSH_URL` = `https://<project-ref>.supabase.co/functions/v1/studia-push`
   - structura: `VITE_PUSH_URL` = `…/functions/v1/structura-push`, and
     `VITE_NOTE_URL` = `…/functions/v1/structura-notion-note`
   - dsa-atlas: `VITE_PUSH_URL` = `…/functions/v1/dsa-atlas-push`, and
     `VITE_NOTE_URL` = `…/functions/v1/dsa-atlas-notion-note`

Old subscriptions don't move over: browsers subscribe again from the new address, so turn
reminders on again in each app.

## Checking it

- **Edge Functions → Logs** shows each run, for example
  `studia-push-send: 1 subscriptions, 0 sent`.
- In the SQL editor, `select * from cron.job_run_details order by start_time desc limit 10;` shows
  the timers' last runs.
- "Send a test" on Studia's Today page sends a notification straight away.
