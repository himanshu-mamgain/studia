import { addWork, listWork, parseBlocks, removeWork, PROMPT, sizeOf, toMarkdown, topicsFor, type WorkEntry, type WorkLog } from './work.ts'

// The /work page: paste box, the list, search and project filters. The data lives in work.ts.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const LIMIT = 500 * 1024
const fmt = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** "- " lines become a list; other lines are paragraphs. */
function body(text: string) {
  const out: string[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`)
    list = []
  }
  for (const line of text.split('\n')) {
    const bullet = /^[-*•]\s+(.*)$/.exec(line)
    if (bullet) list.push(bullet[1])
    else {
      flush()
      if (line.trim()) out.push(`<p>${esc(line)}</p>`)
    }
  }
  flush()
  return out.join('')
}

function card(e: WorkEntry) {
  const topics = topicsFor(e)
  return `<article class="card work-entry" data-id="${esc(e.id)}">
    <p class="muted work-meta">${esc(fmt(e.date))}${e.project ? ` · <b>${esc(e.project)}</b>` : ''}</p>
    <h2>${esc(e.title)}</h2>
    ${e.tags.length ? `<p class="work-tags">${e.tags.map((t) => `<button type="button" class="work-chip" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}</p>` : ''}
    ${e.context ? `<p class="work-context">${esc(e.context)}</p>` : ''}
    ${e.learned ? `<div class="work-learned">${body(e.learned)}</div>` : ''}
    ${e.takeaway ? `<blockquote>${esc(e.takeaway)}</blockquote>` : ''}
    ${topics.length ? `<p class="work-topics">Read more in Structura: ${topics.map((t) => `<a href="${esc(t.url)}" target="_blank" rel="noreferrer">${esc(t.title)}</a>`).join(' · ')}</p>` : ''}
    <p class="work-actions"><button type="button" class="btn work-delete">Delete</button></p>
  </article>`
}

export function renderWork() {
  return `<section class="card">
      <h1>Work log</h1>
      <p class="muted">What you learn on your office projects. Only you can see it: it's kept in your own Studia row, not in any repo or public page.</p>
    </section>
    <section class="card work-add">
      <h2>Add from office Claude</h2>
      <p class="muted">Ask office Claude to "log this". It writes a block that starts with <code>--- studia learning ---</code>. Paste one or more blocks here.</p>
      <textarea id="work-paste" rows="8" placeholder="--- studia learning ---&#10;date: 2026-12-06&#10;project: …&#10;title: …&#10;tags: postgres, idempotency&#10;context: …&#10;learned:&#10;- …&#10;takeaway: …&#10;--- end ---"></textarea>
      <p class="error" id="work-status" role="status"></p>
      <p class="work-buttons"><button type="button" class="btn primary" id="work-add">Add</button><button type="button" class="btn" id="work-prompt">Copy the prompt for office Claude</button></p>
      <details><summary>What the prompt says</summary><pre class="work-prompt">${esc(PROMPT)}</pre></details>
    </section>
    <section class="card" id="work-secret"></section>
    <section class="work-filter">
      <input type="search" id="work-search" placeholder="Search titles, tags, notes" aria-label="Search the work log" />
      <p class="work-projects" id="work-projects"></p>
    </section>
    <div id="work-list" class="work-list"></div>
    <p class="work-footer"><button type="button" class="btn" id="work-export">Download as Markdown</button> <span class="muted" id="work-size"></span></p>`
}

/** Wires the page. `get` returns the current log; `set` saves a new one. */
export function mountWork(root: HTMLElement, get: () => WorkLog | undefined, set: (log: WorkLog) => Promise<void>): () => void {
  const list = root.querySelector<HTMLDivElement>('#work-list')!
  const search = root.querySelector<HTMLInputElement>('#work-search')!
  const projectsBox = root.querySelector<HTMLParagraphElement>('#work-projects')!
  const status = root.querySelector<HTMLParagraphElement>('#work-status')!
  let project = ''

  const draw = () => {
    const all = listWork(get())
    const projects = [...new Set(all.map((e) => e.project).filter(Boolean))]
    projectsBox.innerHTML = projects.length > 1
      ? ['', ...projects].map((p) => `<button type="button" class="work-chip${p === project ? ' on' : ''}" data-project="${esc(p)}">${p ? esc(p) : 'All projects'}</button>`).join('')
      : ''
    const q = search.value.trim().toLowerCase()
    const shown = all.filter(
      (e) => (!project || e.project === project) && (!q || [e.title, e.project, e.context, e.learned, e.takeaway, ...e.tags].join(' ').toLowerCase().includes(q)),
    )
    list.innerHTML = shown.length
      ? shown.map(card).join('')
      : `<p class="card muted">${all.length ? 'Nothing matches.' : 'No learnings yet. Copy the prompt for office Claude, then paste its first block above.'}</p>`
    const bytes = sizeOf(get())
    root.querySelector('#work-size')!.textContent = `${all.length} ${all.length === 1 ? 'learning' : 'learnings'} · ${Math.ceil(bytes / 1024)} KB of about 450 KB`
  }

  root.querySelector('#work-add')!.addEventListener('click', async () => {
    const box = root.querySelector<HTMLTextAreaElement>('#work-paste')!
    const { entries, problems } = parseBlocks(box.value)
    if (!entries.length) {
      status.textContent = problems[0] ?? 'Paste a block from office Claude first.'
      return
    }
    const next = addWork(get(), entries)
    if (sizeOf(next) > LIMIT * 0.9) {
      status.textContent = 'The work log is nearly full. Download it as Markdown, then delete old learnings.'
      return
    }
    await set(next)
    box.value = ''
    status.textContent = `Added ${entries.length} ${entries.length === 1 ? 'learning' : 'learnings'}.${problems.length ? ` ${problems.join(' ')}` : ''}`
    draw()
  })

  root.querySelector('#work-prompt')!.addEventListener('click', async (e) => {
    const button = e.currentTarget as HTMLButtonElement
    try {
      await navigator.clipboard.writeText(PROMPT)
      button.textContent = 'Copied ✓'
    } catch {
      button.textContent = 'Open "What the prompt says" and copy it'
    }
    setTimeout(() => (button.textContent = 'Copy the prompt for office Claude'), 2500)
  })

  root.querySelector('#work-export')!.addEventListener('click', () => {
    const blob = new Blob([toMarkdown(get())], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `work-log-${new Date().toISOString().slice(0, 10)}.md`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  })

  search.addEventListener('input', draw)
  projectsBox.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-project]')
    if (!b) return
    project = b.dataset.project ?? ''
    draw()
  })

  list.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement
    const tag = target.closest<HTMLButtonElement>('[data-tag]')
    if (tag) {
      search.value = tag.dataset.tag ?? ''
      draw()
      return
    }
    const del = target.closest<HTMLButtonElement>('.work-delete')
    if (!del) return
    // Two taps, so a stray tap doesn't lose a learning.
    if (del.dataset.armed !== '1') {
      del.dataset.armed = '1'
      del.textContent = 'Tap again to delete'
      setTimeout(() => {
        del.dataset.armed = ''
        del.textContent = 'Delete'
      }, 3000)
      return
    }
    const id = del.closest<HTMLElement>('[data-id]')!.dataset.id!
    const log = get()
    if (log) await set(removeWork(log, id))
    draw()
  })

  draw()
  return draw
}

