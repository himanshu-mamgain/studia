// Secret PRs for the work log. Office Claude encrypts each learning with the owner's PUBLIC key
// (work-log/public-key.json) and opens a PR that adds one ciphertext file to work-log/entries/.
// Only the owner's browser can read them: the PRIVATE key is locked with his passphrase and kept in
// his own Studia row, and unlocked on a device it lives in IndexedDB as a key that can't be exported.
// Nothing in CI, the build or the cloud ever decrypts. web/scripts/work-add.mjs is the encrypting
// side (Node); work.test.ts checks the two agree and that every committed entry is ciphertext.
//
// Scheme (like ECIES): a new P-256 key pair per entry (epk); ECDH(epk private, owner public) → HKDF-SHA256
// (salt = epk ‖ owner public, info = INFO) → AES-256-GCM, with the entry's id as additional data,
// so a ciphertext can't be moved to another id.

export const INFO = 'studia work-log v1'
const ITERATIONS = 600_000

export interface Sealed {
  v: 1
  id: string
  /** The day it was written, YYYY-MM-DD (also in the file name). */
  at: string
  epk: string
  iv: string
  ct: string
}

export interface LockedKey {
  v: 1
  /** The public key, base64url (65 bytes, uncompressed P-256). */
  pub: string
  salt: string
  iv: string
  /** The private key (PKCS #8), encrypted with a key made from the passphrase. */
  ct: string
  iterations: number
  createdAt: number
}

const subtle = () => globalThis.crypto.subtle
const enc = new TextEncoder()

export const b64u = (bytes: ArrayBuffer | Uint8Array) => {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export const unb64u = (text: string): Uint8Array<ArrayBuffer> => {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const

async function aesKey(shared: ArrayBuffer, epk: Uint8Array, pub: Uint8Array) {
  const base = await subtle().importKey('raw', shared, 'HKDF', false, ['deriveKey'])
  const salt = new Uint8Array(epk.length + pub.length)
  salt.set(epk)
  salt.set(pub, epk.length)
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(INFO) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

/** Encrypts one learning for the owner's public key (the same as work-add.mjs does). */
export async function seal(pubB64: string, text: string, id: string, at: string): Promise<Sealed> {
  const pub = unb64u(pubB64)
  const owner = await subtle().importKey('raw', pub, ECDH, false, [])
  const eph = await subtle().generateKey(ECDH, true, ['deriveBits'])
  const epk = new Uint8Array(await subtle().exportKey('raw', eph.publicKey))
  const shared = await subtle().deriveBits({ name: 'ECDH', public: owner }, eph.privateKey, 256)
  const key = await aesKey(shared, epk, pub)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, key, enc.encode(text))
  return { v: 1, id, at, epk: b64u(epk), iv: b64u(iv), ct: b64u(ct) }
}

/** Opens one entry with the owner's private key. Throws if it was made for another key or changed. */
export async function open(privateKey: CryptoKey, pubB64: string, s: Sealed): Promise<string> {
  const epk = unb64u(s.epk)
  const eph = await subtle().importKey('raw', epk, ECDH, false, [])
  const shared = await subtle().deriveBits({ name: 'ECDH', public: eph }, privateKey, 256)
  const key = await aesKey(shared, epk, unb64u(pubB64))
  const text = await subtle().decrypt({ name: 'AES-GCM', iv: unb64u(s.iv), additionalData: enc.encode(s.id) }, key, unb64u(s.ct))
  return new TextDecoder().decode(text)
}

async function passKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await subtle().importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey'])
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

/** Makes the owner's key pair, with the private half locked by the passphrase. */
export async function createKey(passphrase: string, iterations = ITERATIONS): Promise<{ locked: LockedKey; privateKey: CryptoKey }> {
  const pair = await subtle().generateKey(ECDH, true, ['deriveBits'])
  const pub = b64u(await subtle().exportKey('raw', pair.publicKey))
  const pkcs8 = await subtle().exportKey('pkcs8', pair.privateKey)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(pub) }, await passKey(passphrase, salt, iterations), pkcs8)
  const locked: LockedKey = { v: 1, pub, salt: b64u(salt), iv: b64u(iv), ct: b64u(ct), iterations, createdAt: Date.now() }
  return { locked, privateKey: await unlockKey(locked, passphrase) }
}

/** The private key from its locked copy, as a key this page can use but never export. */
export async function unlockKey(locked: LockedKey, passphrase: string): Promise<CryptoKey> {
  const pkcs8 = await subtle().decrypt(
    { name: 'AES-GCM', iv: unb64u(locked.iv), additionalData: enc.encode(locked.pub) },
    await passKey(passphrase, unb64u(locked.salt), locked.iterations),
    unb64u(locked.ct),
  )
  return subtle().importKey('pkcs8', pkcs8, ECDH, false, ['deriveBits'])
}

const B64U = /^[A-Za-z0-9_-]+$/

/** Is this exactly one sealed entry, with nothing readable in it? (Check runs this on every file.) */
export function isSealed(x: unknown): x is Sealed {
  if (!x || typeof x !== 'object') return false
  const o = x as Record<string, unknown>
  if (Object.keys(o).sort().join() !== 'at,ct,epk,id,iv,v') return false
  return (
    o.v === 1 &&
    typeof o.id === 'string' && /^[0-9a-f]{16}$/.test(o.id) &&
    typeof o.at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.at) &&
    typeof o.epk === 'string' && B64U.test(o.epk) && unb64u(o.epk).length === 65 &&
    typeof o.iv === 'string' && B64U.test(o.iv) && unb64u(o.iv).length === 12 &&
    typeof o.ct === 'string' && B64U.test(o.ct) && unb64u(o.ct).length > 16
  )
}

// ---------- This device's unlocked key (IndexedDB keeps CryptoKey objects as they are) ----------

const DB = 'studia-work-key'
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('keys')
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db()
  return new Promise((resolve, reject) => {
    const r = fn(d.transaction('keys', mode).objectStore('keys'))
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
export const rememberKey = (pub: string, key: CryptoKey) => tx('readwrite', (s) => s.put(key, pub))
export const recalledKey = (pub: string) => tx<CryptoKey | undefined>('readonly', (s) => s.get(pub)).catch(() => undefined)
export const forgetKey = (pub: string) => tx('readwrite', (s) => s.delete(pub))
