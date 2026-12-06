import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { perkOfDay } from './perks.ts'
import { appById } from './apps.ts'
import { configured } from './config.ts'
import {
  addDays,
  daysBetween,
  dayOf,
  doneAt,
  emptyState,
  forecast,
  GOAL,
  type Done,
  type Item,
  mergeState,
  pace,
  PHASES,
  phaseOf,
  prune,
  START,
  streak,
  type StudiaState,
  today,
} from './plan.ts'
import { dayFull, doneCount, emptyHabits, type Habits, isOn, progress, ROUND, settle } from './habits.ts'

// The Today page (/today): the day's checklist across the three apps, read from your account.
// The plan itself is in plan.ts; this file loads progress, keeps Studia's own row and draws it.

const LOCAL = 'studia:plan:v1'
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const fmt = (date: string, opts: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', opts)
const time = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) || null : null)

function loadLocal(): StudiaState {
  try {
    const s = JSON.parse(localStorage.getItem(LOCAL) ?? 'null') as StudiaState | null
    return s?.version === 1 ? s : emptyState()
  } catch {
    return emptyState()
  }
}

function saveLocal(state: StudiaState) {
  try {
    localStorage.setItem(LOCAL, JSON.stringify(state))
  } catch {
    // Private windows can refuse storage; the account copy still has it.
  }
}

type Row = { app: string; data: Record<string, unknown> }

/** What each app's synced progress says is done (see each app's account/merge.ts for the shapes). */
export function doneFrom(rows: Row[]): Done {
  const done: Done = { dsa: {}, reviews: [], structura: {}, schemata: {} }
  const of = (app: string) => rows.find((r) => r.app === app)?.data ?? {}

  const s = of('structura') as { topics?: Record<string, { lessonDone?: boolean; completed?: boolean; completedAt?: number; updatedAt?: number }> }
  for (const [id, t] of Object.entries(s.topics ?? {}))
    if (t.lessonDone || t.completed) done.structura[id] = t.completedAt ?? t.updatedAt ?? Date.now()

  const a = of('dsa-atlas') as {
    checklist?: { id: string; done: boolean; doneAt?: number | null; updatedAt?: number }[]
    problems?: { id: string; title: string; review?: { nextDue?: number; lastSeen?: number | null } }[]
  }
  for (const c of a.checklist ?? []) if (c.done) done.dsa[c.id] = c.doneAt ?? c.updatedAt ?? Date.now()
  for (const p of a.problems ?? [])
    if (typeof p.review?.nextDue === 'number') done.reviews.push({ id: p.id, title: p.title, nextDue: p.review.nextDue, lastSeen: p.review.lastSeen ?? null })

  const m = of('schemata') as { solved?: Record<string, string>; lessonsRead?: Record<string, string> }
  for (const [id, at] of Object.entries(m.solved ?? {})) done.schemata[`q:${id}`] = time(at) ?? Date.now()
  for (const [id, at] of Object.entries(m.lessonsRead ?? {})) done.schemata[`lesson:${id}`] = time(at) ?? Date.now()
  return done
}

/** "Open" goes through Studia's login, so the app gets your session on its own site. */
function openUrl(item: Item) {
  if (!item.url) return ''
  const app = appById(item.app)
  return configured && app ? `/login?app=${app.id}&next=${encodeURIComponent(item.url)}` : item.url
}

const COLORS: Record<string, string> = { structura: '#a78bfa', 'dsa-atlas': '#34d399', schemata: '#38bdf8', studia: '#557c72' }
const APP_NAME: Record<string, string> = { structura: 'Structura', 'dsa-atlas': 'DSA Atlas', schemata: 'Schemata', studia: 'Studia' }

export interface TodayData {
  date: string
  items: Item[]
  next: { date: string; items: Item[] }[]
  done: Done
  state: StudiaState
}

/** Loads progress and Studia's row, makes (or reuses) today's list and saves it. */
export async function loadToday(supabase: SupabaseClient, session: Session, now = Date.now()): Promise<TodayData> {
  const realToday = dayOf(now)
  // Before the start, show day 1 as a preview.
  const date = realToday < START ? START : realToday > GOAL ? GOAL : realToday
  const { data } = await supabase.from('app_progress').select('app, data').eq('user_id', session.user.id)
  const rows = (data ?? []) as Row[]
  const done = doneFrom(rows)
  const remote = rows.find((r) => r.app === 'studia')?.data as StudiaState | undefined
  let state = remote?.version === 1 ? mergeState(loadLocal(), remote) : loadLocal()
  const t = today(date, done, state)
  if (t.made && realToday >= START) state = { ...state, days: { ...state.days, [date]: t.items } }
  state = prune(state, date, done)
  state = { ...state, habits: settle(state.habits ?? emptyHabits(realToday), realToday) }
  await save(supabase, session, state)
  return { date, items: t.items, next: forecast(date, t.items, done, state), done, state }
}

