# Studia

Studia is the family of three learning apps, Structura, Schemata and DSA Atlas, with one sign-in
and one daily plan across all of them. This repo holds what they share, and the Studia site itself.

**Live site: [himanshu-mamgain.github.io/studia](https://himanshu-mamgain.github.io/studia/)**

| App | What it teaches | Live | Repo |
| --- | --- | --- | --- |
| **Structura** | System design you can see working: diagrams, walkthroughs, simulators, deep notes | [himanshu-mamgain.github.io/structura](https://himanshu-mamgain.github.io/structura/) | [structura](https://github.com/himanshu-mamgain/structura) |
| **Schemata** | Databases: real SQL in your browser, lessons, interview questions, schema design | [himanshu-mamgain.github.io/schemata](https://himanshu-mamgain.github.io/schemata/) | [schemata](https://github.com/himanshu-mamgain/schemata) |
| **DSA Atlas** | Data structures and algorithms: brute force to optimal, complexity, revision | [himanshu-mamgain.github.io/dsa-atlas](https://himanshu-mamgain.github.io/dsa-atlas/) | [dsa-atlas](https://github.com/himanshu-mamgain/dsa-atlas) |

All four sites live on one address, GitHub Pages, each in its own folder. Later they will move to
subdomains of **studia.dev** (`structura.studia.dev`, `schemata.studia.dev`, `atlas.studia.dev`).

## The Studia site

The site in [`web/`](web) (Vite and TypeScript, no framework) is an installable app that opens
offline, with hand-drawn outlines (rough.js) like Structura's diagrams, and a dark mode.

| Page | What it does |
| --- | --- |
| `/` | The three apps, and links to everything below |
| `/login`, `/logout` | The shared sign-in. You sign in once with GitHub, and every app is signed in. An app sends you here with the page you wanted (`/login?app=structura&next=…`), and Studia sends you back to it. It only ever sends you into one of the apps' own folders |
| `/today` | **The daily plan**: one checklist a day across the three apps, from 25 November 2026 to the goal on 1 August 2027, in four phases. Items tick themselves when you finish them in an app. Missed items come back the next day. Also the **daily habits** card (rounds of 30 days, shown as a punch card) and one perk of the next job |
| `/work` | **The work log**: what you learn on office projects, pasted in as blocks that office Claude writes. Only you can read it: it is kept in your own account row, never in this repo or the site |
| `/interviews` | A round-by-round interview guide, linked to the three apps |
| `/why` | Why you are doing this: the perks of the next job, a countdown, the target companies, and your own reasons (kept in your browser) |

**Reminders**: at 11:00, 17:00 and 21:30 your phone gets one reminder for the day's plan across
all three apps. [`web/public/studia-plan.ics`](web/public/studia-plan.ics) adds the same three times
to a calendar.

## What lives here

- [`ecosystem.json`](ecosystem.json): the app list (names, taglines, colours, addresses). Each app
  keeps a copy in code; change it here first, then in all three.
- [`docs/accounts.md`](docs/accounts.md): the Studia account. One GitHub sign-in for all three apps,
  and progress synced across devices through one Supabase project (a hosted Postgres database with
  sign-in built in). What every app must do the same way, and the setup steps.
- [`docs/push.md`](docs/push.md): phone reminders for all three apps: every Edge Function, the
  timers and the owner's setup.
- [`docs/domain.md`](docs/domain.md): the move to `studia.dev`.
- [`supabase/migrations/`](supabase/migrations): the database for all three apps: the
  `app_progress` table (one row per user per app) with row-level security, Studia's own row, and the
  push tables and timers. Migrations only grow: a change is a new file, never an edit.
- [`supabase/functions/`](supabase/functions): `studia-push` (keeps the next 7 days of reminders)
  and `studia-push-send` (a timer runs it every 15 minutes to send what's due). Only reminder texts
  and times reach them, never your progress.
- [`web/`](web): the Studia site.

## Develop

Requires Node 20+.

```bash
npm install && npm install --prefix web
npm run dev --prefix web      # http://localhost:5180
npm test                      # the push logic, and the site: the plan, habits, work log and where the login may send you
npm run build --prefix web    # refreshes the apps' study lists, type-checks and builds
```

## Hosting

- `.github/workflows/pages.yml` builds `web/` and publishes it to GitHub Pages on every push to
  `main` (`BASE_PATH=/studia/`).
- `.github/workflows/ci.yml` (**Check**) runs the tests and the build on every pull request. Every
  change lands through a pull request that passes it, merged with a merge commit.
- `.github/workflows/supabase-functions.yml` deploys the Edge Functions.
- Build settings are GitHub Actions variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
  `VITE_PUSH_URL`). Secrets (VAPID keys, `CRON_SECRET`) are set by the owner in Supabase, never in
  this repo.

Netlify, the old host, went down for good in December 2026.

## Status

- [x] Studia account in all three apps (GitHub sign-in, progress sync)
- [x] Supabase project and GitHub OAuth app ([setup](docs/accounts.md#setup-once-by-the-owner))
- [x] All four sites on GitHub Pages, sign-in required in each app
- [x] Daily plan, habits, interviews, why, work log
- [x] Phone reminders on Supabase Edge Functions ([setup](docs/push.md))
- [ ] `studia.dev` and the move to subdomains ([steps](docs/domain.md))

## Logo

[`brand/studia-logo.svg`](brand/studia-logo.svg) (and a 512 × 512 PNG beside it): an "S" that joins
the three apps, each in its own colour: Structura violet (`#a78bfa`), DSA Atlas green (`#34d399`)
and Schemata blue (`#38bdf8`), on Studia green (`#557c72`). The Studia site uses it as its icon.
GitHub shows it on the "Authorize Studia" page once it is uploaded to the OAuth app.
