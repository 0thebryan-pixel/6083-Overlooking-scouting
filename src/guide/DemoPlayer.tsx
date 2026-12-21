// Guide: the demo player. Covers the screen with the real page (the "stage") running on demo data,
// draws the pretend cursor, its tap / long-press / drag effects, the highlight around what the
// cursor is using and the explanation box beside it, plus the controls bar: chapters, progress,
// previous / play-pause / next, restart chapter, speed (0.5x / 1x / 2x), language and close.
// Keys: Space = play/pause, ← / → = previous / next step, Esc = close.
// On a phone-size screen (the phone version) there is no cursor: a fingertip circle shows each
// touch, the text sits in a card at the bottom, and back / play / next are at the bottom too.
// The viewer can't click the demo page itself; everything on it is done by the script.
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from 'react'
import { Badge, Box, Button, HStack, IconButton, NativeSelect, Progress, Stack, Text } from '@chakra-ui/react'
import { LuChevronLeft, LuChevronRight, LuKeyboard, LuPause, LuPlay, LuRotateCcw, LuX } from 'react-icons/lu'
import { ROSTER, SEASON, TEAM_NUMBER } from '../config/team'
import { useLang } from '../i18n/LangContext'
import { RoutePage } from '../routes'
import { loadRoster } from '../settings/roster'
import { ROUTES, type Route } from '../useHashRoute'
import { DemoEngine, type EngineState } from './engine'
import type { Demo } from './types'

const BAR_H = 104
const SPEEDS = [0.5, 1, 2]
/** Phone version: top bar, bottom controls, and room kept for the text card above them. */
const PHONE_TOP = 52
const PHONE_BOTTOM = 104
const PHONE_CARD = 150
/** Screens narrower than this get the phone version (where tables turn into cards). */
export const PHONE_MAX_W = 768
const isPhoneScreen = () => window.innerWidth < PHONE_MAX_W

/** Sizes of the player's bars for this screen. */
function layout(phone: boolean) {
  return phone ? { top: PHONE_TOP, bottom: PHONE_BOTTOM } : { top: BAR_H, bottom: 0 }
}

interface Props {
  demo: Demo
  /** Chapter to start at (index). */
  startChapter?: number
  onClose: () => void
  /** Tests: run without cursor travel or reading pauses, and get the engine to watch it. */
  instant?: boolean
  /** Tests: fixed demo data. */
  seed?: number
  onEngine?: (engine: DemoEngine) => void
}