/** Studia's row on its own, merged from this device and the account, without making a day's list (for /work). */
export async function loadState(supabase: SupabaseClient, session: Session): Promise<StudiaState> {
  const { data } = await supabase.from('app_progress').select('data').eq('user_id', session.user.id).eq('app', 'studia').maybeSingle()
  const remote = data?.data as StudiaState | undefined
  return remote?.version === 1 ? mergeState(loadLocal(), remote) : loadLocal()
}

/** Saves Studia's row locally and to your account. Before the owner runs the 'studia' migration, the account refuses it; the local copy still works. */
export async function save(supabase: SupabaseClient, session: Session, state: StudiaState) {
  saveLocal(state)
  const { error } = await supabase
    .from('app_progress')
    .upsert({ user_id: session.user.id, app: 'studia', data: state, updated_at: new Date().toISOString() })
  if (error) console.info('Studia plan: saved on this device only:', error.message)
}

/** A hand-drawn ring (sketch.ts) that fills as the day's items get done. */
const ring = (done: number, total: number) =>
  `<div class="ring" data-sketch="ring" data-value="${total ? (done / total).toFixed(3) : 0}" aria-hidden="true"><b>${done}/${total}</b><small>done</small></div>`

/** Monday to Sunday of this week: each day's share done (past), today, and what's planned (ahead). */
function week(d: TodayData) {
  const { date, done, state } = d
  const monday = addDays(date, -((new Date(`${date}T12:00:00`).getDay() + 6) % 7))
  return `<ol class="week" aria-label="This week">${Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i)
    let cls = 'is-ahead'
    let label = ''
    const kept = day === date ? d.items : state.days[day]
    const h = state.history[day]
    const count = kept ? [kept.filter((x) => doneAt(x, done, state, day) !== null).length, kept.length] : h
    if (day < START || day > GOAL) cls = 'is-off'
    else if (day < date) {
      cls = count && count[1] ? (count[0] === count[1] ? 'is-full' : count[0] ? 'is-part' : 'is-miss') : 'is-miss'
      label = count ? `${count[0]} of ${count[1]} done` : 'no list'
    } else if (day === date) {
      cls = `is-today${count && count[1] && count[0] === count[1] ? ' is-full' : ''}`
      label = count ? `${count[0]} of ${count[1]} done` : ''
    } else {
      const n = d.next.find((x) => x.date === day)?.items.length
      label = n ? `${n} planned` : ''
    }
    return `<li class="${cls}" title="${esc(fmt(day, { weekday: 'long', day: 'numeric', month: 'short' }))}${label ? `: ${label}` : ''}">
      <span>${esc(fmt(day, { weekday: 'narrow' }))}</span><b>${esc(fmt(day, { day: 'numeric' }))}</b></li>`
  }).join('')}</ol>`
}

/** Which day the habit ticks go to: today, or yesterday (if you forgot to log it). */
export type HabitView = 'today' | 'yesterday'

const HABIT_COLOR = '#d9694f'

