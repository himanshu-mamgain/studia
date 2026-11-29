import { animate, stagger, utils } from 'animejs'
import { createDrawable } from 'animejs/svg'
import { daysBetween, dayOf, GOAL, START } from './plan.ts'
import { COMPANIES, COMPANIES_CHECKED, PERKS, type Company } from './perks.ts'
import { sketchAll } from './sketch.ts'

// The Why page (/why): the job at the end of the plan, made worth wanting. A countdown to
// 1 August, the perks of the next job, and your own reasons, which stay on this device. Today's
// page shows one perk a day from perks.ts (perkOfDay), so the reason is in front of you every day.
// Animated with anime.js: the countdown counts up, the cards rise in, and their hand-drawn
// outlines draw themselves. With "reduce motion" on, it all simply appears.

const MINE = 'studia:my-perks'
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function mine(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(MINE) ?? '[]')
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function saveMine(list: string[]) {
  try {
    localStorage.setItem(MINE, JSON.stringify(list))
  } catch {
    // Storage blocked: the list lasts until the page closes.
  }
}

export function renderWhy(now = Date.now()): string {
  const today = dayOf(now)
  const left = Math.max(0, daysBetween(today < START ? START : today, GOAL))
  return `
    <section class="why-hero hero-card">
      <div class="hero-text">
        <p class="eyebrow">Your next job</p>
        <h1><span class="why-count" data-to="${left}">${left}</span> days</h1>
        <p class="hero-sub">until 1 August 2027. Every item you tick today is one step closer to the life below.</p>
      </div>
    </section>
    <ul class="perks">${PERKS.map(
      (p) => `<li class="card perk">
        <span class="perk-icon" aria-hidden="true">${p.icon}</span>
        <div><h2>${esc(p.title)}</h2><p>${esc(p.scene)}</p>${p.number ? `<p class="perk-number">${esc(p.number)}</p>` : ''}</div>
      </li>`,
    ).join('')}</ul>
    <section class="co-head">
      <h2>Where it could be</h2>
      <p class="muted">The companies on your list, with what their employees report. Closest to a 5-day week with hybrid work first. Checked ${COMPANIES_CHECKED}; ask HR, as policies change.</p>
    </section>
    <ul class="companies">${COMPANIES.map(company).join('')}</ul>
    <section class="card mine">
      <h2>Your own reasons</h2>
      <p class="muted">Write what you'll do with the new job: a place, a person, a thing. They stay on this device.</p>
      <ul class="mine-list" id="mine-list"></ul>
      <form class="mine-add" id="mine-add"><input id="mine-text" maxlength="140" placeholder="Take my parents to Goa in March" aria-label="A reason of your own" /><button type="submit" class="btn primary">Add</button></form>
    </section>
    <a class="today-link" href="/today"><span><strong>Earn it today</strong><br /><span class="muted">Your checklist for today across all three apps.</span></span><span aria-hidden="true">→</span></a>
    <p class="row center-row"><a class="btn" href="/interviews">How the interviews work</a></p>`
}

function company(c: Company): string {
  const bar = c.work
    ? `<div class="co-work" role="img" aria-label="${c.work.office}% office, ${c.work.hybrid}% hybrid, ${c.work.remote}% remote">
        <span class="w-office" style="width:${c.work.office}%"></span><span class="w-hybrid" style="width:${c.work.hybrid}%"></span><span class="w-remote" style="width:${c.work.remote}%"></span>
      </div>
      <p class="co-legend"><span><i class="w-office"></i>Office ${c.work.office}%</span><span><i class="w-hybrid"></i>Hybrid ${c.work.hybrid}%</span><span><i class="w-remote"></i>Remote ${c.work.remote}%</span><span class="muted">· ${c.work.reviews} reviews</span></p>`
    : ''
  return `<li class="card co">
    <div class="co-top"><h3>${esc(c.name)}</h3><span class="muted">${esc(c.city)}</span></div>
    <p class="co-high">${esc(c.highlight)}</p>
    ${bar}
    ${c.week ? `<p class="co-week"><b>${c.week.days}</b> · reported by ${c.week.share}% of employees</p>` : ''}
    <p class="co-perks">${c.perks.map((p) => `<span class="pill-soft">${esc(p)}</span>`).join('')}</p>
    ${c.note ? `<p class="co-note">${esc(c.note)}</p>` : ''}
    <p class="co-links"><a class="btn small-btn" href="${esc(c.careers)}" target="_blank" rel="noreferrer">Open roles →</a>${c.sources
      .map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noreferrer">${esc(x.label)}</a>`)
      .join(' · ')}</p>
  </li>`
}

/** Wires the page: your own reasons, and the animation. */
export function mountWhy(root: HTMLElement) {
  const list = root.querySelector<HTMLUListElement>('#mine-list')!
  const draw = () => {
    const items = mine()
    list.innerHTML = items.length
      ? items.map((t, i) => `<li><span>✨ ${esc(t)}</span><button type="button" class="mine-remove" data-i="${i}" aria-label="Remove">×</button></li>`).join('')
      : '<li class="muted">Nothing yet. What would make the hard days worth it?</li>'
    list.querySelectorAll<HTMLButtonElement>('.mine-remove').forEach((b) =>
      b.addEventListener('click', () => {
        saveMine(mine().filter((_, i) => i !== Number(b.dataset.i)))
        draw()
      }),
    )
  }
  draw()
  root.querySelector<HTMLFormElement>('#mine-add')!.addEventListener('submit', (e) => {
    e.preventDefault()
    const input = root.querySelector<HTMLInputElement>('#mine-text')!
    const text = input.value.trim()
    if (!text) return
    saveMine([...mine(), text].slice(-12))
    input.value = ''
    draw()
  })

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // The countdown counts up to the number of days left.
  const count = root.querySelector<HTMLElement>('.why-count')
  if (count) {
    const to = Number(count.dataset.to) || 0
    const tween = { n: 0 }
    count.textContent = '0'
    animate(tween, { n: to, duration: 1600, ease: 'outExpo', modifier: utils.round(0), onUpdate: () => (count.textContent = String(tween.n)) })
  }
  // The perk cards rise in, one after another.
  const cards = root.querySelectorAll<HTMLElement>('.perk, .co, .mine, .today-link')
  animate(cards, { opacity: [0, 1], translateY: [22, 0], duration: 700, delay: stagger(90, { start: 250 }), ease: 'outCubic' })
  // Then their hand-drawn outlines draw themselves (sketch.ts draws them a frame later).
  requestAnimationFrame(() => {
    sketchAll(root)
    const paths = root.querySelectorAll<SVGPathElement>('.perk svg.sketch path, .co svg.sketch path, .mine svg.sketch path')
    if (paths.length) animate(createDrawable(paths), { draw: ['0 0', '0 1'], duration: 1100, delay: stagger(12, { start: 300 }), ease: 'inOutSine' })
  })
}
