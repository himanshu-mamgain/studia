import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { dayFull, emptyHabits, mergeHabits, progress, restart, ROUND, setHabits, settle, toggleHabit, type Habits } from './habits.ts'

/** Ticks every habit on `date`. */
const finish = (h: Habits, date: string, at = 1000) => h.tasks.reduce((x, t) => toggleHabit(x, date, t.id, at), h)

describe('daily habits', () => {
  it('counts a day only when every habit is ticked', () => {
    let h = emptyHabits('2026-11-30')
    h = toggleHabit(h, '2026-11-30', 'wake')
    assert.equal(dayFull(h, '2026-11-30'), false)
    assert.equal(progress(h, '2026-11-30').day, 1)
    h = finish(emptyHabits('2026-11-30'), '2026-11-30')
    assert.deepEqual(progress(h, '2026-11-30'), { done: 1, day: 1, todayFull: true, finished: false, missed: 0 })
  })

  it('never resets after a missed day: it carries on at the next day number', () => {
    let h = emptyHabits('2026-11-30')
    h = finish(h, '2026-11-30')
    h = finish(h, '2026-12-01')
    // 2 and 3 Dec missed.
    h = settle(h, '2026-12-04')
    const p = progress(h, '2026-12-04')
    assert.equal(p.done, 2)
    assert.equal(p.day, 3)
    assert.equal(p.missed, 2)
  })

  it('lets you tick yesterday, and settles older days into "full"', () => {
    let h = emptyHabits('2026-11-30')
    h = finish(h, '2026-11-30')
    h = settle(h, '2026-12-01')
    assert.ok(Object.keys(h.ticks).length > 0, 'yesterday stays tickable')
    h = settle(h, '2026-12-02')
    assert.deepEqual(h.full, { '2026-11-30': true })
    assert.deepEqual(h.ticks, {})
    assert.equal(progress(h, '2026-12-02').done, 1)
  })

  it('stops at 30', () => {
    let h = emptyHabits('2026-11-01')
    for (let i = 1; i <= 31; i++) h = finish(h, `2026-11-${String(i).padStart(2, '0')}`.replace('2026-11-31', '2026-12-01'))
    const p = progress(h, '2026-12-01')
    assert.equal(p.finished, true)
    assert.equal(p.day, ROUND)
  })

  it('starting a new round clears the days but keeps the habits', () => {
    let h = setHabits(emptyHabits('2026-11-30'), [{ id: 'a', name: 'Read 10 pages' }], 5)
    h = finish(h, '2026-11-30')
    h = restart(h, '2026-12-01', 10)
    assert.deepEqual(h.tasks, [{ id: 'a', name: 'Read 10 pages' }])
    assert.equal(progress(h, '2026-12-01').done, 0)
  })

  it('merges two devices: newest list, newest round, latest tick', () => {
    const base = emptyHabits('2026-11-30')
    const phone = toggleHabit(base, '2026-11-30', 'wake', 100)
    const laptop = setHabits(toggleHabit(base, '2026-11-30', 'wake', 200), [{ id: 'wake', name: 'Up by 7' }], 300)
    const m = mergeHabits(phone, laptop)!
    assert.equal(m.tasks[0].name, 'Up by 7')
    assert.equal(m.ticks['2026-11-30|wake'], 200)
    const fresh = restart(phone, '2026-12-01', 500)
    assert.deepEqual(mergeHabits(fresh, finish(base, '2026-11-30'))!.ticks, {})
  })
})
