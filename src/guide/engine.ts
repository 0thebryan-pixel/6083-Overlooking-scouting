// Guide: the demo player's brain (no React here). It loads a chapter (fresh demo data, page
// opened on the stage), then runs the chapter's steps one by one: moves the cursor, shows the
// explanation, performs the action, waits so the viewer can follow. Going back a step reloads
// the chapter with the same data and quickly replays the steps before it, so the page is always
// exactly where the script expects it. Play / pause / next / previous / speed / chapter jumps
// all go through here; the React player only draws what this reports.
import { translate, type Lang, type MessageKey } from '../i18n/i18n'
import { makeDemoEvent, newSeed, type DemoEvent } from './demoData'
import { holdUpQr, startDemoEnv, stopDemoEnv, type DemoSeed } from './demoEnv'
import { dragOnto, findTarget, inputOf, pointIn, pressDown, pressKey, pressUp, setValue, sleep, slideDown, slideMove, slideUp, tap } from './dom'
import type { Chapter, Demo, DemoContext, Step, Target, Text } from './types'
import { baseSeed } from './seed'
import type { Season } from '../core/season'

export type CursorEffect = 'none' | 'tap' | 'double' | 'long' | 'hold' | 'drag'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface EngineState {
  chapter: number
  /** Steps of this chapter already done. */
  done: number
  /** Index of the step whose explanation is on screen (-1: none yet). */
  shown: number
  playing: boolean
  finished: boolean
  speed: number
  /** Bumped every time the stage must open the chapter's page afresh. */
  stageKey: number
  /** False while the chapter's data is being swapped (the stage shows nothing). */
  stageReady: boolean
  route: Chapter['route']
  params: string
  /** Pretend pointer. On phones (`touch`) it is a fingertip circle, shown only while touching. */
  cursor: { x: number; y: number; visible: boolean; moveMs: number; pressed: boolean; typing?: boolean }
  /** Current cursor animation; `key` changes so the same effect can replay. */
  effect: { kind: CursorEffect; ms: number; key: number; from?: { x: number; y: number } }
  popup: { text: Text; x: number; y: number; centered: boolean } | null
  spot: Rect | null
  /** Steps that could not find their target during this play (shown, and used by tests). */
  failures: string[]
}

class Aborted extends Error {}

/** Waits and timings, in ms at 1x speed. */
const MOVE_MS = 650
const SETTLE_MS = 550
const FIND_TIMEOUT_MS = 4000
const readMs = (text: string, lang: Lang) => Math.min(7000, Math.max(1600, text.length * (lang === 'en' ? 50 : 135)))

export interface EngineOptions {
  demo: Demo
  season: Season
  ourTeam: number
  getLang: () => Lang
  /** No cursor travel or reading pauses: used by tests to run every script quickly. */
  instant?: boolean
  /** Phone version: no cursor travels between steps; a touch circle appears only while the finger is down. */
  touch?: boolean
  /** Phone version: space at the bottom taken by the controls and text card (a target there gets scrolled up). */
  bottomPx?: number
  seed?: number
}

export class DemoEngine {
  state: EngineState
  readonly ctx: DemoContext
  private listeners = new Set<() => void>()
  private op = 0
  private stage: HTMLElement | null = null
  private stageWaiters: (() => void)[] = []
  private disposed = false
  /** The element highlighted right now: the highlight, cursor and pop-up follow it if the page shifts. */
  private tracked: HTMLElement | null = null
  private tracker: ReturnType<typeof setInterval> | null = null
  private readonly opts: EngineOptions

  constructor(opts: EngineOptions) {
    this.opts = opts
    const data: DemoEvent = makeDemoEvent(opts.season, opts.ourTeam, opts.seed ?? newSeed())
    this.ctx = { season: opts.season, ourTeam: opts.ourTeam, data }
    const first = opts.demo.chapters[0]
    this.state = {
      chapter: 0,
      done: 0,
      shown: -1,
      playing: false,
      finished: false,
      speed: 1,
      stageKey: 0,
      stageReady: false,
      route: first.route,
      params: '',
      cursor: { x: window.innerWidth / 2, y: window.innerHeight / 2, visible: false, moveMs: 0, pressed: false },
      effect: { kind: 'none', ms: 0, key: 0 },
      popup: null,
      spot: null,
      failures: [],
    }
  }

