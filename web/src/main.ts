import './styles.css'
import { createBrowserClient } from '@supabase/ssr'
import { createClient, type Session } from '@supabase/supabase-js'
import { APPS, appById, safeNext, type StudiaApp } from './apps.ts'
import { configured, COOKIE_DOMAIN, COOKIE_NAME, SUPABASE_KEY, SUPABASE_URL } from './config.ts'
import { type HabitView, loadState, loadToday, renderToday, save, toggle, type TodayData } from './today.ts'
import { emptyHabits, restart, setHabits, toggleHabit } from './habits.ts'
import { addDays, dayOf } from './plan.ts'
import { mountNotify, refresh, swUrl } from './notify.ts'
import { sketchAll } from './sketch.ts'
import { BASE, stripBase, withBase } from './base.ts'
import { renderInterviews } from './interviews.ts'
import { mountWhy, renderWhy } from './why.ts'
import { mountWork, renderWork } from './workPage.ts'
import { forRow, fromRepo, mergeWork, type WorkLog } from './work.ts'
import { mountSecret } from './workSecret.ts'

// The Studia site: the home page (/), the daily plan (/today, today.ts), the shared login
// (/login?app=…&next=…) and sign-out (/logout). An app sends a signed-out learner to /login with the page they wanted; after
// GitHub, Studia sends them straight back to it, signed in.

const root = document.getElementById('app')!
const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
const path = stripBase(location.pathname).replace(/\/+$/, '') || '/'
const query = new URLSearchParams(location.search)

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const view = (html: string) => {
  root.innerHTML = html
  // The pages are written with root paths ("/today"); on GitHub Pages the site lives in /studia/.
  if (BASE) root.querySelectorAll<HTMLElement>('a[href^="/"], img[src^="/"]').forEach((el) => {
    const attr = el.tagName === 'A' ? 'href' : 'src'
    el.setAttribute(attr, withBase(el.getAttribute(attr)!))
  })
  wireInstall()
}
// Hand-drawn outlines (sketch.ts) for whatever the page draws, including cards added later.
let sketching = 0
new MutationObserver(() => {
  cancelAnimationFrame(sketching)
  sketching = requestAnimationFrame(() => sketchAll(root))
}).observe(root, { childList: true, subtree: true })

// ---------- Install as an app ----------
// Chrome and Edge offer an install prompt we can show from our own button; iPhone has none, so
// the button there explains Share → Add to Home Screen. Hidden once installed.
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let installPrompt: InstallPrompt | null = null
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e as InstallPrompt
  wireInstall()
})
addEventListener('appinstalled', () => {
  installPrompt = null
  wireInstall()
})
if ('serviceWorker' in navigator) void navigator.serviceWorker.register(swUrl()).catch(() => undefined)

function wireInstall() {
  const button = document.getElementById('install') as HTMLButtonElement | null
  if (!button) return
  button.hidden = standalone() || !(installPrompt || ios)
  button.onclick = async () => {
    if (installPrompt) {
      await installPrompt.prompt()
      await installPrompt.userChoice
      installPrompt = null
      wireInstall()
      return
    }
    const hint = document.getElementById('install-hint')
    if (hint) hint.hidden = !hint.hidden
  }
}

function who(session: Session) {
  const m = session.user.user_metadata ?? {}
  return { name: String(m.full_name || m.name || m.user_name || session.user.email || 'You'), login: m.user_name as string | undefined, avatar: m.avatar_url as string | undefined }
}

const brand = `<header class="topbar"><a class="brand" href="/"><img class="mark" src="/favicon.svg" alt="" width="36" height="36" />Studia</a>
  <button type="button" class="btn install" id="install" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg>Install app</button></header>
  <p class="card install-hint" id="install-hint" hidden>On iPhone: tap <b>Share</b>, then <b>Add to Home Screen</b>. Open Studia from there to get reminders.</p>`