export function DemoPlayer({ demo, startChapter = 0, onClose, instant, seed, onEngine }: Props) {
  const { lang } = useLang()
  const langRef = useRef(lang)
  useEffect(() => {
    langRef.current = lang
  }, [lang])
  const [engine, setEngine] = useState<DemoEngine>()

  useEffect(() => {
    const phone = isPhoneScreen()
    const e = new DemoEngine({
      demo,
      season: SEASON,
      ourTeam: TEAM_NUMBER,
      getLang: () => langRef.current,
      instant,
      seed,
      touch: phone,
      bottomPx: phone ? PHONE_BOTTOM + PHONE_CARD : 0,
    })
    setEngine(e)
    onEngine?.(e)
    // Development builds expose the running demo so scripted browser checks can follow it.
    if (import.meta.env.DEV) (window as unknown as { __demo?: DemoEngine }).__demo = e
    void e.start(startChapter, true)
    // Leaving the guide by the menu or the back button: throw the demo away before the next page loads.
    const onHash = () => {
      e.dispose()
      onClose()
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('hashchange', onHash)
      e.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo])

  if (!engine) return null
  return <PlayerView engine={engine} demo={demo} onClose={onClose} />
}

function PlayerView({ engine, demo, onClose }: { engine: DemoEngine; demo: Demo; onClose: () => void }) {
  const s = useSyncExternalStore(engine.subscribe, engine.getState)
  const { t, lang, setLang } = useLang()
  const chapter = engine.chapters[s.chapter]
  const total = chapter.steps.length
  const [phone] = useState(isPhoneScreen)
  const L = layout(phone)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === ' ') {
        e.preventDefault()
        if (s.playing) engine.pause()
        else engine.play()
      } else if (e.key === 'ArrowRight') void engine.next()
      else if (e.key === 'ArrowLeft') void engine.prev()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [engine, s.playing, onClose])

  return (
    <>
      {/* Dialogs open in a portal outside the stage: keep them clear of the control bars (and, on phones, the text card). */}
      <style>{`[data-scope="dialog"][data-part="positioner"] { padding-top: ${L.top + 8}px; padding-bottom: ${phone ? PHONE_BOTTOM + PHONE_CARD : 8}px; }`}</style>
      {/* The stage: the real page on demo data. On phones, extra room at the bottom so the last
          items can scroll above the text card. */}
      <Box
        position="fixed"
        inset="0"
        zIndex="overlay"
        bg="bg"
        overflowY="auto"
        pt={`${L.top + (phone ? 8 : 16)}px`}
        pb={phone ? `${PHONE_BOTTOM + PHONE_CARD + 40}px` : '40'}
        px={{ base: '3', md: '6' }}
        data-guide-stage-scroll
      >
        {s.stageReady && <Stage key={s.stageKey} route={s.route} params={s.params} setStage={engine.setStage} />}
      </Box>

      <Box data-guide-chrome>
        {/* Blocks the viewer's clicks on the demo page (the script does all the clicking). */}
        <Box position="fixed" inset="0" top={`${L.top}px`} bottom={`${L.bottom}px`} zIndex={1998} cursor="default" />

        {/* Highlight around the element in use; dims the rest a little. */}
        {s.spot && !s.finished && (
          <Box
            position="fixed"
            zIndex={1999}
            pointerEvents="none"
            left={`${s.spot.x - 6}px`}
            top={`${s.spot.y - 6}px`}
            w={`${s.spot.w + 12}px`}
            h={`${s.spot.h + 12}px`}
            rounded="lg"
            // Dark mode: a bright ring with a glow and a stronger dim, so the target still stands out.
            borderWidth={{ base: '2px', _dark: '3px' }}
            borderColor={{ base: 'brand.solid', _dark: 'yellow.300' }}
            boxShadow={{
              base: '0 0 0 9999px rgba(15, 23, 42, 0.28)',
              _dark: '0 0 0 9999px rgba(0, 0, 0, 0.6), 0 0 14px 2px rgba(253, 224, 71, 0.55)',
            }}
            // Moves and resizes between targets: only these four properties, with an ease-in-out
            // (on-screen movement), not "all" with plain ease.
            transition="left 0.35s, top 0.35s, width 0.35s, height 0.35s"
            transitionTimingFunction="cubic-bezier(.77, 0, .175, 1)"
          />
        )}

        {phone ? (
          <PhoneBars engine={engine} s={s} demo={demo} total={total} onClose={onClose} t={t} lang={lang} setLang={setLang} />
        ) : (
          <ControlBar engine={engine} s={s} demo={demo} total={total} onClose={onClose} t={t} lang={lang} setLang={setLang} />
        )}

        {s.cursor.visible && !s.finished && (phone ? <Finger s={s} clipBottom={L.bottom} /> : <Cursor s={s} />)}
        {s.popup && !s.finished && <Popup popup={s.popup} lang={lang} step={Math.max(1, s.shown + 1)} total={total} t={t} phone={phone} />}

        {s.finished && (
          <Box position="fixed" inset="0" top={`${L.top}px`} bottom={`${L.bottom}px`} zIndex={2003} display="flex" alignItems="center" justifyContent="center" bg="blackAlpha.400">
            <Stack bg="bg.panel" p="6" rounded="xl" shadow="lg" gap="4" align="center" maxW="sm">
              <Text fontWeight="semibold" fontSize="lg">
                {t('demoFinished')}
              </Text>
              <HStack>
                <Button onClick={() => void engine.start(0)}>
                  <LuRotateCcw /> {t('demoReplay')}
                </Button>
                <Button variant="outline" onClick={onClose}>
                  {t('demoClose')}
                </Button>
              </HStack>
            </Stack>
          </Box>
        )}
      </Box>
    </>
  )
}

