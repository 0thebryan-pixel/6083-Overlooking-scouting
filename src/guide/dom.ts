// Guide: finds a step's target on the demo page and performs the cursor's action on it with real
// browser events (pointer, click, input, drag), so the page reacts exactly as if a person did it.
// Searches the demo stage first, then pop-ups the page opened (dialogs and menus are rendered
// outside the stage), and never the guide's own controls.
import { translate, type Lang } from '../i18n/i18n'
import type { Target } from './types'

const CLICKABLE = 'button, a, label, input, select, textarea, summary, [role], th, td, [data-guide]'

/** Places to search: the stage, plus pop-ups (direct children of <body> other than the app). */
function searchRoots(stage: HTMLElement): HTMLElement[] {
  const roots = [stage]
  for (const child of Array.from(document.body.children)) {
    if (child.id === 'root' || child.tagName === 'SCRIPT' || child.closest('[data-guide-chrome]')) continue
    roots.push(child as HTMLElement)
  }
  return roots
}

const visible = (el: Element) => {
  const h = el as HTMLElement
  if (h.closest('[hidden], [aria-hidden="true"]')) return false
  // jsdom has no layout: treat everything as visible there.
  if (typeof h.getClientRects !== 'function' || navigator.userAgent.includes('jsdom')) return true
  return h.getClientRects().length > 0
}

const ownText = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()

/** Finds the element a target describes, or null if it isn't on the page (yet). */
export function findTarget(stage: HTMLElement, target: Target, lang: Lang): HTMLElement | null {
  const roots = searchRoots(stage)
  if (typeof target === 'string') {
    for (const r of roots) {
      const el = Array.from(r.querySelectorAll<HTMLElement>(target)).find(visible)
      if (el) return el
    }
    return null
  }
  const nth = target.nth ?? 0
  if ('css' in target) {
    const all = roots.flatMap((r) => Array.from(r.querySelectorAll<HTMLElement>(target.css))).filter(visible)
    return all.at(nth) ?? null
  }
  const scope = (r: HTMLElement) => ('within' in target && target.within ? Array.from(r.querySelectorAll<HTMLElement>(target.within)) : [r])
  if ('aria' in target) {
    // Exact aria-label, or the label followed by more (e.g. "Move up 254").
    // {placeholders} match any text in their place (e.g. "{team} 的選隊名單" matches "254 的選隊名單").
    const tmpl = translate(lang, target.aria).trim()
    const esc = (t: string) => t.replace(/[.*+?^$()|[\]\\]/g, '\\$&')
    const re = tmpl.includes('{') ? new RegExp(`^${tmpl.split(/\{\w+\}/).map(esc).join('.+?')}$`) : null
    const all = roots.flatMap((r) => scope(r).flatMap((s) => Array.from(s.querySelectorAll<HTMLElement>('[aria-label]')))).filter(visible)
    const label = (el: HTMLElement) => el.getAttribute('aria-label') ?? ''
    const exactOnes = all.filter((el) => (re ? re.test(label(el)) : label(el) === tmpl))
    const list = exactOnes.length || re ? exactOnes : all.filter((el) => label(el).startsWith(tmpl))
    return list.at(nth) ?? null
  }
  const want = 'label' in target ? translate(lang, target.label) : target.text
  const exact = target.exact ?? false
  // A label with {placeholders} (e.g. "Change to {team}") matches by its fixed parts.
  const parts = want.includes('{') ? want.split(/\{\w+\}/).map((p) => p.trim()).filter(Boolean) : undefined
  const matches = (el: Element) => {
    const text = ownText(el)
    if (parts) return parts.length > 0 && parts.every((p) => text.includes(p))
    return exact ? text === want : text === want || text.includes(want)
  }
  // Prefer clickable elements; among plain elements take the smallest that holds the text.
  for (const pass of [CLICKABLE, '*']) {
    const found: HTMLElement[] = []
    for (const r of roots)
      for (const s of scope(r))
        for (const el of Array.from(s.querySelectorAll<HTMLElement>(pass))) if (matches(el) && visible(el)) found.push(el)
    // Drop elements that contain another match (keep the innermost), but keep exact text matches first.
    const inner = found.filter((el) => !found.some((o) => o !== el && el.contains(o)))
    const sorted = [...inner].sort((a, b) => Number(ownText(b) === want) - Number(ownText(a) === want))
    // Keep page order among equally good matches.
    const exactOnes = sorted.filter((el) => ownText(el) === want)
    const list = exactOnes.length > nth ? exactOnes : sorted
    if (list[nth]) return list[nth]
  }
  return null
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

function center(el: HTMLElement): { x: number; y: number } {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function pointer(el: Element, type: string, x: number, y: number, buttons: number) {
  const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons }
  const ev =
    typeof PointerEvent === 'function'
      ? new PointerEvent(type, { ...init, pointerId: 1, pointerType: 'mouse', isPrimary: true })
      : new MouseEvent(type, init)
  el.dispatchEvent(ev)
}

function mouse(el: Element, type: string, x: number, y: number, buttons: number) {
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons }))
}

