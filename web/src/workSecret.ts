import { withBase } from './base.ts'
import { PR_PROMPT } from './work.ts'
import { createKey, forgetKey, isSealed, type LockedKey, open, recalledKey, rememberKey, type Sealed, unlockKey } from './workCrypto.ts'

// The "Secret PRs" card on /work: set up the key once, unlock it on each device, and open the
// encrypted learnings office Claude merged into the repo (published as /work-log.json).

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

interface Published {
  v: 1
  key: string | null
  entries: Sealed[]
}

export interface SecretDeps {
  /** The locked key from the Studia row, if there is one. */
  locked: () => LockedKey | undefined
  /** Saves a new locked key to the Studia row. */
  saveKey: (locked: LockedKey) => Promise<void>
  /** Called with the learnings opened from the repo. */
  opened: (items: { id: string; at: string; text: string }[]) => void
}

export function mountSecret(box: HTMLElement, deps: SecretDeps) {
  let published: Published | null = null

  const load = async () => {
    try {
      const r = await fetch(withBase('/work-log.json'), { cache: 'no-cache' })
      published = r.ok ? ((await r.json()) as Published) : null
    } catch {
      published = null
    }
  }

  const openAll = async (key: CryptoKey, locked: LockedKey) => {
    const items: { id: string; at: string; text: string }[] = []
    let failed = 0
    for (const e of published?.entries ?? []) {
      if (!isSealed(e)) continue
      try {
        items.push({ id: e.id, at: e.at, text: await open(key, locked.pub, e) })
      } catch {
        failed++
      }
    }
    deps.opened(items)
    return { count: items.length, failed }
  }

  const prompt = `<details><summary>The prompt for office Claude Code</summary><pre class="work-prompt">${esc(PR_PROMPT)}</pre>
    <p class="work-buttons"><button type="button" class="btn" data-act="copy-pr">Copy this prompt</button></p></details>`

  const draw = async () => {
    const locked = deps.locked()
    if (!locked) {
      box.innerHTML = `<h2>Secret PRs from office Claude</h2>
        <p class="muted">Let office Claude add learnings by itself, in a pull request it encrypts. Choose a passphrase: it locks your private key, which stays in your private Studia row. You'll type it once on each device. If you forget it, the encrypted learnings can't be opened, by anyone.</p>
        <p><input type="password" id="ws-pass" autocomplete="new-password" placeholder="Passphrase (at least 12 characters)" aria-label="New passphrase" /></p>
        <p><input type="password" id="ws-pass2" autocomplete="new-password" placeholder="The same passphrase again" aria-label="Repeat the passphrase" /></p>
        <p class="error" id="ws-status" role="status"></p>
        <p class="work-buttons"><button type="button" class="btn primary" data-act="create">Create my key</button></p>`
      return
    }
    const key = await recalledKey(locked.pub)
    if (!key) {
      box.innerHTML = `<h2>Secret PRs from office Claude</h2>
        <p class="muted">Type your passphrase to open the learnings office Claude added on this device.</p>
        <p><input type="password" id="ws-pass" autocomplete="current-password" placeholder="Passphrase" aria-label="Passphrase" /></p>
        <p class="error" id="ws-status" role="status"></p>
        <p class="work-buttons"><button type="button" class="btn primary" data-act="unlock">Unlock</button></p>`
      return
    }
    if (!published) await load()
    const { count, failed } = await openAll(key, locked)
    const repoKey = published?.key
    const mismatch = repoKey && repoKey !== locked.pub
    box.innerHTML = `<h2>Secret PRs from office Claude</h2>
      <p class="muted">Unlocked on this device. ${count} ${count === 1 ? 'learning' : 'learnings'} from office Claude${failed ? `, ${failed} couldn't be opened (made for another key)` : ''}.</p>
      ${!repoKey ? `<p class="error">Last step: send this public key to Claude in your Studia chat, so it can add it to the repo. It's safe to share.</p>` : ''}
      ${mismatch ? `<p class="error">The repo has a different public key. Send this one to Claude to replace it.</p>` : ''}
      <details${!repoKey || mismatch ? ' open' : ''}><summary>Your public key</summary><pre class="work-prompt">${esc(locked.pub)}</pre>
        <p class="work-buttons"><button type="button" class="btn" data-act="copy-pub">Copy the public key</button></p></details>
      ${prompt}
      <p class="work-buttons"><button type="button" class="btn" data-act="lock">Lock on this device</button></p>`
  }

  const status = (text: string) => {
    const el = box.querySelector('#ws-status')
    if (el) el.textContent = text
  }

  box.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]')
    if (!b) return
    const act = b.dataset.act
    const copy = async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text)
        b.textContent = 'Copied ✓'
      } catch {
        b.textContent = 'Select the text above and copy it'
      }
      setTimeout(() => (b.textContent = label), 2500)
    }
    if (act === 'copy-pr') return copy(PR_PROMPT, 'Copy this prompt')
    if (act === 'copy-pub') return copy(deps.locked()?.pub ?? '', 'Copy the public key')
    if (act === 'lock') {
      const locked = deps.locked()
      if (locked) await forgetKey(locked.pub)
      deps.opened([])
      return draw()
    }
    const pass = box.querySelector<HTMLInputElement>('#ws-pass')?.value ?? ''
    if (act === 'create') {
      const again = box.querySelector<HTMLInputElement>('#ws-pass2')?.value ?? ''
      if (pass.length < 12) return status('Use at least 12 characters: a few random words work well.')
      if (pass !== again) return status("The two passphrases don't match.")
      b.disabled = true
      status('Making your key…')
      const { locked, privateKey } = await createKey(pass)
      await deps.saveKey(locked)
      await rememberKey(locked.pub, privateKey)
      return draw()
    }
    if (act === 'unlock') {
      const locked = deps.locked()
      if (!locked) return
      b.disabled = true
      status('Unlocking…')
      try {
        await rememberKey(locked.pub, await unlockKey(locked, pass))
        return draw()
      } catch {
        b.disabled = false
        return status("That passphrase didn't open the key.")
      }
    }
  })

  void draw()
}
