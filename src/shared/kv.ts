// Shared: one gateway for everything the app saves on the device (localStorage and IndexedDB).
// Normally it passes straight through to the browser. While a guide demo plays, the app is
// "sandboxed": every read and write goes to throwaway in-memory maps instead, so a demo can never
// read or change the real scouting data, and leaving the demo throws its data away (nothing of it
// was ever saved, so there is nothing to clean up).
import { get as idbGet, set as idbSet } from 'idb-keyval'

interface Sandbox {
  local: Map<string, string>
  idb: Map<string, unknown>
}

let sandbox: Sandbox | undefined
/** Until this time (ms), writes are dropped: a demo page that is still closing can't reach real data. */
let quarantineUntil = 0
const QUARANTINE_MS = 500
const quarantined = () => !sandbox && Date.now() < quarantineUntil

/** Starts a sandbox filled with the given demo data. Replaces any sandbox already running. */
export function enterSandbox(seed: { local?: Record<string, string>; idb?: Record<string, unknown> } = {}): void {
  sandbox = {
    local: new Map(Object.entries(seed.local ?? {})),
    idb: new Map(Object.entries(seed.idb ?? {}).map(([k, v]) => [k, structuredClone(v)])),
  }
}

/** Ends the sandbox and drops all of its data. Real storage is used again from now on. */
export function exitSandbox(): void {
  if (!sandbox) return
  sandbox = undefined
  quarantineUntil = Date.now() + QUARANTINE_MS
}

export function isSandboxed(): boolean {
  return sandbox !== undefined
}

/** localStorage-style string storage. */
export const local = {
  get(key: string): string | null {
    if (sandbox) return sandbox.local.get(key) ?? null
    return localStorage.getItem(key)
  },
  set(key: string, value: string): void {
    if (sandbox) sandbox.local.set(key, value)
    else if (!quarantined()) {
      // A full storage must not crash the page; the caller's data stays in memory.
      try {
        localStorage.setItem(key, value)
      } catch (e) {
        console.error('Could not save', key, e)
      }
    }
  },
  remove(key: string): void {
    if (sandbox) sandbox.local.delete(key)
    else if (!quarantined()) localStorage.removeItem(key)
  },
}

/** IndexedDB-style object storage (async, like idb-keyval). */
export const db = {
  async get<T>(key: string): Promise<T | undefined> {
    if (sandbox) {
      const v = sandbox.idb.get(key)
      return v === undefined ? undefined : (structuredClone(v) as T)
    }
    return idbGet<T>(key)
  },
  async set(key: string, value: unknown): Promise<void> {
    if (sandbox) sandbox.idb.set(key, structuredClone(value))
    else if (!quarantined()) await idbSet(key, value)
  },
}
