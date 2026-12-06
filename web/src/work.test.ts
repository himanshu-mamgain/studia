import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { addWork, END, listWork, mergeWork, parseBlocks, PROMPT, removeWork, START, toMarkdown, topicsFor } from './work.ts'
import { emptyState, mergeState } from './plan.ts'

const BLOCK = `${START}
date: 2026-12-04
project: Payments revamp
title: Idempotent webhook handler for payment callbacks
tags: idempotency, Postgres, #webhooks
context: The gateway retried callbacks, so some orders were marked paid twice.
learned:
- Store the event id with a unique index and insert it first.
- ON CONFLICT DO NOTHING means a retry changes nothing.
takeaway: Make the handler safe to run twice.
${END}`

describe('work log', () => {
  it('reads a block from office Claude, inside a code fence', () => {
    const { entries, problems } = parseBlocks('```\n' + BLOCK + '\n```', 1000)
    assert.deepEqual(problems, [])
    assert.equal(entries.length, 1)
    const e = entries[0]
    assert.equal(e.date, '2026-12-04')
    assert.equal(e.project, 'Payments revamp')
    assert.deepEqual(e.tags, ['idempotency', 'postgres', 'webhooks'])
    assert.equal(e.learned, '- Store the event id with a unique index and insert it first.\n- ON CONFLICT DO NOTHING means a retry changes nothing.')
    assert.equal(e.takeaway, 'Make the handler safe to run twice.')
  })

  it('reads several blocks and reports one without a title', () => {
    const two = `${BLOCK}\n\n${START}\ntitle: Second\n${END}\n${START}\nproject: x\n${END}`
    const { entries, problems } = parseBlocks(two, 1000, '2026-12-06')
    assert.equal(entries.length, 2)
    assert.equal(entries[1].date, '2026-12-06')
    assert.notEqual(entries[0].id, entries[1].id)
    assert.equal(problems.length, 1)
  })

  it('keeps entries from both devices, and a delete wins over an older copy', () => {
    const [a] = parseBlocks(BLOCK, 1000).entries
    const [b] = parseBlocks(BLOCK.replace('Idempotent', 'Other'), 2000).entries
    const phone = addWork(undefined, [a])
    const laptop = addWork(phone, [b])
    const deleted = removeWork(phone, a.id, 3000)
    const merged = mergeWork(deleted, laptop)!
    assert.deepEqual(listWork(merged).map((e) => e.title), ['Other webhook handler for payment callbacks'])
    assert.equal(merged.entries[a.id].learned, '')
  })

  it('travels in the Studia row through mergeState', () => {
    const [a] = parseBlocks(BLOCK, 1000).entries
    const withWork = { ...emptyState(), work: addWork(undefined, [a]) }
    assert.equal(listWork(mergeState(emptyState(), withWork).work).length, 1)
    assert.equal(listWork(mergeState(withWork, emptyState()).work).length, 1)
    assert.equal('work' in mergeState(emptyState(), emptyState()), false)
  })

  it('links to Structura topics named in tags or the title', () => {
    const links = topicsFor({ title: 'A URL shortener for share links', tags: ['url-shortener'] })
    assert.deepEqual(links, [{ title: 'URL Shortener', url: 'https://himanshu-mamgain.github.io/structura/topic/url-shortener/?read' }])
    assert.deepEqual(topicsFor({ title: 'Nothing here', tags: [] }), [])
  })

  it('exports Markdown and asks office Claude to keep secrets out', () => {
    const log = addWork(undefined, parseBlocks(BLOCK, 1000).entries)
    assert.match(toMarkdown(log), /## Idempotent webhook handler/)
    assert.match(toMarkdown(log), /> Make the handler safe to run twice\./)
    assert.match(PROMPT, /no customer names, no keys/)
  })
})