function appCards(session: Session | null) {
  return `<ul class="apps">${APPS.map(
    // Through the login, so you arrive signed in: it asks you to sign in first, or (signed in
    // already) hands the app its session straight away. A plain link would open the app signed
    // out, or even an old copy its service worker keeps from an earlier visit.
    (a) => `<li><a class="app card" href="${configured ? `/login?app=${esc(a.id)}&amp;next=${esc(encodeURIComponent(`${a.url}/`))}` : esc(a.url)}">
      <span class="app-mark" style="background:${esc(a.color)}" aria-hidden="true">${esc(a.name[0])}</span>
      <span class="app-text"><strong>${esc(a.name)}</strong><span>${esc(a.tagline)}</span></span>
      <span class="go" aria-hidden="true">${session ? 'Open' : 'Sign in'} →</span></a></li>`,
  ).join('')}</ul>`
}

function userBox(session: Session) {
  const u = who(session)
  return `<div class="user card">
    ${u.avatar ? `<img src="${esc(u.avatar)}" alt="" width="44" height="44" referrerpolicy="no-referrer" />` : ''}
    <div><strong>${esc(u.name)}</strong>${u.login ? `<span>@${esc(u.login)} on GitHub</span>` : ''}</div>
    <a class="btn" href="/logout">Sign out</a>
  </div>`
}

const signInButton = (label = 'Continue with GitHub') => `<button type="button" class="btn primary" id="signin">${label}</button>`
const fine = `<p class="fine">GitHub shares your name, username, picture and email address with Studia. Nothing else.</p>`

// Studia's own session lives in the shared cookie (on .studia.dev, every app reads it too).
const supabase = configured
  ? createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
      cookieOptions: {
        name: COOKIE_NAME,
        ...(COOKIE_DOMAIN && { domain: COOKIE_DOMAIN }),
        path: '/',
        sameSite: 'lax',
        secure: location.protocol === 'https:',
        maxAge: 60 * 60 * 24 * 400,
      },
    })
  : null

/** Sign in to Studia with GitHub, then come back to this same page (e.g. /login?app=…&next=…). */
async function signIn() {
  const button = document.getElementById('signin') as HTMLButtonElement | null
  if (button) {
    button.disabled = true
    button.textContent = 'Opening GitHub…'
  }
  const back = new URL(location.href)
  back.hash = ''
  for (const key of ['code', 'error', 'error_code', 'error_description']) back.searchParams.delete(key)
  const { error } = await supabase!.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: back.toString() } })
  if (error) showError(error.message)
}

/**
 * Send a signed-in learner on to the app page they asked for. On studia.dev the app reads
 * this site's cookie, so a plain redirect is enough. On separate netlify.app sites it can't,
 * so the app gets its own session: a quick GitHub round trip (no click, as GitHub already
 * knows Studia) that lands on the app with the tokens in the address's fragment.
 */
async function continueTo(next: URL, app: StudiaApp) {
  view(`${brand}<section class="card center"><h1>Taking you to ${esc(app.name)}…</h1><p class="muted">Signed in to Studia.</p></section>`)
  next.hash = '' // Supabase adds the tokens after a '#'
  // The same site (all four apps on himanshu-mamgain.github.io), or a subdomain of the shared
  // cookie's domain: the app reads this site's cookie, so a plain redirect is enough.
  if (next.origin === location.origin || (COOKIE_DOMAIN && next.hostname.endsWith(COOKIE_DOMAIN.replace(/^\./, '')))) {
    location.replace(next.toString())
    return
  }
  const handoff = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'studia-handoff' },
  })
  const { data, error } = await handoff.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: next.toString(), skipBrowserRedirect: true } })
  if (error || !data.url) return showError(error?.message ?? 'Could not reach GitHub.')
  location.replace(data.url)
}

function showError(message: string) {
  const box = document.getElementById('error')
  if (box) box.textContent = message
  else view(`${brand}<section class="card center"><h1>Something went wrong</h1><p class="error">${esc(message)}</p><p><a class="btn" href="/">Studia home</a></p></section>`)
  const button = document.getElementById('signin') as HTMLButtonElement | null
  if (button) {
    button.disabled = false
    button.textContent = 'Try again'
  }
}

