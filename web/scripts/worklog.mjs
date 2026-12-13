// Publishes the encrypted work log for /work: work-log/entries/*.json and the public key, as one file,
// public/work-log.json. Everything in it is ciphertext (Check fails any entry that isn't), so it's
// safe on the public site; only the owner's browser can open it. Runs before every build.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const dir = join(ROOT, 'work-log', 'entries')
const keyFile = join(ROOT, 'work-log', 'public-key.json')
const KEYS = 'at,ct,epk,id,iv,v'

const entries = existsSync(dir)
  ? readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => {
        const e = JSON.parse(readFileSync(join(dir, f), 'utf8'))
        if (Object.keys(e).sort().join() !== KEYS || `${e.at}-${e.id}.json` !== f) throw new Error(`work-log/entries/${f} is not a sealed entry`)
        return e
      })
  : []
const key = existsSync(keyFile) ? JSON.parse(readFileSync(keyFile, 'utf8')).key : null

mkdirSync(join(ROOT, 'web', 'public'), { recursive: true })
writeFileSync(join(ROOT, 'web', 'public', 'work-log.json'), JSON.stringify({ v: 1, key, entries }))
console.log(`work-log.json: ${entries.length} sealed ${entries.length === 1 ? 'entry' : 'entries'}${key ? '' : ' (no public key yet)'}`)
