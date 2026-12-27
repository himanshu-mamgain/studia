# Studia

The family repo for Structura, Schemata, DSA Atlas and testover: what they share. No app code lives here;
each app's code is in its own repo.

- `ecosystem.json`: the app list. When it changes, update the copy in all four apps
  (Structura `apps/web/src/ecosystem.ts`, Schemata `src/ecosystem.ts`, DSA Atlas
  `packages/shared/src/ecosystem.ts`, testover `src/ecosystem.ts`).
- `docs/accounts.md`: the Studia account contract (Supabase project, `studia-auth` cookie,
  `app_progress` table, sync by read-merge-write) and the owner's setup steps. A change to the
  contract must land in all three apps.
- `docs/domain.md`: the move to `studia.dev`.
- `supabase/migrations/`: the database, the source of truth for all three apps.
- **The daily plan** (`web/src/plan.ts`, page `/today` in `web/src/today.ts`): one checklist a day across the
  three apps, from 25 Nov 2026 to the owner's goal on 1 Aug 2027, in four phases. A queue, not a calendar:
  each day takes the next unfinished items at its weekday's quota, so missed items come back by themselves.
  Items tick themselves from each app's synced row; Studia keeps its own row (`app = 'studia'`: each day's
  list, hand ticks, history). The study lists come from each app's published JSON (Structura `/topics.json`,
  DSA Atlas `/checklist.json`, Schemata `/plan.json`), refreshed into `web/src/content.json` by
  `web/scripts/content.mjs` before each build. `npm test --prefix web` checks the plan.
- **Daily habits** (`web/src/habits.ts`, a card on `/today`): a few small things to do every day (wake up,
  plank, learn, move), in rounds of 30 days, shown as a punch card. A missed day never resets the count: the
  day number only goes up when every habit of a day is ticked. Today and yesterday can be ticked; older days
  are kept as "full" or dropped. Kept in Studia's row as `habits` (newest list, newest round and latest tick
  win on every device). `npm test --prefix web` checks it.
- **Work log** (`web/src/work.ts`, page `/work` in `web/src/workPage.ts`): the owner's office project learnings, signed-in only.
  Office Claude writes each learning as a paste block (`--- studia learning ---` … `--- end ---`, the prompt is `PROMPT`), and
  he pastes it in. Kept in Studia's own row as `work` (merged by id, newest change and deletes win), so only he can read it.
  Never put work learnings in this repo, the build or a function, and never add a token or API for writing them from outside.
  `npm test --prefix web` checks the parser and the merge.
- **Reminders** (`web/src/notify.ts`, `web/public/sw.js`, `supabase/functions/studia-push*`): 11:00, 17:00 and
  21:30 in the learner's time. The Today page works out the texts for today and the next 7 days and sends only
  those to the `studia-push` Edge Function (`VITE_PUSH_URL`), which keeps them in `push_records`; a pg_cron timer
  calls `studia-push-send` every 15 minutes to send what's due. Never send progress to the functions. VAPID keys,
  `CRON_SECRET` and the Notion values are Supabase function secrets, set by the owner (`docs/push.md`); never
  in this repo. `npm test` at the root checks the push logic and the site.
- **Look and app** (`web/src/sketch.ts`, `web/public/manifest.webmanifest`, `web/public/sw.js`): hand-drawn
  outlines with rough.js, like Structura's diagrams (cards, buttons, tasks, the ring, bars and ticks); an
  installable app (manifest, icons, an Install button; on iPhone, Share → Add to Home Screen) that opens offline;
  dark mode; and `web/public/studia-plan.ics`, three daily calendar events (11:00, 17:00, 21:30 to 1 Aug 2027).
