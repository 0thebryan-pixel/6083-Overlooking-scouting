// Guide: the shapes a demo script is written in. A demo is a list of chapters; a chapter opens a
// page on demo data and runs a list of steps; each step points the cursor at something on the
// page, shows a short explanation (English + Traditional Chinese) and optionally does something
// there (tap, long-press, type, drag...). Scripts live in guide/demos/, one file per page, and
// are plain data so they're easy to read and change.
import type { MessageKey } from '../i18n/i18n'
import type { Season } from '../core/season'
import type { Route } from '../useHashRoute'
import type { DemoEvent } from './demoData'
import type { DemoSeed } from './demoEnv'

/** Text in both UI languages. */
export interface Text {
  en: string
  'zh-TW': string
}

/**
 * What a step points at. Pick whichever is easiest to keep working when the page changes:
 * - a CSS selector string, e.g. '[data-guide="undo"]' or 'table tbody tr'
 * - { label: 'undo' }: the element whose text is that UI translation (works in both languages)
 * - { text: 'Score high' }: the element showing this exact text (season labels, team numbers)
 * - { aria: 'save' }: the element whose aria-label is that UI translation
 * - { css: 'input', nth: -1 }: a CSS selector when you need the n-th match (-1 = last)
 * Add `nth` to take the n-th match (0 = first), and `within` to search only inside a CSS selector.
 */
export type Target =
  | string
  | { css: string; nth?: number }
  | { label: MessageKey; nth?: number; within?: string; exact?: boolean }
  | { text: string; nth?: number; within?: string; exact?: boolean }
  | { aria: MessageKey; nth?: number; within?: string }

/** What the cursor does at the target. Leave it out to only point and explain. */
export type Action =
  | { do: 'tap' }
  | { do: 'longPress'; ms?: number }
  | { do: 'doubleTap' }
  /** Press and keep holding for ms (hold buttons that time something). */
  | { do: 'hold'; ms: number }
  /** Type into a text or number box (clears it first unless keep is set). */
  | { do: 'type'; value: string | ((ctx: DemoContext) => string); keep?: boolean }
  /** Choose an option of a native <select>. */
  | { do: 'select'; value: string | ((ctx: DemoContext) => string) }
  /** Drag this row onto another one (pick list rows use the browser's drag and drop). */
  | { do: 'drag'; to: Target }
  /** Press inside the target and slide, in % of the target's size (e.g. moving the robot on the field). */
  | { do: 'slide'; from: [number, number]; to: [number, number] }
  /** Hold QR codes up to the demo camera, one after another. */
  | { do: 'showQr'; codes: (ctx: DemoContext) => string[] }
  /** Press a key on the focused element, e.g. 'Enter'. */
  | { do: 'key'; key: string }
  /** Scroll the page so the target is in view, without pressing. */
  | { do: 'scroll' }

export type Step = {
  /** Where the cursor goes. Leave out for a message in the middle of the screen. */
  target?: Target | ((ctx: DemoContext) => Target)
  /** Explanation shown in the box next to the cursor. */
  text: Text | ((ctx: DemoContext) => Text)
  /** Extra pause after the step, in ms at 1x speed. */
  pause?: number
  /** Only in the laptop or the phone version (where the page is laid out differently). */
  on?: 'laptop' | 'phone'
} & (Action | { do?: undefined })

export interface Chapter {
  id: string
  title: Text
  /** One line on the Guide page under the demo. */
  summary: Text
  /** Page this chapter plays on, and its params (e.g. 'n=254'). */
  route: Route
  params?: string | ((ctx: DemoContext) => string)
  /** Changes the demo data before the page opens (e.g. a scout already mid-match). */
  prepare?: (seed: DemoSeed, ctx: DemoContext) => void
  steps: Step[]
}

export type GuideGroup = 'scoutPhone' | 'hubEvent' | 'strategy'

export interface Demo {
  id: string
  group: GuideGroup
  /** The real page(s) this demo is about; their "?" button opens it. */
  routes: Route[]
  title: Text
  /** 1-2 sentences on the Guide page about what the page is for. */
  summary: Text
  chapters: Chapter[]
}

/** What scripts can read: the season, our team and the random demo event of this play. */
export interface DemoContext {
  season: Season
  ourTeam: number
  data: DemoEvent
}
