// Core: cloud sync settings, saved per device in localStorage (like the roster). Cloud sync is
// off while no key is saved. Also remembers the server time of the last pull, so the next sync
// only downloads what changed, and a fingerprint of each record already uploaded, so the next
// sync only uploads what changed.
import type { CloudConfig } from '../core/cloud'

const KEY = 'app.cloud'
const SINCE_KEY = 'hub.cloudSince'
const SENT_KEY = 'hub.cloudSent'

export function loadCloudConfig(): CloudConfig {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<CloudConfig> | null
    if (v && typeof v.url === 'string' && typeof v.key === 'string') return { url: v.url, key: v.key }
  } catch {
    // Broken value: treat as not set up.
  }
  return { url: '', key: '' }
}

export function saveCloudConfig(cfg: CloudConfig): void {
  const before = loadCloudConfig()
  localStorage.setItem(KEY, JSON.stringify({ url: cfg.url.trim(), key: cfg.key.trim() }))
  // A different server means its change times mean nothing here: start the next pull from zero.
  if (before.url !== cfg.url.trim()) {
    localStorage.removeItem(SINCE_KEY)
    localStorage.removeItem(SENT_KEY)
  }
}

export const cloudEnabled = (cfg: CloudConfig = loadCloudConfig()) => cfg.key.trim() !== ''

export function loadCloudSince(): number {
  return Number(localStorage.getItem(SINCE_KEY) ?? 0) || 0
}

export function saveCloudSince(time: number): void {
  localStorage.setItem(SINCE_KEY, String(time))
}

export function loadCloudSent(): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}') as unknown
    return v && typeof v === 'object' ? (v as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function saveCloudSent(sent: Record<string, string>): void {
  localStorage.setItem(SENT_KEY, JSON.stringify(sent))
}