export function pressDown(el: HTMLElement) {
  const { x, y } = center(el)
  pointer(el, 'pointerdown', x, y, 1)
  mouse(el, 'mousedown', x, y, 1)
  el.focus?.({ preventScroll: true })
}

export function pressUp(el: HTMLElement, click = true) {
  const { x, y } = center(el)
  pointer(el, 'pointerup', x, y, 0)
  mouse(el, 'mouseup', x, y, 0)
  if (click) el.click()
}

/** A normal tap/click. */
export function tap(el: HTMLElement) {
  pressDown(el)
  pressUp(el)
}

/** Sets an input's value the way React notices (it ignores plain `el.value = ...`). */
export function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  if (!(el instanceof HTMLSelectElement)) el.dispatchEvent(new Event('change', { bubbles: true }))
}

/** The text box itself: the target or the first input inside it. */
export function inputOf(el: HTMLElement): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return el
  // A field's label: the box it labels, or the box in the same field.
  if (el instanceof HTMLLabelElement && el.htmlFor) {
    const box = document.getElementById(el.htmlFor)
    if (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement || box instanceof HTMLSelectElement) return box
  }
  return el.querySelector('input, textarea, select') ?? el.parentElement?.querySelector('input, textarea, select') ?? null
}

export function pressKey(el: HTMLElement, key: string) {
  const target = (document.activeElement as HTMLElement | null) ?? el
  for (const type of ['keydown', 'keyup']) target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }))
}

/** Browser drag and drop of one element onto another. */
export function dragOnto(src: HTMLElement, dst: HTMLElement) {
  const dataTransfer = typeof DataTransfer === 'function' ? new DataTransfer() : undefined
  const fire = (el: HTMLElement, type: string) => {
    let ev: Event
    try {
      ev = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer })
    } catch {
      ev = new Event(type, { bubbles: true, cancelable: true })
    }
    el.dispatchEvent(ev)
  }
  fire(src, 'dragstart')
  fire(dst, 'dragenter')
  fire(dst, 'dragover')
  fire(dst, 'drop')
  fire(src, 'dragend')
}

/** Point at x%, y% of an element, in screen coordinates. */
export function pointIn(el: HTMLElement, [px, py]: [number, number]) {
  const r = el.getBoundingClientRect()
  return { x: r.left + (r.width * px) / 100, y: r.top + (r.height * py) / 100 }
}

export function slideDown(el: HTMLElement, x: number, y: number) {
  pointer(el, 'pointerdown', x, y, 1)
}
export function slideMove(el: HTMLElement, x: number, y: number) {
  pointer(el, 'pointermove', x, y, 1)
}
export function slideUp(el: HTMLElement, x: number, y: number) {
  pointer(el, 'pointerup', x, y, 0)
}
