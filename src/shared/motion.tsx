// Front-end: small motion helpers shared by the scout and hub pages (Sam picked these from the
// motion samples page, Dec 2026). Each one only moves or fades things, never blocks the next tap,
// and snaps instantly when the phone has "reduce motion" turned on (see index.css).
//   HoldButton     - press and hold to confirm a destructive action; letting go early drains back.
//   ProgressButton - while busy, the button turns into a progress bar, then back into a button.
//   HubSkeleton    - shimmering placeholder rows while hub data loads (only if loading is slow).
//   StickyShrink   - sticky page title that shrinks after scrolling down, grows back at the top.
//   Glide          - open/close a section by sliding everything below it, with no jump.
//   withViewTransition - wrap a state change so moved items glide to their new spot.
//   flashTap       - short colour flash on a pressed button (+ a tiny buzz on Android).
import { Box, Button, Skeleton, Stack, type ButtonProps } from '@chakra-ui/react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

/** True when the device asks for less motion. */
export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** How long HoldButton must be held. Short in tests so they don't wait. */
export const HOLD_MS = import.meta.env.MODE === 'test' ? 40 : 1200

/**
 * Run a state change inside a View Transition (Chrome, Safari 18+, Firefox 144+), so elements
 * with a view-transition-name glide to their new spot. Older browsers just apply the change.
 */
export function withViewTransition(change: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (!doc.startViewTransition || reducedMotion()) return change()
  doc.startViewTransition(() => flushSync(change))
}

/** A view-transition-name made safe for CSS (letters, digits, - and _ only). */
export const vtName = (prefix: string, id: string | number) => `${prefix}-${String(id).replace(/[^a-zA-Z0-9_-]/g, '_')}`

/** Flash a pressed button and give a tiny buzz where the browser allows it (Android, not iOS). */
export function flashTap(el: HTMLElement | null) {
  try {
    navigator.vibrate?.(8)
  } catch {
    /* vibration is a bonus */
  }
  // A colour flash is not movement, so it stays on with "reduce motion": it is the scout's only
  // sign that the tap counted, apart from the number.
  if (!el || typeof el.animate !== 'function') return
  el.animate([{ backgroundColor: 'var(--chakra-colors-brand-subtle, rgba(8,145,178,.18))' }, { backgroundColor: 'transparent' }], {
    duration: 220,
    easing: 'ease-out',
  })
}

type HoldProps = Omit<ButtonProps, 'onClick'> & { onConfirm: () => void; holdLabel?: string; children: ReactNode }

/** Press and hold to confirm. Works with mouse, touch and keyboard (hold Space or Enter). */
export function HoldButton({ onConfirm, holdLabel, children, disabled, ...rest }: HoldProps) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const start = () => {
    if (disabled || timer.current) return
    setHolding(true)
    timer.current = setTimeout(() => {
      timer.current = undefined
      setHolding(false)
      onConfirm()
    }, HOLD_MS)
  }
  const stop = () => {
    clearTimeout(timer.current)
    timer.current = undefined
    setHolding(false)
  }
  return (
    <Button
      {...rest}
      disabled={disabled}
      className="hold-button"
      data-holding={holding || undefined}
      style={{ ['--hold-ms' as string]: `${HOLD_MS}ms` }}
      title={holdLabel}
      aria-description={holdLabel}
      onPointerDown={(e) => (e.preventDefault(), start())}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && (e.preventDefault(), start())}
      onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && stop()}
      // Focus moving away mid-hold (Tab, a click elsewhere) means the key-up lands elsewhere: cancel.
      onBlur={stop}
    >
      <span className="hold-fill" aria-hidden />
      <Box as="span" position="relative" display="inline-flex" alignItems="center" gap="2">
        {children}
      </Box>
    </Button>
  )
}

type ProgressProps = ButtonProps & { busy: boolean; children: ReactNode }

/**
 * Button that becomes a progress bar while `busy` (the bar crawls, since we can't know how long a
 * download takes), fills up when the work ends, then turns back into the button.
 */
export function ProgressButton({ busy, children, disabled, ...rest }: ProgressProps) {
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>(busy ? 'run' : 'idle')
  useEffect(() => {
    if (busy) return setPhase('run')
    setPhase((p) => (p === 'run' ? 'done' : p))
    const t = setTimeout(() => setPhase('idle'), 350)
    return () => clearTimeout(t)
  }, [busy])
  return (
    <Button {...rest} disabled={disabled || busy} className="progress-button" data-phase={phase} aria-busy={busy || undefined}>
      <span className="progress-fill" aria-hidden />
      <Box as="span" className="progress-label" display="inline-flex" alignItems="center" gap="2">
        {children}
      </Box>
    </Button>
  )
}