function ControlBar({
  engine,
  s,
  demo,
  total,
  onClose,
  t,
  lang,
  setLang,
}: {
  engine: DemoEngine
  s: EngineState
  demo: Demo
  total: number
  onClose: () => void
  t: ReturnType<typeof useLang>['t']
  lang: ReturnType<typeof useLang>['lang']
  setLang: ReturnType<typeof useLang>['setLang']
}) {
  return (
    <Stack position="fixed" top="0" left="0" right="0" h={`${BAR_H}px`} zIndex={2001} bg="bg.panel" borderBottomWidth="1px" px={{ base: '3', md: '6' }} py="2" gap="1.5" shadow="sm" data-guide-chrome>
      <HStack gap="2" minW="0">
        <Text fontWeight="semibold" truncate>
          {demo.title[lang]}
        </Text>
        <Badge colorPalette="orange" flexShrink={0} display={{ base: 'none', md: 'inline-flex' }}>
          {t('demoNotice')}
        </Badge>
        <HStack ms="auto" gap="1" flexShrink={0}>
          <Button size="xs" variant="ghost" onClick={() => setLang(lang === 'en' ? 'zh-TW' : 'en')} aria-label="Language">
            {lang === 'en' ? '中文' : 'EN'}
          </Button>
          <IconButton size="sm" variant="ghost" aria-label={t('demoClose')} onClick={onClose}>
            <LuX />
          </IconButton>
        </HStack>
      </HStack>
      <HStack gap="2" wrap="nowrap">
        <NativeSelect.Root size="sm" maxW={{ base: '40', md: '64' }} flexShrink={1}>
          <NativeSelect.Field aria-label={t('demoChapter')} value={s.chapter} onChange={(e) => engine.goToChapter(Number(e.target.value))}>
            {demo.chapters.map((c, i) => (
              <option key={c.id} value={i}>
                {i + 1}. {c.title[lang]}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        <IconButton size="sm" variant="outline" aria-label={t('demoPrev')} onClick={() => void engine.prev()}>
          <LuChevronLeft />
        </IconButton>
        <IconButton size="sm" aria-label={s.playing ? t('demoPause') : t('demoPlay')} onClick={() => (s.playing ? engine.pause() : engine.play())}>
          {s.playing ? <LuPause /> : <LuPlay />}
        </IconButton>
        <IconButton size="sm" variant="outline" aria-label={t('demoNext')} onClick={() => void engine.next()}>
          <LuChevronRight />
        </IconButton>
        <IconButton size="sm" variant="ghost" aria-label={t('demoRestart')} onClick={() => engine.restartChapter(true)}>
          <LuRotateCcw />
        </IconButton>
        <HStack gap="0" ms="auto" flexShrink={0} role="group" aria-label={t('demoSpeed')}>
          {SPEEDS.map((sp) => (
            <Button key={sp} size="xs" variant={s.speed === sp ? 'solid' : 'ghost'} onClick={() => engine.setSpeed(sp)} aria-pressed={s.speed === sp}>
              {sp}×
            </Button>
          ))}
        </HStack>
      </HStack>
      <HStack gap="2">
        <Progress.Root value={total ? (100 * s.done) / total : 0} size="xs" flex="1" colorPalette="brand">
          <Progress.Track>
            <Progress.Range transition="width 0.3s" />
          </Progress.Track>
        </Progress.Root>
        <Text fontSize="xs" color="fg.muted" flexShrink={0} fontVariantNumeric="tabular-nums">
          {t('demoChapter')} {s.chapter + 1}/{demo.chapters.length} · {t('demoStep', { n: Math.max(0, s.shown + 1), total })}
        </Text>
      </HStack>
    </Stack>
  )
}

/** The real page for the demo, with its own links kept inside the demo. */
function Stage({ route, params, setStage }: { route: Route; params: string; setStage: (el: HTMLElement | null) => void }) {
  const [loc, setLoc] = useState({ route, params })
  const [roster, setRoster] = useState(() => loadRoster(ROSTER))
  // Links on the demo page (e.g. a team number) open the page inside the demo, not in the app.
  const onClickCapture = (e: ReactMouseEvent) => {
    const a = (e.target as HTMLElement).closest?.('a[href^="#"]')
    if (!a) return
    e.preventDefault()
    const [path, query = ''] = (a.getAttribute('href') ?? '').replace(/^#/, '').split('?')
    if (ROUTES.includes(path as Route) && path !== '/guide') setLoc({ route: path as Route, params: query })
  }
  return (
    <Box ref={setStage} onClickCapture={onClickCapture} data-guide-stage>
      <RoutePage key={`${loc.route}?${loc.params}`} route={loc.route} params={new URLSearchParams(loc.params)} roster={roster} setRoster={setRoster} />
    </Box>
  )
}

function Cursor({ s }: { s: EngineState }) {
  const { x, y, moveMs, pressed } = s.cursor
  const e = s.effect
  return (
    <>
      {e.kind === 'drag' && e.from && (
        <svg style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: 2002, pointerEvents: 'none' }}>
          <line x1={e.from.x} y1={e.from.y} x2={x} y2={y} stroke="#f97316" strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
          <circle cx={e.from.x} cy={e.from.y} r="6" fill="#f97316" />
        </svg>
      )}
      <Box
        position="fixed"
        left="0"
        top="0"
        zIndex={2002}
        pointerEvents="none"
        style={{ transform: `translate(${x}px, ${y}px)`, transition: `transform ${moveMs}ms cubic-bezier(.4,0,.2,1)` }}
        data-testid="demo-cursor"
      >
        {e.kind !== 'none' && e.kind !== 'drag' && <Effect key={e.key} kind={e.kind} ms={e.ms} />}
        <svg width="28" height="28" viewBox="0 0 24 24" style={{ position: 'absolute', left: -3, top: -2, transform: pressed ? 'scale(0.88)' : 'none', transition: 'transform 0.1s', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' }}>
          {/* Black arrow with a white edge in light mode, white with a black edge in dark mode. */}
          <Box asChild css={{ fill: '#111827', stroke: 'white', _dark: { fill: 'white', stroke: '#111827' } }}>
            <path d="M3 2l7.5 19 2.4-7.6L20.5 11z" strokeWidth="1.6" strokeLinejoin="round" />
          </Box>
        </svg>
      </Box>
    </>
  )
}

/**
 * Phone version: a fingertip circle (like a phone's "show taps" setting) where the finger touches.
 * It appears when the finger goes down and is removed when it lifts; tap, hold and drag effects
 * play around it, and a small keyboard chip shows while typing.
 */
function Finger({ s, clipBottom }: { s: EngineState; clipBottom: number }) {
  const { x, y, moveMs, pressed, typing } = s.cursor
  const e = s.effect
  return (
    <>
      {e.kind === 'drag' && e.from && (
        <svg style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: 2002, pointerEvents: 'none', clipPath: `inset(${PHONE_TOP}px 0 ${clipBottom}px 0)` }}>
          <line x1={e.from.x} y1={e.from.y} x2={x} y2={y} stroke="#f97316" strokeWidth="6" strokeOpacity="0.55" strokeLinecap="round" />
        </svg>
      )}
      <Box
        position="fixed"
        left="0"
        top="0"
        zIndex={2002}
        pointerEvents="none"
        style={{ transform: `translate(${x}px, ${y}px)`, transition: `transform ${moveMs}ms cubic-bezier(.4,0,.2,1)` }}
        data-testid="demo-finger"
      >
        {e.kind !== 'none' && e.kind !== 'drag' && (
          <Box position="absolute" left="0" top="0" transform="scale(1.4)">
            <Effect key={e.key} kind={e.kind} ms={e.ms} />
          </Box>
        )}
        <Box
          position="absolute"
          left="0"
          top="0"
          w="48px"
          h="48px"
          rounded="full"
          borderWidth="3px"
          // Grey see-through fingertip with a white edge and a dark outline: visible on white
          // buttons, dark buttons and in dark mode alike.
          bg="rgba(55, 65, 81, 0.42)"
          borderColor="white"
          boxShadow="0 0 0 1.5px rgba(17,24,39,.75), 0 3px 10px rgba(0,0,0,.35)"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.85 : 1})`, transition: 'transform 0.12s' }}
          css={{ animation: 'demo-finger-in .15s ease-out' }}
        />
        {typing && (
          <Box position="absolute" left="18px" top="-46px" bg="gray.900" color="white" rounded="md" px="2" py="1" fontSize="lg" lineHeight="1" shadow="md" _dark={{ bg: 'gray.50', color: 'gray.900' }}>
            <LuKeyboard />
          </Box>
        )}
      </Box>
    </>
  )
}

/** Phone version: a slim top bar (name, language, close) and the main controls at the bottom, in thumb reach. */
function PhoneBars({
  engine,
  s,
  demo,
  total,
  onClose,
  t,
  lang,
  setLang,
}: {
  engine: DemoEngine
  s: EngineState
  demo: Demo
  total: number
  onClose: () => void
  t: ReturnType<typeof useLang>['t']
  lang: ReturnType<typeof useLang>['lang']
  setLang: ReturnType<typeof useLang>['setLang']
}) {
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(s.speed) + 1) % SPEEDS.length]
  return (
    <>
      <HStack position="fixed" top="0" left="0" right="0" h={`${PHONE_TOP}px`} zIndex={2001} bg="bg.panel" borderBottomWidth="1px" px="3" gap="2" shadow="sm" data-guide-chrome>
        <Stack gap="0" minW="0" flex="1">
          <Text fontWeight="semibold" truncate lineHeight="1.2">
            {demo.title[lang]}
          </Text>
          <Text fontSize="2xs" color="orange.fg" truncate>
            {t('demoNotice')}
          </Text>
        </Stack>
        <Button size="sm" variant="ghost" onClick={() => setLang(lang === 'en' ? 'zh-TW' : 'en')} aria-label="Language">
          {lang === 'en' ? '中文' : 'EN'}
        </Button>
        <IconButton size="md" variant="ghost" aria-label={t('demoClose')} onClick={onClose}>
          <LuX />
        </IconButton>
      </HStack>
      <Stack position="fixed" bottom="0" left="0" right="0" h={`${PHONE_BOTTOM}px`} zIndex={2001} bg="bg.panel" borderTopWidth="1px" px="3" pt="2" pb="3" gap="2" shadow="sm" data-guide-chrome>
        <HStack gap="2">
          <Progress.Root value={total ? (100 * s.done) / total : 0} size="xs" flex="1" colorPalette="brand">
            <Progress.Track>
              <Progress.Range transition="width 0.3s" />
            </Progress.Track>
          </Progress.Root>
          <Text fontSize="xs" color="fg.muted" flexShrink={0} fontVariantNumeric="tabular-nums">
            {s.chapter + 1}/{demo.chapters.length} · {t('demoStep', { n: Math.max(0, s.shown + 1), total })}
          </Text>
        </HStack>
        <HStack gap="1.5" justify="space-between">
          <NativeSelect.Root size="md" flex="1" minW="0">
            <NativeSelect.Field aria-label={t('demoChapter')} value={s.chapter} onChange={(e) => engine.goToChapter(Number(e.target.value))}>
              {demo.chapters.map((c, i) => (
                <option key={c.id} value={i}>
                  {i + 1}. {c.title[lang]}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
          <IconButton size="lg" variant="outline" aria-label={t('demoPrev')} onClick={() => void engine.prev()}>
            <LuChevronLeft />
          </IconButton>
          <IconButton size="lg" aria-label={s.playing ? t('demoPause') : t('demoPlay')} onClick={() => (s.playing ? engine.pause() : engine.play())}>
            {s.playing ? <LuPause /> : <LuPlay />}
          </IconButton>
          <IconButton size="lg" variant="outline" aria-label={t('demoNext')} onClick={() => void engine.next()}>
            <LuChevronRight />
          </IconButton>
          {/* One button cycles 0.5x → 1x → 2x, to save room. */}
          <Button size="md" variant="ghost" px="1.5" minW="10" aria-label={`${t('demoSpeed')} ${s.speed}×`} onClick={() => engine.setSpeed(nextSpeed)}>
            {s.speed}×
          </Button>
          <IconButton size="md" variant="ghost" aria-label={t('demoRestart')} onClick={() => engine.restartChapter(true)}>
            <LuRotateCcw />
          </IconButton>
        </HStack>
      </Stack>
    </>
  )
}

function Effect({ kind, ms }: { kind: EngineState['effect']['kind']; ms: number }) {
  const ring = { position: 'absolute' as const, left: 0, top: 0, width: 44, height: 44, borderRadius: '50%' }
  if (kind === 'tap')
    return <span style={{ ...ring, background: 'rgba(249,115,22,.45)', animation: 'demo-ripple .45s ease-out forwards' }} />
  if (kind === 'double')
    return (
      <>
        <span style={{ ...ring, background: 'rgba(249,115,22,.45)', animation: 'demo-ripple .35s ease-out forwards' }} />
        <span style={{ ...ring, opacity: 0, background: 'rgba(249,115,22,.45)', animation: 'demo-ripple .35s ease-out .18s forwards' }} />
      </>
    )
  if (kind === 'long')
    return (
      <svg width="48" height="48" viewBox="0 0 40 40" style={{ position: 'absolute', left: -24, top: -24, transform: 'rotate(-90deg)' }}>
        <circle cx="20" cy="20" r="18" fill="rgba(249,115,22,.15)" stroke="rgba(249,115,22,.25)" strokeWidth="4" />
        <circle cx="20" cy="20" r="18" fill="none" stroke="#f97316" strokeWidth="4" strokeDasharray="113" style={{ animation: `demo-ring ${ms}ms linear forwards` }} />
      </svg>
    )
  if (kind === 'hold')
    return <span style={{ ...ring, border: '4px solid #f97316', animation: `demo-pulse 0.8s ease-in-out ${Math.max(1, Math.round(ms / 800))}` }} />
  return null
}

function Popup({
  popup,
  lang,
  step,
  total,
  t,
  phone,
}: {
  popup: NonNullable<EngineState['popup']>
  lang: 'en' | 'zh-TW'
  step: number
  total: number
  t: ReturnType<typeof useLang>['t']
  phone?: boolean
}) {
  const W = 300
  const vw = window.innerWidth
  const vh = window.innerHeight
  // Beside the cursor (right and below), flipped to the other side near the screen edges.
  let left = popup.x + 26
  let top = popup.y + 22
  if (left + W > vw - 12) left = Math.max(12, popup.x - W - 18)
  if (top + 150 > vh - 12) top = Math.max(BAR_H + 8, popup.y - 150)
  // Phone version: a card across the bottom, just above the controls, so it never covers the target.
  const pos = phone
    ? { left: '12px', right: '12px', bottom: `${PHONE_BOTTOM + 10}px` }
    : popup.centered
      ? { left: '50%', top: '45%', transform: 'translate(-50%, -50%)' }
      : { left: `${left}px`, top: `${top}px` }
  return (
    <Box
      key={popup.text.en}
      position="fixed"
      zIndex={2002}
      pointerEvents="none"
      maxW={phone ? undefined : `${W}px`}
      w={phone ? undefined : 'max-content'}
      // Dark text on light in dark mode (and the reverse in light mode), so it never blends into the page.
      bg={{ base: 'gray.900', _dark: 'gray.50' }}
      color={{ base: 'white', _dark: 'gray.900' }}
      borderWidth={{ base: '0', _dark: '2px' }}
      borderColor="yellow.300"
      px="3.5"
      py="2.5"
      rounded="lg"
      shadow="lg"
      style={pos}
      css={{ animation: 'demo-pop-in .25s ease-out' }}
      aria-live="polite"
      data-testid="demo-popup"
    >
      <Text fontSize={phone ? 'md' : 'sm'} lineHeight="1.5">
        {popup.text[lang]}
      </Text>
      <Text fontSize="2xs" color={{ base: 'whiteAlpha.700', _dark: 'gray.600' }} mt="1">
        {t('demoStep', { n: step, total })}
      </Text>
    </Box>
  )
}
