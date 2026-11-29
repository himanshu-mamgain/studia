// Daily habits on the Today page: a few small things to do every day (wake up, plank, learn,
// move), counted in rounds of 30 days.
//
// The rule that matters: **a missed day never resets anything.** The day number only goes up
// when you finish a day's habits. Miss Tuesday and Wednesday is still the same day number, so
// you carry on where you stopped. You can also tick yesterday's habits, if you did them but
// forgot to log them.
//
// Kept in Studia's own row (StudiaState.habits), so it follows you to every device.
// Pure functions only: no DOM, no network. Tested in habits.test.ts.

export const ROUND = 30

export interface Habit {
  id: string
  name: string
}

export interface Habits {
  /** The habits, in order. */
  tasks: Habit[]
  /** When the list was last changed (epoch ms), so the newest list wins on every device. */
  tasksAt: number
  /** `<date>|<habit id>` → when ticked (epoch ms), or minus when unticked: the latest change wins. Today and yesterday only. */
  ticks: Record<string, number>
  /** Older days when every habit was done. */
  full: Record<string, true>
  /** The day this round started (YYYY-MM-DD); "Start over" moves it to today. */
  from: string
  /** When the round was started (epoch ms), so the newest restart wins on every device. */
  fromAt: number
}

export const DEFAULT_HABITS: Habit[] = [
  { id: 'wake', name: 'Wake up by 6:30' },
  { id: 'plank', name: 'Plank: 5 minutes' },
  { id: 'learn', name: 'Learn: 15 minutes' },
  { id: 'move', name: 'Move: gym or a 20-minute walk' },
]

export const emptyHabits = (date: string): Habits => ({ tasks: DEFAULT_HABITS.map((t) => ({ ...t })), tasksAt: 0, ticks: {}, full: {}, from: date, fromAt: 0 })

// Dates as YYYY-MM-DD (the same as plan.ts; kept here so the two files don't import each other).
const utc = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))
const addDays = (date: string, n: number) => new Date(utc(date) + n * 86400000).toISOString().slice(0, 10)
const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86400000)

const tickKey = (date: string, id: string) => `${date}|${id}`

export const isOn = (h: Habits, date: string, id: string) => (h.ticks[tickKey(date, id)] ?? 0) > 0

/** Every habit done that day. */
export const dayFull = (h: Habits, date: string) => !!h.full[date] || (h.tasks.length > 0 && h.tasks.every((t) => isOn(h, date, t.id)))

/** How many habits were done that day. */
export const doneCount = (h: Habits, date: string) => (h.full[date] ? h.tasks.length : h.tasks.filter((t) => isOn(h, date, t.id)).length)

/** Tick or untick one habit on `date`. */
export function toggleHabit(h: Habits, date: string, id: string, now = Date.now()): Habits {
  const k = tickKey(date, id)
  return { ...h, ticks: { ...h.ticks, [k]: isOn(h, date, id) ? -now : now } }
}

/** Replaces the list. Blank names are dropped; an empty list goes back to the defaults. */
export function setHabits(h: Habits, list: Habit[], now = Date.now()): Habits {
  const tasks = list.map((t) => ({ id: t.id, name: t.name.trim().slice(0, 80) })).filter((t) => t.name)
  return { ...h, tasks: tasks.length ? tasks : DEFAULT_HABITS.map((t) => ({ ...t })), tasksAt: now }
}

/** Starts a new round today: every punched day is cleared; the habits stay. */
export function restart(h: Habits, date: string, now = Date.now()): Habits {
  return { ...h, ticks: {}, full: {}, from: date, fromAt: now }
}

/**
 * Tidies the record: days before yesterday can't be ticked any more, so each one is kept as
 * "full" or dropped, and its ticks go. Keeps Studia's row small.
 */
export function settle(h: Habits, date: string): Habits {
  const yesterday = addDays(date, -1)
  const full = { ...h.full }
  const ticks: Record<string, number> = {}
  const old = new Set<string>()
  for (const [k, t] of Object.entries(h.ticks)) {
    const d = k.slice(0, 10)
    if (d >= yesterday) ticks[k] = t
    else old.add(d)
  }
  for (const d of old) if (d >= h.from && dayFull(h, d)) full[d] = true
  for (const d of Object.keys(full)) if (d < h.from) delete full[d]
  return { ...h, ticks, full }
}

export interface HabitProgress {
  /** Days finished in this round. */
  done: number
  /** The day number to show: the day you're on now. */
  day: number
  todayFull: boolean
  /** All 30 done. */
  finished: boolean
  /** Days missed since the last finished day (0 = none). */
  missed: number
}

export function progress(h: Habits, date: string): HabitProgress {
  const days = new Set(Object.keys(h.full))
  for (const k of Object.keys(h.ticks)) days.add(k.slice(0, 10))
  const finished = [...days].filter((d) => d >= h.from && d <= date && dayFull(h, d)).sort()
  const done = finished.length
  const todayFull = dayFull(h, date)
  const last = finished.filter((d) => d < date).pop()
  const missed = last && !todayFull ? Math.max(0, daysBetween(last, date) - 1) : 0
  const over = done >= ROUND
  return { done, day: over ? ROUND : todayFull ? done : done + 1, todayFull, finished: over, missed }
}

/** Combines this device's habits with the account's. */
export function mergeHabits(a: Habits | undefined, b: Habits | undefined): Habits | undefined {
  if (!a || !b) return a ?? b
  const round = a.fromAt >= b.fromAt ? a : b
  const list = a.tasksAt >= b.tasksAt ? a : b
  const ticks: Record<string, number> = {}
  for (const src of [a, b])
    for (const [k, t] of Object.entries(src.fromAt === round.fromAt ? src.ticks : {}))
      if (Math.abs(t) > Math.abs(ticks[k] ?? 0)) ticks[k] = t
  const full: Record<string, true> = {}
  for (const src of [a, b]) if (src.fromAt === round.fromAt) for (const d of Object.keys(src.full)) if (d >= round.from) full[d] = true
  return { tasks: list.tasks, tasksAt: list.tasksAt, ticks, full, from: round.from, fromAt: round.fromAt }
}