/** Placeholder rows for hub pages. Shows only if loading takes longer than 150 ms, so fast loads don't flash. */
export function HubSkeleton() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 150)
    return () => clearTimeout(t)
  }, [])
  if (!show) return null
  return (
    <Stack gap="3" aria-busy="true" data-testid="hub-skeleton">
      <Skeleton variant="shine" height="9" width="45%" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} variant="shine" height="10" />
      ))}
    </Stack>
  )
}

/**
 * Sticky title that shrinks after 32 px of scroll and only grows back near the top. The gap
 * between the two lines (plus no scroll anchoring) stops it from flickering in between.
 */
export function StickyShrink({ children }: { children: ReactNode }) {
  const [mini, setMini] = useState(false)
  useEffect(() => {
    const onScroll = () => setMini((m) => (!m && scrollY > 32 ? true : m && scrollY < 4 ? false : m))
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  return (
    <Box className="sticky-shrink" data-mini={mini || undefined} position="sticky" top="0" zIndex="docked" bg="bg" mx="-1" px="1" py="2">
      {children}
    </Box>
  )
}

/** Slide a section open or shut; everything below glides instead of jumping. */
export function Glide({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="glide" data-open={open || undefined} inert={!open || undefined}>
      <div>{children}</div>
    </div>
  )
}

/**
 * Drag-to-reorder with velocity tilt, for mouse and touch. Put `rowProps(i)` on each row and
 * `handleProps(item, i)` on its grip. While dragging, the row follows the pointer and swings with
 * the drag speed; the row under the pointer is marked as the drop spot (`dropIndex`). On release
 * `onDrop(item, index)` runs inside a View Transition so rows glide into place.
 */
export function useTiltReorder<T>(onDrop: (item: T, index: number) => void) {
  const drag = useRef<{ item: T; el: HTMLElement; x0: number; y0: number; lx: number; lt: number; rot: number; mids: number[]; from: number; target: number } | null>(null)
  const [dropIndex, setDropIndex] = useState<number>()
  const listRef = useRef<HTMLDivElement>(null)
  const rowProps = (i: number) => ({ 'data-reorder-row': i, 'data-drop': dropIndex === i && drag.current?.from !== i ? true : undefined })
  const handleProps = (item: T, i: number) => ({
    style: { touchAction: 'none', cursor: 'grab' } as const,
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const el = e.currentTarget.closest<HTMLElement>('[data-reorder-row]')
      if (!el || !listRef.current) return
      e.preventDefault()
      e.currentTarget.setPointerCapture?.(e.pointerId)
      const mids = [...listRef.current.querySelectorAll<HTMLElement>('[data-reorder-row]')].map((r) => {
        const b = r.getBoundingClientRect()
        return b.top + b.height / 2
      })
      drag.current = { item, el, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: performance.now(), rot: 0, mids, from: i, target: i }
      el.classList.remove('tilt-settle')
      el.classList.add('tilt-drag')
      setDropIndex(i)
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d) return
      const now = performance.now()
      const v = (e.clientX - d.lx) / Math.max(1, now - d.lt)
      d.lx = e.clientX
      d.lt = now
      // Wide rows swing less, so a laptop-width row doesn't sweep across the list.
      const max = Math.min(8, 1800 / Math.max(1, d.el.offsetWidth))
      d.rot = reducedMotion() ? 0 : Math.max(-max, Math.min(max, d.rot * 0.6 + v * 10))
      d.el.style.transform = `translate(${(e.clientX - d.x0) * 0.25}px, ${e.clientY - d.y0}px) rotate(${d.rot}deg)`
      // Drop spot: the row whose middle is nearest the pointer.
      let best = 0
      d.mids.forEach((m, k) => Math.abs(m - e.clientY) < Math.abs(d.mids[best] - e.clientY) && (best = k))
      d.target = best
      setDropIndex((old) => (old === best ? old : best))
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
  })
  const finish = (drop: boolean) => {
    const d = drag.current
    if (!d) return
    drag.current = null
    const target = d.target
    setDropIndex(undefined)
    d.el.classList.remove('tilt-drag')
    d.el.classList.add('tilt-settle')
    d.el.style.transform = ''
    if (drop && target !== d.from) withViewTransition(() => onDrop(d.item, target))
  }
  return { listRef, rowProps, handleProps, dragging: dropIndex !== undefined }
}