- **Interviews and Why** (`web/src/interviews.ts`, `/interviews`; `web/src/why.ts` and `perks.ts`, `/why`): a
  round-by-round interview guide linked to the three apps, and the perks of the next job (no money figures, the
  owner's choice) with a countdown, animated with anime.js (skipped with "reduce motion"). The Today page shows one
  perk a day. Your own reasons on /why stay in the browser (localStorage). /why also lists the owner's target companies (`COMPANIES` in `perks.ts`): how employees say they work and their top perks, from AmbitionBox and official posts, with sources and the date checked; re-check them now and then. Both pages work signed out.
- **Job board link**: signed in, the home page links to Offerstar's job board (`OFFERSTAR_BOARD` in `web/src/main.ts`,
  https://himanshu-mamgain.github.io/offerstar-board/). It is not a Studia app: it isn't in `ecosystem.json` or the app
  switchers, and it has its own sign-in and members.
- `web/`: the **Studia site** (`https://himanshu-mamgain.github.io/studia/`, later `studia.dev`): the home page, the
  shared login (`/login?app=<id>&next=<page>`) and sign-out (`/logout`). Vite and TypeScript, no
  framework. `.github/workflows/pages.yml` builds and publishes it to GitHub Pages (`BASE_PATH=/studia/`;
  `web/src/base.ts` adds the folder to root paths, and `view()` fixes the links each page writes). `npm test --prefix web` checks where the login
  may send people (`safeNext` in `web/src/apps.ts`: only the apps' own sites and their previews).

## Hosting (GitHub Pages)

Netlify went down for good in December 2026. All four sites now live on GitHub Pages, one folder each, on
one address: `https://himanshu-mamgain.github.io/` + `studia/`, `structura/`, `schemata/`, `dsa-atlas/`.

- Each repo has `.github/workflows/pages.yml` (publishes `main`) and `ci.yml` (**Check**, runs on every
  pull request: wait for it before merging; it replaced Netlify's deploy previews).
- Build settings are GitHub Actions **variables** (public values: `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_STUDIA_URL`, `VITE_REQUIRE_SIGN_IN`, `VITE_PUSH_URL`) and
  **secrets** (anything private). The owner sets them; never in a repo.
- **One address means one cookie.** The `studia-auth` cookie (path `/`) is shared by every app, so
  signing in on Studia signs you in everywhere, and `continueTo` just redirects (no GitHub round trip).
- **The login sends people only into an app's own folder** (`safeNext`): same host *and* a path inside
  `/structura/`, `/schemata/` or `/dsa-atlas/`. Other projects can share `github.io`, so never loosen it to
  the host alone.
- Supabase **Authentication → URL Configuration** must list `https://himanshu-mamgain.github.io/**` as a
  redirect URL (the owner's step).
- **Server functions are Supabase Edge Functions** (the owner's choice): each repo keeps its own in
  `supabase/functions/` and deploys them with `.github/workflows/supabase-functions.yml`. This repo holds
  the shared tables and the timers (`supabase/migrations/…_push.sql`); `docs/push.md` lists every function
  and the owner's setup. Until `VITE_PUSH_URL` is set, the reminders card says they aren't set up.

## Rules

- Work on a branch and open a pull request, then merge it with a merge commit. Never push to `main`.
- **Migrations only grow.** Never edit a migration that may have run; add a new, timestamped file
  (`YYYYMMDDHHMMSS_what.sql`). Every table gets row-level security and policies that limit each
  user to their own rows, and grants only to `authenticated` unless the owner asks otherwise.
- **No secrets in this repo**: no Supabase secret (service role) key, database password, or GitHub
  client secret. The Project URL and the publishable key are public and may appear in docs.
- **Signing in is a switch, owned by the owner.** He chose to put the apps behind the Studia login
  (`VITE_REQUIRE_SIGN_IN=true` in an app's GitHub Actions variables). Keep it a switch: with it off, every
  page works signed out. Either way an app still opens offline, and search engines still read it.
- The login sends people only to the apps' own addresses. Never loosen `safeNext`, and never put a
  session token in a query string (only in the `#fragment`, which never reaches a server).
- Write docs in Simple English: short sentences, everyday words, explain every term and
  abbreviation the first time it appears (the same rules as Structura's notes).
