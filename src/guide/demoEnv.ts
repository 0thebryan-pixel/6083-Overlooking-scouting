// Guide: the pretend world a demo runs in. startDemoEnv() switches storage to the in-memory sandbox
// (filled with the demo event), answers TBA and Statbotics requests instantly with made-up data
// instead of using the internet, and gives the demo a pretend camera it can hold QR codes up to.
// stopDemoEnv() undoes all of it and throws the demo's data away.
import { enterSandbox, exitSandbox, isSandboxed } from '../shared/kv'
import type { DemoEvent } from './demoData'

let realFetch: typeof fetch | undefined

export interface DemoSeed {
  local?: Record<string, string>
  idb?: Record<string, unknown>
}

/** Starts the pretend world. `net` is what the fake TBA / Statbotics servers answer with. */
export function startDemoEnv(seed: DemoSeed, net: DemoEvent): void {
  enterSandbox(seed)
  if (!realFetch) realFetch = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    // A short pause so the "loading" state is visible for a moment, like a real download.
    await new Promise((r) => setTimeout(r, 250))
    if (url.includes('thebluealliance.com')) {
      if (/\/matches$/.test(url)) return json(net.tbaMatches)
      if (/\/teams\/simple$/.test(url)) return json(net.tbaTeams)
    }
    if (url.includes('statbotics.io')) return json(net.sbMatches)
    return new Response('Not available in the guide demo', { status: 404 })
  }) as typeof fetch
}

/** Ends the pretend world: real storage and real internet again; the demo's data is gone. */
export function stopDemoEnv(): void {
  if (realFetch) globalThis.fetch = realFetch
  realFetch = undefined
  exitSandbox()
  cameraListeners.clear()
}

export const inDemo = isSandboxed

// Pretend camera: CameraScanner shows a fake viewfinder in a demo and listens here; the demo
// script calls holdUpQr(text) and the scanner "reads" it a moment later.
type CameraListener = (text: string) => void
const cameraListeners = new Set<CameraListener>()

export function onDemoCamera(listener: CameraListener): () => void {
  cameraListeners.add(listener)
  return () => cameraListeners.delete(listener)
}

/** Holds a QR code (its text) up to every pretend camera on screen. False if no camera is open. */
export function holdUpQr(text: string): boolean {
  cameraListeners.forEach((l) => l(text))
  return cameraListeners.size > 0
}