/** The daily habits card: a 30-hole punch card, the day's habits, and editing. */
export function renderHabits(h: Habits, now = Date.now(), view: HabitView = 'today'): string {
  const date = dayOf(now)
  const day = view === 'today' ? date : addDays(date, -1)
  const p = progress(h, date)
  const msg = p.finished
    ? `All ${ROUND} days done. Change your habits or start a new round below.`
    : p.todayFull
      ? `Today is done. Day ${p.done + 1} starts tomorrow.`
      : p.done === 0
        ? 'Do the small version. That still counts.'
        : `Finish today's habits to punch day ${p.done + 1}.`
  const note = p.finished || p.todayFull || !p.missed
    ? ''
    : p.missed === 1
      ? `You missed yesterday. That's fine: today is still day ${p.day}. Just don't miss two in a row.`
      : `Welcome back. Nothing is lost: you're on day ${p.day}. Start with the smallest habit.`
  const holes = Array.from({ length: ROUND }, (_, i) => {
    const cls = i < p.done ? 'is-done' : i === p.done && !p.finished ? 'is-now' : ''
    return `<li class="${cls}" aria-label="Day ${i + 1}${i < p.done ? ', done' : ''}">${i + 1}</li>`
  }).join('')
  const count = doneCount(h, day)
  const row = (t: { id: string; name: string }) => {
    const on = dayFull(h, day) || isOn(h, day, t.id)
    return `<li class="task${on ? ' is-done' : ''}" style="--app:${HABIT_COLOR}">
      <button type="button" class="tick" data-sketch="tick" data-habit="${esc(t.id)}" aria-pressed="${on}" aria-label="${esc(t.name)}: ${on ? 'done' : 'not done'}" title="${on ? 'Untick' : 'Tick it off'}"></button>
      <div class="task-text"><strong>${esc(t.name)}</strong></div></li>`
  }
  const edit = (t: { id: string; name: string }) =>
    `<li><input type="text" data-habit-name="${esc(t.id)}" value="${esc(t.name)}" maxlength="80" aria-label="Habit" /><button type="button" class="btn" data-habit-rm aria-label="Remove ${esc(t.name)}">Remove</button></li>`
  return `<section class="card habits" style="--app:${HABIT_COLOR}">
    <div class="habit-head">
      <div><h2>Daily habits</h2><p class="muted">${esc(msg)}</p></div>
      <p class="habit-day"><b>Day ${p.day}</b><span>of ${ROUND}</span></p>
    </div>
    <ol class="holes" aria-label="${p.done} of ${ROUND} days done">${holes}</ol>
    ${note ? `<p class="habit-note">${esc(note)}</p>` : ''}
    <div class="row seg" role="group" aria-label="Which day to tick">
      <button type="button" class="btn" data-habit-day="today" aria-pressed="${view === 'today'}">Today</button>
      <button type="button" class="btn" data-habit-day="yesterday" aria-pressed="${view === 'yesterday'}">Forgot yesterday?</button>
    </div>
    <ul class="tasks">${h.tasks.map(row).join('')}</ul>
    <p class="fine">${view === 'today' ? 'Today' : 'Yesterday'}: ${count} of ${h.tasks.length} done. A day counts once every habit is ticked. Missing a day never resets your count.</p>
    <details class="habit-edit">
      <summary>Edit my habits</summary>
      <p class="muted">Keep each one small enough to do on a bad day.</p>
      <ul id="habit-list">${h.tasks.map(edit).join('')}</ul>
      <p class="row"><button type="button" class="btn" id="habit-add">Add a habit</button><button type="button" class="btn primary" id="habit-save">Save habits</button><button type="button" class="btn" id="habit-restart">Start a new round</button></p>
      <p class="habit-confirm" id="habit-confirm" hidden>This clears every punched day and starts again at day 1. Your habits stay.
        <span class="row"><button type="button" class="btn" id="habit-yes">Clear and start again</button><button type="button" class="btn" id="habit-no">Keep my days</button></span></p>
    </details>
  </section>`
}


/** Today's reason: one perk of the next job, a different one each day, linking to /why. */
function whyCard(date: string) {
  const p = perkOfDay(date)
  return `<a class="why-today card" href="/why"><span class="perk-icon" aria-hidden="true">${p.icon}</span><span><span class="eyebrow">Why you're doing this</span><strong>${esc(p.title)}</strong><span class="muted">${esc(p.scene)}</span></span></a>`
}

