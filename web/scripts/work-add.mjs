#!/usr/bin/env node
// Adds one encrypted learning to the work log, for office Claude to commit in a pull request.
//
//   node web/scripts/work-add.mjs learning.txt      (or pipe the block in: … | node web/scripts/work-add.mjs)
//
// The learning is a Studia block (--- studia learning --- … --- end ---). It is encrypted with the
// owner's public key (work-log/public-key.json), so only his browser can read it, and written to
// work-log/entries/<date>-<id>.json. Nothing readable is written anywhere. Needs Node 18 or later and
// no packages. The same scheme is in web/src/workCrypto.ts (the decrypting side).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const INFO = 'studia work-log v1'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const { subtle } = globalThis.crypto
const enc = new TextEncoder()
const ECDH = { name: 'ECDH', namedCurve: 'P-256' }

const b64u = (bytes) => Buffer.from(bytes).toString('base64url')
const unb64u = (text) => new Uint8Array(Buffer.from(text, 'base64url'))

/** Encrypts `text` for the public key `pubB64` (base64url, 65 bytes). */
export async function seal(pubB64, text, id, at) {
  const pub = unb64u(pubB64)
  const owner = await subtle.importKey('raw', pub, ECDH, false, [])
  const eph = await subtle.generateKey(ECDH, true, ['deriveBits'])
  const epk = new Uint8Array(await subtle.exportKey('raw', eph.publicKey))
  const shared = await subtle.deriveBits({ name: 'ECDH', public: owner }, eph.privateKey, 256)
  const base = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey'])
  const key = await subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: Buffer.concat([epk, pub]), info: enc.encode(INFO) },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  )
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, key, enc.encode(text))
  return { v: 1, id, at, epk: b64u(epk), iv: b64u(iv), ct: b64u(ct) }
}

// Things that must never be logged, even encrypted: if one slips in, stop and say so.
const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'a GitHub token'],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/, 'an API key'],
  [/\bxox[abpr]-[A-Za-z0-9-]{10,}\b/, 'a Slack token'],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, 'a JWT (a signed login token)'],
  [/\b(password|passwd|secret)\s*[:=]\s*\S{6,}/i, 'a password'],
]

async function main() {
  const file = process.argv[2]
  const text = (file ? readFileSync(file, 'utf8') : readFileSync(0, 'utf8')).trim()
  if (!/^title\s*:/im.test(text)) fail('The learning needs a "title:" line. Write it as a Studia block (see the prompt on /work).')
  if (text.length > 6000) fail(`The learning is ${text.length} characters; keep it under 6,000.`)
  for (const [re, what] of SECRETS) if (re.test(text)) fail(`It looks like it contains ${what}. Remove it and try again.`)

  let pub
  try {
    pub = JSON.parse(readFileSync(join(ROOT, 'work-log', 'public-key.json'), 'utf8')).key
  } catch {
    fail('work-log/public-key.json is missing. The owner sets up the key on Studia /work first.')
  }
  const date = /^date\s*:\s*(\d{4}-\d{2}-\d{2})\s*$/im.exec(text)?.[1] ?? new Date().toISOString().slice(0, 10)
  const id = Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString('hex')
  const sealed = await seal(pub, text, id, date)
  const dir = join(ROOT, 'work-log', 'entries')
  mkdirSync(dir, { recursive: true })
  const out = join(dir, `${date}-${id}.json`)
  writeFileSync(out, `${JSON.stringify(sealed)}\n`)
  console.log(`Encrypted → ${relative(process.cwd(), out)}`)
  console.log('Commit only that file, on a new branch, and open a pull request titled "chore: add work log entry".')
}

function fail(message) {
  console.error(`work-add: ${message}`)
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