  // ---- React glue -------------------------------------------------------------------------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getState = () => this.state
  private set(patch: Partial<EngineState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l())
  }
  /** The stage calls this when the chapter's page element is mounted (or unmounted: null). */
  setStage = (el: HTMLElement | null) => {
    this.stage = el
    if (el) this.stageWaiters.splice(0).forEach((w) => w())
  }

  private shownChapters?: Chapter[]
  /** The demo's chapters, keeping only the steps for this version (laptop or phone). */
  get chapters() {
    const device = this.opts.touch ? 'phone' : 'laptop'
    this.shownChapters ??= this.opts.demo.chapters.map((c) => ({ ...c, steps: c.steps.filter((st) => !st.on || st.on === device) }))
    return this.shownChapters
  }
  get steps(): Step[] {
    return this.chapters[this.state.chapter].steps
  }

  // ---- Controls ---------------------------------------------------------------------------
  /** Opens chapter `index` (default: the first) and plays it, or stays paused. */
  async start(index = 0, play = true) {
    const op = ++this.op
    try {
      await this.load(index, 0, op)
      if (play) await this.loop(op)
    } catch (e) {
      if (!(e instanceof Aborted)) throw e
    }
  }

  play() {
    if (this.state.playing) return
    if (this.state.finished) return void this.start(0)
    const op = ++this.op
    void this.loop(op).catch((e) => {
      if (!(e instanceof Aborted)) throw e
    })
  }

  pause() {
    ++this.op
    this.set({ playing: false, cursor: { ...this.state.cursor, pressed: false } })
  }

  /** Runs the next step (animated) and stays paused. */
  async next() {
    const op = ++this.op
    this.set({ playing: false })
    try {
      if (this.state.done >= this.steps.length) {
        if (this.state.chapter < this.chapters.length - 1) await this.load(this.state.chapter + 1, 0, op)
        else return
      }
      await this.runStep(this.steps[this.state.done], false, op)
    } catch (e) {
      if (!(e instanceof Aborted)) throw e
    }
  }

  /** Goes back one step: reloads the chapter, replays up to before the last step, then shows it again. */
  async prev() {
    const op = ++this.op
    this.set({ playing: false, finished: false })
    try {
      // Show the step before the one on screen again (from the previous chapter's end if needed).
      let { chapter } = this.state
      let target = this.state.shown - 1
      if (target < 0) {
        if (chapter > 0) {
          chapter -= 1
          target = this.chapters[chapter].steps.length - 1
        } else target = 0
      }
      await this.load(chapter, target, op)
      await this.runStep(this.chapters[chapter].steps[target], false, op)
      this.set({ done: target + 1 })
    } catch (e) {
      if (!(e instanceof Aborted)) throw e
    }
  }

  /** Restarts the current chapter from its first step. */
  restartChapter(play = this.state.playing) {
    void this.start(this.state.chapter, play)
  }

  goToChapter(index: number) {
    void this.start(index, true)
  }

  setSpeed(speed: number) {
    this.set({ speed })
  }

  /** Stops everything and throws the demo's data away. */
  dispose() {
    this.disposed = true
    if (this.tracker) clearInterval(this.tracker)
    ++this.op
    stopDemoEnv()
    this.listeners.clear()
  }

  // ---- Internals --------------------------------------------------------------------------
  private check(op: number) {
    if (op !== this.op || this.disposed) throw new Aborted()
  }

  private async wait(ms: number, op: number) {
    this.check(op)
    if (ms > 0) await sleep(this.opts.instant ? Math.min(ms, 20) : ms / this.state.speed)
    this.check(op)
  }

  /** Real-time wait that can't be shortened (the page itself measures it, e.g. a long-press). */
  private async realWait(ms: number, op: number) {
    this.check(op)
    await sleep(ms)
    this.check(op)
  }

  private async loop(op: number) {
    this.set({ playing: true, finished: false })
    for (;;) {
      this.check(op)
      if (this.state.done >= this.steps.length) {
        if (this.state.chapter < this.chapters.length - 1) {
          await this.wait(900, op)
          await this.load(this.state.chapter + 1, 0, op)
          continue
        }
        this.set({ playing: false, finished: true, popup: null, spot: null, cursor: { ...this.state.cursor, visible: false } })
        return
      }
      await this.runStep(this.steps[this.state.done], false, op)
      this.check(op)
    }
  }

  /** Fresh data + page for a chapter, then quickly replays its first `upTo` steps. */
  private async load(index: number, upTo: number, op: number) {
    this.check(op)
    const chapter = this.chapters[index]
    const seed: DemoSeed = baseSeed(this.ctx)
    chapter.prepare?.(seed, this.ctx)
    // Unmount the old page before swapping the data under it.
    this.track(null)
    this.set({ stageReady: false, popup: null, spot: null })
    await sleep(30)
    this.check(op)
    stopDemoEnv()
    startDemoEnv(seed, this.ctx.data)
    const params = typeof chapter.params === 'function' ? chapter.params(this.ctx) : (chapter.params ?? '')
    const mounted = new Promise<void>((r) => this.stageWaiters.push(r))
    this.set({ chapter: index, done: 0, shown: -1, route: chapter.route, params, stageKey: this.state.stageKey + 1, stageReady: true, finished: false })
    await Promise.race([mounted, sleep(3000)])
    await this.realWait(this.opts.instant ? 60 : 250, op)
    for (let i = 0; i < upTo; i++) await this.runStep(chapter.steps[i], true, op)
  }

  private resolve(step: Step): { target?: Target; text: Text } {
    const target = typeof step.target === 'function' ? step.target(this.ctx) : step.target
    const raw = typeof step.text === 'function' ? step.text(this.ctx) : step.text
    // "{t:key}" in a script is replaced by that UI label, so explanations always name buttons exactly as shown.
    const fill = (lang: Lang, s: string) => s.replace(/\{t:(\w+)\}/g, (_, key: string) => translate(lang, key as MessageKey))
    return { target, text: { en: fill('en', raw.en), 'zh-TW': fill('zh-TW', raw['zh-TW']) } }
  }

  /** Waits until the target is on the page (pages load data and animate in). */
  private async find(target: Target, op: number): Promise<HTMLElement | null> {
    const until = Date.now() + FIND_TIMEOUT_MS
    for (;;) {
      this.check(op)
      const el = this.stage ? findTarget(this.stage, target, this.opts.getLang()) : null
      if (el) return el
      if (Date.now() > until) return null
      await sleep(50)
    }
  }

  /** Waits until the element stops moving (smooth scrolling, opening animations), at most ~1s. */
  private async settled(el: HTMLElement, op: number) {
    let last = ''
    for (let i = 0; i < 20; i++) {
      const r = el.getBoundingClientRect()
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`
      if (now === last) return
      last = now
      await this.realWait(i === 0 ? 120 : 60, op)
    }
  }

  /** Keeps the highlight on `el` while the page moves under it (a message appearing above, a late scroll). */
  private track(el: HTMLElement | null) {
    this.tracked = el
    if (!el || this.opts.instant || this.tracker) return
    this.tracker = setInterval(() => {
      const t = this.tracked
      const spot = this.state.spot
      if (!t || !spot || !t.isConnected) return
      const r = this.rectOf(t)
      const dx = r.x - spot.x
      const dy = r.y - spot.y
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3 && Math.abs(r.w - spot.w) < 3 && Math.abs(r.h - spot.h) < 3) return
      const { cursor, popup } = this.state
      this.set({
        spot: r,
        cursor: { ...cursor, x: cursor.x + dx, y: cursor.y + dy, moveMs: 150 },
        popup: popup && !popup.centered ? { ...popup, x: popup.x + dx, y: popup.y + dy } : popup,
      })
    }, 150)
  }

  /**
   * Phone version: when the next target is off screen, show a finger swiping the page that way
   * before it scrolls, so viewers see they have to scroll there too.
   */
  private async swipeTo(el: HTMLElement, op: number) {
    const r = el.getBoundingClientRect()
    const vh = window.innerHeight
    const bottom = vh - (this.opts.bottomPx ?? 0)
    const dir = r.top < 60 ? -1 : r.bottom > bottom ? 1 : 0 // 1 = page moves up (target below)
    if (!dir) return
    const x = window.innerWidth * 0.62
    const y0 = dir > 0 ? bottom - 60 : 140
    const y1 = y0 - dir * Math.min(220, bottom * 0.35)
    this.set({ cursor: { ...this.state.cursor, x, y: y0, visible: true, moveMs: 0, pressed: true } })
    this.effect('drag', 700, { x, y: y0 })
    await this.realWait(80, op)
    this.set({ cursor: { ...this.state.cursor, x, y: y1, moveMs: 420 } })
    await this.realWait(460, op)
    this.set({ cursor: { ...this.state.cursor, visible: false, pressed: false }, effect: { ...this.state.effect, kind: 'none' } })
  }

  private rectOf(el: HTMLElement): Rect {
    const r = el.getBoundingClientRect()
    return { x: r.left, y: r.top, w: r.width, h: r.height }
  }

  private async moveCursor(x: number, y: number, op: number, fast: boolean) {
    const moveMs = fast ? 0 : MOVE_MS / this.state.speed
    this.set({ cursor: { ...this.state.cursor, x, y, visible: true, moveMs } })
    await this.wait(fast ? 0 : MOVE_MS, op)
  }

  private effect(kind: CursorEffect, ms: number, from?: { x: number; y: number }) {
    this.set({ effect: { kind, ms, key: this.state.effect.key + 1, from } })
  }

  /** Runs one step. `fast` = replaying to catch up: no cursor travel, no reading pauses. */
  private async runStep(step: Step, fast: boolean, op: number) {
    const lang = this.opts.getLang()
    const { target, text } = this.resolve(step)
    const instant = fast || this.opts.instant
    // The step counts as done once its action happened, so pausing during the pause after it
    // and pressing Next doesn't do the action twice.
    const markDone = () => this.set({ done: this.chapters[this.state.chapter].steps.indexOf(step) + 1 })
    this.track(null)
    let el: HTMLElement | null = null
    if (target) {
      el = await this.find(target, op)
      if (!el) {
        const what = typeof target === 'string' ? target : JSON.stringify(target)
        this.set({ failures: [...this.state.failures, `${this.chapters[this.state.chapter].id}: ${what}`] })
        if (!instant) {
          this.set({ popup: { text: { en: 'This step could not run (the page may have changed). Skipping it.', 'zh-TW': '這一步無法執行（頁面可能改過了），略過。' }, x: 0, y: 0, centered: true }, spot: null })
          await this.wait(2000, op)
        }
        markDone()
        return
      }
      if (!instant) this.set({ popup: null, spot: null })
      if (this.opts.touch && !instant) await this.swipeTo(el, op)
      el.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: instant ? 'instant' : 'smooth' })
      if (!instant) await this.settled(el, op)
    }

    // Point and explain.
    if (!fast) {
      this.set({ popup: null, shown: this.chapters[this.state.chapter].steps.indexOf(step) })
      if (el) {
        const r = this.rectOf(el)
        const at = step.do === 'slide' ? pointIn(el, step.from) : { x: r.x + r.w / 2, y: r.y + r.h / 2 }
        this.set({ spot: r })
        this.track(el)
        if (this.opts.touch) {
          // Finger lifted: only the highlight moves; the touch circle waits at the target.
          this.set({ cursor: { ...this.state.cursor, x: at.x, y: at.y, visible: false, moveMs: 0 } })
          await this.wait(this.opts.instant ? 0 : 300, op)
        } else await this.moveCursor(at.x, at.y, op, !!this.opts.instant)
        // Where the cursor is now (the page may have shifted it while it travelled).
        this.set({ popup: { text, x: this.state.cursor.x, y: this.state.cursor.y, centered: false } })
      } else {
        this.set({ spot: null, popup: { text, x: 0, y: 0, centered: true }, cursor: { ...this.state.cursor, visible: this.state.cursor.visible } })
      }
      await this.wait(readMs(text[lang], lang), op)
    }

    // Act. (The action moves the cursor itself, so stop following the element.)
    this.track(null)
    const finger = !!this.opts.touch && !instant && !!el && !!step.do && step.do !== 'showQr' && step.do !== 'scroll' && step.do !== 'key'
    if (finger) {
      // Finger down on the target.
      this.set({ cursor: { ...this.state.cursor, visible: true, moveMs: 0 } })
      await this.realWait(120, op)
    }
    if (el && step.do) {
      try {
        await this.act(step, el, fast, op)
      } catch (e) {
        if (e instanceof Aborted) throw e
        this.set({ failures: [...this.state.failures, `${this.chapters[this.state.chapter].id}: ${step.do} failed: ${(e as Error).message}`] })
      }
    }
    markDone()
    if (finger) {
      // Finger lifted (the circle fades as the effect ends).
      await this.realWait(250, op)
      this.set({ cursor: { ...this.state.cursor, visible: false, pressed: false, typing: false } })
    }
    if (!fast) {
      // If the action swapped the page (e.g. Start opens the match form), drop the old highlight at once.
      await this.realWait(60, op)
      if (el && !el.isConnected) {
        this.track(null)
        this.set({ spot: null, popup: null })
      }
      await this.wait(SETTLE_MS + (step.pause ?? 0), op)
      // The page may have moved after the action: keep the highlight on the target if it is still there.
      if (el?.isConnected) await this.settled(el, op)
      this.set({ spot: el?.isConnected ? this.rectOf(el) : null, effect: { ...this.state.effect, kind: 'none' } })
    } else {
      await this.realWait(this.opts.instant ? 40 : 30, op)
    }
  }

  private async act(step: Step, el: HTMLElement, fast: boolean, op: number) {
    const show = !fast && !this.opts.instant
    const press = (pressed: boolean) => show && this.set({ cursor: { ...this.state.cursor, pressed } })
    switch (step.do) {
      case 'tap':
        if (show) this.effect('tap', 450)
        press(true)
        tap(el)
        press(false)
        break
      case 'longPress': {
        const ms = step.ms ?? 700
        if (show) this.effect('long', ms)
        press(true)
        pressDown(el)
        await this.realWait(ms, op)
        pressUp(el)
        press(false)
        break
      }
      case 'hold': {
        if (show) this.effect('hold', step.ms)
        press(true)
        pressDown(el)
        await this.realWait(fast ? Math.min(step.ms, 400) : step.ms, op)
        pressUp(el, false)
        press(false)
        break
      }
      case 'doubleTap':
        if (show) this.effect('double', 500)
        pressDown(el)
        await this.realWait(60, op)
        pressUp(el)
        await this.realWait(120, op)
        pressDown(el)
        await this.realWait(60, op)
        pressUp(el)
        break
      case 'type': {
        const input = inputOf(el)
        if (!input) break
        const value = typeof step.value === 'function' ? step.value(this.ctx) : step.value
        if (show) this.effect('tap', 450)
        if (show && this.opts.touch) this.set({ cursor: { ...this.state.cursor, typing: true } })
        input.focus()
        let current = step.keep ? input.value : ''
        if (!step.keep) setValue(input, '')
        if (show) {
          for (const ch of value) {
            current += ch
            setValue(input, current)
            await this.wait(110, op)
          }
        } else setValue(input, current + value)
        break
      }
      case 'select': {
        const input = inputOf(el)
        if (!input) break
        if (show) this.effect('tap', 450)
        setValue(input, typeof step.value === 'function' ? step.value(this.ctx) : step.value)
        break
      }
      case 'key':
        pressKey(el, step.key)
        break
      case 'scroll':
        break
      case 'drag': {
        const dst = await this.find(step.to, op)
        if (!dst) {
          this.set({ failures: [...this.state.failures, `${this.chapters[this.state.chapter].id}: drag target ${JSON.stringify(step.to)}`] })
          break
        }
        if (show) {
          const a = this.rectOf(el)
          const b = this.rectOf(dst)
          const from = { x: a.x + a.w / 2, y: a.y + a.h / 2 }
          press(true)
          this.effect('drag', 900, from)
          await this.moveCursor(b.x + b.w / 2, b.y + b.h / 2, op, false)
        }
        dragOnto(el, dst)
        press(false)
        break
      }
      case 'slide': {
        const a = pointIn(el, step.from)
        const b = pointIn(el, step.to)
        press(true)
        if (show) this.effect('drag', 900, a)
        slideDown(el, a.x, a.y)
        const n = show ? 14 : 3
        for (let i = 1; i <= n; i++) {
          const x = a.x + ((b.x - a.x) * i) / n
          const y = a.y + ((b.y - a.y) * i) / n
          if (show) this.set({ cursor: { ...this.state.cursor, x, y, moveMs: 40 } })
          slideMove(el, x, y)
          await this.wait(show ? 50 : 10, op)
        }
        slideUp(el, b.x, b.y)
        press(false)
        break
      }
      case 'showQr': {
        const codes = step.codes(this.ctx)
        for (const code of codes) {
          holdUpQr(code)
          await this.realWait(fast || this.opts.instant ? 800 : 1500 / Math.min(this.state.speed, 1.5), op)
        }
        break
      }
    }
  }
}