async function start() {
  // The interview guide and the perks page: reading only, no sign-in needed.
  if (path === '/interviews') {
    document.title = 'Interviews · Studia'
    view(`${brand}${renderInterviews()}`)
    return
  }
  if (path === '/why') {
    document.title = 'Why · Studia'
    view(`${brand}${renderWhy()}`)
    mountWhy(root)
    return
  }

  if (!supabase) {
    view(`${brand}<section class="card center"><h1>Studia isn't set up yet</h1><p class="muted">This build has no Supabase settings (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY).</p></section>${appCards(null)}`)
    return
  }
  // Back from GitHub: the client swaps ?code= for a session by itself. Tidy the address.
  const failed = query.get('error_description')
  const { data } = await supabase.auth.getSession()
  const session = data.session
  if (query.has('code') || failed) {
    const clean = new URL(location.href)
    for (const key of ['code', 'error', 'error_code', 'error_description']) clean.searchParams.delete(key)
    history.replaceState(null, '', clean.pathname + clean.search)
  }

  if (path === '/logout') {
    if (session) await supabase.auth.signOut({ scope: 'local' })
    const next = safeNext(query.get('next'), local)
    const again = next ? `/login?app=${next.app.id}&next=${encodeURIComponent(next.url.toString())}` : '/login'
    view(`${brand}<section class="card center"><h1>You're signed out</h1>
      <p class="muted">You're signed out of Studia${next ? ` and ${esc(next.app.name)}` : ''} in this browser.</p>
      <p><a class="btn primary" href="${esc(again)}">Sign in again</a></p></section>${appCards(null)}`)
    return
  }

  if (path === '/login') {
    const next = safeNext(query.get('next'), local)
    const app = next?.app ?? appById(query.get('app'))
    if (session && next) return continueTo(next.url, next.app)
    if (session) {
      location.replace(withBase('/'))
      return
    }
    view(`${brand}<section class="card center login">
      <h1>Sign in to continue${app ? ` to ${esc(app.name)}` : ''}</h1>
      <p class="muted">One Studia account opens Structura, Schemata and DSA Atlas. Your progress follows you to every device.</p>
      <p class="error" id="error">${failed ? `GitHub sign-in didn't finish: ${esc(failed)}` : ''}</p>
      ${signInButton()}
      ${fine}
    </section>`)
    document.getElementById('signin')!.addEventListener('click', () => void signIn())
    return
  }

  if (path === '/today') {
    if (!session) {
      view(`${brand}<section class="card center login"><h1>Your daily plan</h1>
        <p class="muted">Sign in to see today's checklist from Structura, DSA Atlas and Schemata.</p>
        <p class="error" id="error"></p>${signInButton()}${fine}</section>`)
      document.getElementById('signin')!.addEventListener('click', () => void signIn())
      return
    }
    await showToday(session)
    return
  }

  if (path === '/work') {
    document.title = 'Work log · Studia'
    if (!session) {
      view(`${brand}<section class="card center login"><h1>Your work log</h1>
        <p class="muted">Sign in to see what you've learned on your office projects. Only you can read it.</p>
        <p class="error" id="error"></p>${signInButton()}${fine}</section>`)
      document.getElementById('signin')!.addEventListener('click', () => void signIn())
      return
    }
    await showWork(session)
    return
  }

  // Home.
  view(`${brand}
    <section class="hero">
      <h1>Learn, practise and design, with one account.</h1>
      <p class="muted">Studia brings together three learning apps. Sign in once with GitHub, and your progress follows you to every device.</p>
      ${session ? '' : `<p class="error" id="error">${failed ? esc(failed) : ''}</p>${signInButton()}${fine}`}
    </section>
    ${session ? `<a class="today-link" href="/today"><span><strong>Today's plan</strong><br /><span class="muted">Your checklist across all three apps, to 1 August 2027.</span></span><span aria-hidden="true">→</span></a>` : ''}
    <nav class="home-links"><a class="btn" href="/why">✨ Why you're doing this</a><a class="btn" href="/interviews">Interviews, round by round</a>${session ? '<a class="btn" href="/work">💼 Work log</a>' : ''}</nav>
    ${session ? userBox(session) : ''}
    ${appCards(session)}`)
  document.getElementById('signin')?.addEventListener('click', () => void signIn())
}

/** The work log: Studia's row is loaded fresh before each change, so a Today page open elsewhere isn't overwritten. */
async function showWork(session: Session) {
  let state = await loadState(supabase!, session)
  // Learnings office Claude merged into the repo, opened in this browser only once the key is unlocked.
  let repo: WorkLog = { version: 1, entries: {} }
  view(`${brand}${renderWork()}`)
  const redraw = mountWork(
    root,
    () => mergeWork(state.work, repo),
    async (work) => {
      // Merge with the row as it is now, so learnings added on another device stay.
      const fresh = await loadState(supabase!, session)
      state = { ...fresh, work: forRow(mergeWork(fresh.work, work)!) }
      await save(supabase!, session, state)
    },
  )
  mountSecret(root.querySelector<HTMLElement>('#work-secret')!, {
    locked: () => state.workKey,
    saveKey: async (workKey) => {
      const fresh = await loadState(supabase!, session)
      state = { ...fresh, workKey }
      await save(supabase!, session, state)
    },
    opened: (items) => {
      repo = fromRepo(items)
      redraw()
    },
  })
}

/** The Today page: draws it, saves hand ticks, and reloads when you come back from an app. */
async function showToday(session: Session) {
  let data: TodayData
  let habitView: HabitView = 'today'
  const draw = () => {
    view(`${brand}${renderToday(data, Date.now(), habitView)}`)
    wireHabits()
    root.querySelectorAll<HTMLButtonElement>('button.tick[data-key]:not([disabled])').forEach((b) =>
      b.addEventListener('click', () => {
        data = { ...data, state: toggle(data.state, b.dataset.key!) }
        draw()
        void save(supabase!, session, data.state)
        void refresh(data)
      }),
    )
    const box = document.getElementById('notify')
    if (box) void mountNotify(box, () => data)
  }
  // Daily habits (habits.ts): ticks, today or yesterday, editing and starting a new round.
  const habits = () => data.state.habits ?? emptyHabits(dayOf(Date.now()))
  const keep = (h: ReturnType<typeof habits>) => {
    data = { ...data, state: { ...data.state, habits: h } }
    draw()
    void save(supabase!, session, data.state)
  }
  const wireHabits = () => {
    root.querySelectorAll<HTMLButtonElement>('button[data-habit]').forEach((b) =>
      b.addEventListener('click', () => {
        const today = dayOf(Date.now())
        keep(toggleHabit(habits(), habitView === 'today' ? today : addDays(today, -1), b.dataset.habit!))
      }),
    )
    root.querySelectorAll<HTMLButtonElement>('button[data-habit-day]').forEach((b) =>
      b.addEventListener('click', () => {
        habitView = b.dataset.habitDay as HabitView
        draw()
      }),
    )
    const list = document.getElementById('habit-list')
    list?.addEventListener('click', (e) => {
      const rm = (e.target as HTMLElement).closest('[data-habit-rm]')
      if (rm && list.children.length > 1) rm.closest('li')?.remove()
    })
    document.getElementById('habit-add')?.addEventListener('click', () => {
      const li = document.createElement('li')
      li.innerHTML = `<input type="text" data-habit-name="h${Date.now().toString(36)}" maxlength="80" aria-label="Habit" placeholder="A small habit" /><button type="button" class="btn" data-habit-rm>Remove</button>`
      list?.append(li)
      li.querySelector('input')?.focus()
    })
    document.getElementById('habit-save')?.addEventListener('click', () => {
      const names = [...root.querySelectorAll<HTMLInputElement>('input[data-habit-name]')].map((i) => ({ id: i.dataset.habitName!, name: i.value }))
      keep(setHabits(habits(), names))
    })
    const confirm = document.getElementById('habit-confirm')
    document.getElementById('habit-restart')?.addEventListener('click', () => {
      if (confirm) confirm.hidden = false
    })
    document.getElementById('habit-no')?.addEventListener('click', () => {
      if (confirm) confirm.hidden = true
    })
    document.getElementById('habit-yes')?.addEventListener('click', () => keep(restart(habits(), dayOf(Date.now()))))
  }
  const load = async () => {
    data = await loadToday(supabase!, session)
    draw()
    void refresh(data)
  }
  await load()
  // Finished something in an app? It ticks itself when you come back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void load()
  })
}

void start()