export function renderToday(d: TodayData, now = Date.now(), habitView: HabitView = 'today'): string {
  const { date, items, done, state } = d
  const preview = dayOf(now) < START
  const phase = phaseOf(date)
  const dayN = daysBetween(START, date) + 1
  const total = daysBetween(START, GOAL) + 1
  const finished = items.filter((i) => doneAt(i, done, state, date) !== null).length
  const s = streak(date, done, state)
  const p = pace(date, done, state)
  const left = Math.max(0, daysBetween(dayOf(now) < START ? START : dayOf(now), GOAL))

  const row = (i: Item) => {
    const at = doneAt(i, done, state, date)
    const auto = at !== null && !(state.ticks[i.key] > 0)
    const url = openUrl(i)
    return `<li class="task${at !== null ? ' is-done' : ''}" style="--app:${COLORS[i.app]}">
      <button type="button" class="tick" data-sketch="tick" data-key="${esc(i.key)}" aria-pressed="${at !== null}" ${auto ? `disabled title="Done in ${esc(APP_NAME[i.app])}"` : `title="${at !== null ? 'Untick' : 'Tick it off'}"`} aria-label="${esc(i.title)}: ${at !== null ? 'done' : 'not done'}"></button>
      <div class="task-text">
        <span class="chip">${esc(APP_NAME[i.app])}${i.kind.endsWith('-review') ? ' · Revise' : ''}</span>
        <strong>${url ? `<a href="${esc(url)}">${esc(i.title)}</a>` : esc(i.title)}</strong>
        <span class="muted">${esc(i.detail.replace(/^Revise · /, ''))}</span>
      </div>
      ${url ? `<a class="open" href="${esc(url)}" aria-label="Open ${esc(i.title)} in ${esc(APP_NAME[i.app])}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : ''}
    </li>`
  }

  const bar = (label: string, x: { done: number; total: number; behind: number }, color: string) => `
    <div class="pace-row" style="--app:${color}">
      <div class="pace-label"><strong>${label}</strong><span>${x.done}/${x.total}${x.done >= x.total ? ' · all done' : x.behind ? ` · <b class="behind">${x.behind} behind</b>` : ' · on track'}</span></div>
      <span class="bar" data-sketch="bar" data-value="${(x.done / x.total).toFixed(3)}"></span>
    </div>`

  const tomorrow = d.next[0]
  return `
    <section class="hero-card">
      <div class="hero-text">
        <p class="eyebrow">${esc(fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <h1>${preview ? 'Starts tomorrow' : finished && finished === items.length ? 'All done today' : 'Today'}</h1>
        <p class="hero-meta"><span class="pill">Day ${dayN} of ${total}</span><span class="pill">Phase ${phase.n} · ${esc(phase.name)}</span>${s ? `<span class="pill hot">🔥 ${s}-day streak</span>` : ''}</p>
        <p class="hero-sub">${left} days to 1 August · ${esc(phase.about)}</p>
      </div>
      ${ring(finished, items.length)}
    </section>
    ${whyCard(date)}
    ${week(d)}
    <ul class="tasks">${items.map(row).join('')}</ul>
    <p class="fine center-text">Tasks tick themselves when you finish them in the app. Tick the rest by hand. Anything left moves to tomorrow.</p>
    ${renderHabits(d.state.habits ?? emptyHabits(dayOf(now)), now, habitView)}
    ${tomorrow ? `<section class="card"><h2>Tomorrow · ${esc(fmt(tomorrow.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</h2><ul class="mini">${tomorrow.items.map((i) => `<li style="--app:${COLORS[i.app]}"><span class="dot"></span>${i.kind.endsWith('-review') ? 'Revise: ' : ''}${esc(i.title)} <span class="muted">· ${esc(APP_NAME[i.app])}</span></li>`).join('')}</ul></section>` : ''}
    <section class="card">
      <h2>Progress to 1 August</h2>
      ${bar('DSA Atlas · problems', p.dsa, COLORS['dsa-atlas'])}
      ${bar('Structura · topics', p.structura, COLORS.structura)}
      ${bar('Schemata · lessons and questions', p.schemata, COLORS.schemata)}
    </section>
    <div id="notify"></div>
    <section class="card">
      <h2>The four phases</h2>
      <ol class="phases">${PHASES.map((x, i) => {
        const from = i === 0 ? START : addDays(PHASES[i - 1].until, 1)
        return `<li class="${x.n === phase.n ? 'is-now' : date > x.until ? 'is-past' : ''}"><strong>${x.n}. ${esc(x.name)}</strong><span class="muted">${esc(fmt(from, { day: 'numeric', month: 'short' }))} → ${esc(fmt(x.until, { day: 'numeric', month: 'short' }))}</span><span>${esc(x.about)}</span></li>`
      }).join('')}</ol>
    </section>
    <p class="row center-row"><a class="btn" href="/interviews">Interviews, round by round</a><a class="btn" href="/why">Why you're doing this</a></p>
    <section class="card">
      <h2>Calendar</h2>
      <p class="muted">Three repeating events, at 11:00, 17:00 and 21:30 until 1 August, each with a link to this page.</p>
      <p class="row"><a class="btn" href="/studia-plan.ics" download>Add to calendar (.ics)</a></p>
    </section>`
}

/** A hand tick: ticked now, or unticked (minus the time, so the latest change wins on every device). */
export function toggle(state: StudiaState, key: string, now = Date.now()): StudiaState {
  const on = (state.ticks[key] ?? 0) > 0
  return { ...state, ticks: { ...state.ticks, [key]: on ? -now : now } }
}
