import assert from 'node:assert/strict'
import { test } from 'node:test'
import { safeNext } from './apps.ts'

test('sends people back only to the apps', () => {
  assert.equal(safeNext('https://himanshu-mamgain.github.io/structura/topic/rate-limiter/?read')?.app.id, 'structura')
  assert.equal(safeNext('https://himanshu-mamgain.github.io/testover/?day=2')?.app.id, 'testover')
  assert.equal(safeNext('https://himanshu-mamgain.github.io/testoverx/'), null)
  assert.equal(safeNext('https://himanshu-mamgain.github.io/structura')?.app.id, 'structura')
  assert.equal(safeNext('https://schemata.studia.dev/questions/revenue-by-category')?.app.id, 'schemata')
  assert.equal(safeNext('https://himanshu-mamgain.github.io/dsa-atlas/?page=problems')?.app.id, 'dsa-atlas')
  // Same address, but not one of the apps' folders: another project on github.io, or Studia itself.
  assert.equal(safeNext('https://himanshu-mamgain.github.io/someone-else/'), null)
  assert.equal(safeNext('https://himanshu-mamgain.github.io/structura-evil/'), null)
  assert.equal(safeNext('https://himanshu-mamgain.github.io/studia/login'), null)
  assert.equal(safeNext('https://other-user.github.io/structura/'), null)
  assert.equal(safeNext('https://evil.example.com/'), null)
  assert.equal(safeNext('https://himanshu-mamgain.github.io.evil.com/structura/'), null)
  assert.equal(safeNext('http://himanshu-mamgain.github.io/structura/'), null)
  assert.equal(safeNext('javascript:alert(1)'), null)
  assert.equal(safeNext('https://user:pass@himanshu-mamgain.github.io/structura/'), null)
  assert.equal(safeNext('not a url'), null)
  assert.equal(safeNext(null), null)
})

test('localhost only while Studia itself runs locally', () => {
  assert.equal(safeNext('http://localhost:5173/'), null)
  assert.ok(safeNext('http://localhost:5173/', true))
})
