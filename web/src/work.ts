import content from './content.json'

// The work log (/work): what you learn on your office projects, kept in your own Studia row
// (StudiaState.work), which row-level security lets only you read. Nothing here is in the repo
// or the build. Office Claude writes each learning as a paste block (PROMPT below), and you paste
// it in: no token or login is needed on the office machine.

export interface WorkEntry {
  id: string
  /** The day it happened, YYYY-MM-DD. */
  date: string
  project: string
  title: string
  tags: string[]
  /** The situation, in a line or two. */
  context: string
  /** What you learned: the body, as written (lines starting "- " are bullets). */
  learned: string
  /** The one line to remember. */
  takeaway: string
  /** Last change, so the newest edit or delete wins on every device. */
  updatedAt: number
  /** Deleted entries are kept as a marker, so another device doesn't bring them back. */
  deleted?: true
}

export interface WorkLog {
  version: 1
  entries: Record<string, WorkEntry>
}

export const emptyWork = (): WorkLog => ({ version: 1, entries: {} })

/** Every entry from both copies; for the same id, the one changed last wins (deletes included). */
export function mergeWork(a: WorkLog | undefined, b: WorkLog | undefined): WorkLog | undefined {
  if (!a) return b
  if (!b) return a
  const entries = { ...b.entries }
  for (const [id, e] of Object.entries(a.entries)) if (!entries[id] || e.updatedAt > entries[id].updatedAt) entries[id] = e
  return { version: 1, entries }
}

/** Live entries, newest first. */
export const listWork = (log: WorkLog | undefined) =>
  Object.values(log?.entries ?? {})
    .filter((e) => !e.deleted)
    .sort((x, y) => y.date.localeCompare(x.date) || y.updatedAt - x.updatedAt)

export const removeWork = (log: WorkLog, id: string, now = Date.now()): WorkLog => {
  const e = log.entries[id]
  if (!e) return log
  // Keep only what's needed to remember the delete; the text goes.
  return { version: 1, entries: { ...log.entries, [id]: { ...e, project: '', title: '', tags: [], context: '', learned: '', takeaway: '', deleted: true, updatedAt: now } } }
}

export const addWork = (log: WorkLog | undefined, entries: WorkEntry[]): WorkLog => {
  const next = { ...(log ?? emptyWork()).entries }
  for (const e of entries) next[e.id] = e
  return { version: 1, entries: next }
}

// ---------- The paste block ----------

export const START = '--- studia learning ---'
export const END = '--- end ---'

/** What to give office Claude once (or keep as a project instruction there). */
export const PROMPT = `When I say "log this" (or at the end of a task I ask you to log), write what I learned as a Studia learning block, exactly in this format, in a code block so I can copy it:

${START}
date: YYYY-MM-DD
project: <project name, no client secrets>
title: <one line: what the learning is about>
tags: <3 to 6 comma-separated tags, lower case, e.g. postgres, idempotency, kafka>
context: <one or two sentences: the situation or problem>
learned:
- <a point, in plain words>
- <another point: the why, a number, a gotcha>
takeaway: <one sentence to remember>
${END}

Rules:
- Write in simple English, short sentences.
- Keep out anything confidential: no customer names, no keys, tokens, passwords, internal URLs, or company code. Describe the idea, not the code.
- One block per learning; several blocks are fine.`

const FIELD = /^(date|project|title|tags|context|learned|takeaway)\s*:\s*(.*)$/i

export interface Parsed {
  entries: WorkEntry[]
  /** Blocks that couldn't be read, and why. */
  problems: string[]
}

/** Reads every block in a paste. Works without the markers too, if the text is one block. */
export function parseBlocks(text: string, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)): Parsed {
  const clean = text.replace(/\r\n/g, '\n').replace(/^```[a-z]*\n?|```$/gim, '')
  const parts = clean.includes(START.slice(0, 20))
    ? clean.split(/-{3}\s*studia learning\s*-{3}/i).slice(1).map((p) => p.split(/-{3}\s*end\s*-{3}/i)[0])
    : [clean]
  const entries: WorkEntry[] = []
  const problems: string[] = []
  parts.forEach((part, i) => {
    const fields: Record<string, string> = {}
    let key = ''
    for (const line of part.split('\n')) {
      const m = FIELD.exec(line.trim())
      if (m) {
        key = m[1].toLowerCase()
        fields[key] = m[2].trim()
      } else if (key && line.trim()) {
        fields[key] = (fields[key] ? `${fields[key]}\n` : '') + line.trim()
      }
    }
    const title = (fields.title ?? '').slice(0, 160)
    if (!title) {
      problems.push(`Block ${i + 1} has no "title:" line.`)
      return
    }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(fields.date ?? '') ? fields.date : today
    entries.push({
      id: `w${now.toString(36)}${i}`,
      date,
      project: (fields.project ?? '').slice(0, 80),
      title,
      tags: (fields.tags ?? '')
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter(Boolean)
        .slice(0, 8),
      context: (fields.context ?? '').slice(0, 1000),
      learned: (fields.learned ?? '').slice(0, 4000),
      takeaway: (fields.takeaway ?? '').slice(0, 300),
      updatedAt: now,
    })
  })
  return { entries, problems }
}

// ---------- Links to Structura ----------

const STRUCTURA = 'https://himanshu-mamgain.github.io/structura'
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Structura topics whose title or id shows up in the entry's tags or title, at most 3. */
export function topicsFor(e: Pick<WorkEntry, 'title' | 'tags'>) {
  const hay = ` ${words([e.title, ...e.tags].join(' '))} `
  return content.structura
    .filter((t) => {
      const title = words(t.title)
      const id = words(t.id.replace(/-/g, ' '))
      return (title.length > 3 && hay.includes(` ${title} `)) || (id.length > 3 && hay.includes(` ${id} `)) || e.tags.includes(t.id)
    })
    .slice(0, 3)
    .map((t) => ({ title: t.title, url: `${STRUCTURA}/topic/${t.id}/?read` }))
}

/** The whole log as Markdown, for a backup or for reading elsewhere. */
export function toMarkdown(log: WorkLog | undefined) {
  const lines = ['# Work log', '']
  for (const e of listWork(log)) {
    lines.push(`## ${e.title}`, '', `${e.date}${e.project ? ` · ${e.project}` : ''}${e.tags.length ? ` · ${e.tags.map((t) => `#${t}`).join(' ')}` : ''}`, '')
    if (e.context) lines.push(e.context, '')
    if (e.learned) lines.push(e.learned, '')
    if (e.takeaway) lines.push(`> ${e.takeaway}`, '')
  }
  return lines.join('\n')
}

/** Bytes the log takes in the row (the row is capped at 500 KB). */
export const sizeOf = (log: WorkLog | undefined) => new TextEncoder().encode(JSON.stringify(log ?? {})).length
