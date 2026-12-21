// Front-end: scout mode. Walks one scout through a match: setup -> phase screens (action
// buttons driven by the season config) -> endgame/tags/notes -> looping QR for the hub.
// With scanned assignments, match/station/team fill in by themselves; override lets the scout
// type them, and turning it off restores the assignment. Endgame and required tags must be
// filled before the QR, and a confirm dialog guards against an accidental tap; match info can
// still be corrected on the QR screen. Built with @team6083/ui.
import { useEffect, useReducer, useRef, useState } from 'react'
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  createListCollection,
  Field,
  HStack,
  Input,
  NumberInput,
  Portal,
  RadioCard,
  SegmentGroup,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  Wrap,
} from '@chakra-ui/react'
import { FactList, TitleBar } from '@team6083/ui'
import { LuArrowLeft, LuArrowRight, LuCheck, LuPlay, LuQrCode, LuRedo2, LuScanLine, LuTimer, LuTriangleAlert, LuUndo2 } from 'react-icons/lu'
import { decodeAssignments, nextAssignment, type ScoutAssignments } from '../core/assignments'
import {
  STATIONS,
  canPress,
  initialMatch,
  isIncap,
  matchReducer,
  missingRequired,
  summarize,
  toRecord,
  type MatchEvent,
  type MatchHeader,
  type MatchState,
  type Station,
} from '../core/match'
import { encodeRecord, FrameAssembler } from '../core/qr'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { CameraScanner } from '../shared/CameraScanner'
import { headerFor, loadAssignments, saveAssignments } from './assignmentStore'
import { loadPastQrs, replacePastQr, savePastQr } from './pastQrs'
import { loadSession, saveSession } from './session'
import { StartStep } from './StartStep'
import { BoolPill, LevelPills } from './TagPills'
import { NumberWheel } from './NumberWheel'
import { QrLoop } from './QrLoop'
import { FixCountSheet, MAX_COUNT, PhaseTabs } from './MotionParts'
import { flashTap, StickyShrink } from '../shared/motion'

type Screen = 'setup' | 'start' | 'match' | 'finish' | 'qr'

/** A press shorter than this is a tap, not a hold. */
const QUICK_TAP_MS = 300
/** Two taps within this window lock a hold button on. */
const DOUBLE_TAP_MS = 450
/** Holding a tap button this long opens the number box instead of counting a tap. */
const LONG_PRESS_MS = 500

const seconds = (n: number) => `${Math.max(0, n).toFixed(1)}s`

interface Props {
  season: Season
  roster: string[]
  eventKey: string
}

export function ScoutApp({ season, roster, eventKey }: Props) {
  const { t } = useLang()
  const [saved] = useState(loadSession)
  // A saved "start" screen from a season that no longer has a start step goes straight to the match.
  const [screen, setScreen] = useState<Screen>(saved?.screen === 'start' && !season.start ? 'match' : (saved?.screen ?? 'setup'))
  const [assignments, setAssignments] = useState<ScoutAssignments | undefined>(loadAssignments)
  const [manual, setManual] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanMessage, setScanMessage] = useState('')
  const assembler = useRef(new FrameAssembler())
  const [header, setHeader] = useState<MatchHeader>(() => {
    if (saved) return saved.header
    const base: MatchHeader = { eventKey, matchNumber: 1, teamNumber: 0, station: 'red1', scoutName: '', practice: false }
    if (!assignments) return base
    const first = nextAssignment(assignments, 1)
    return headerFor({ ...base, eventKey: assignments.eventKey, scoutName: assignments.scoutName }, assignments, first?.matchNumber ?? 1)
  })

  /** Turning override off puts back the assigned scout, station and team for the match. */
  const overrideFrom = useRef<number>(0)
  // Bumped to remount the number boxes, which keep showing typed text after a programmatic reset.
  const [formKey, setFormKey] = useState(0)
  const setOverride = (on: boolean) => {
    setManual(on)
    if (on) overrideFrom.current = header.matchNumber
    else if (assignments) {
      setFormKey((k) => k + 1)
      setHeader(
        headerFor({ ...header, eventKey: assignments.eventKey, scoutName: assignments.scoutName }, assignments, overrideFrom.current || header.matchNumber),
      )
    }
  }

  /** Moves to a match number; with assignments (and not manual) station + team fill in by themselves. */
  const goToMatch = (n: number) =>
    setHeader(assignments && !manual ? headerFor(header, assignments, n) : { ...header, matchNumber: n })

  const onAssignmentScan = (text: string) => {
    const frame = assembler.current.add(text)
    if (frame.status === 'error') return setScanMessage(frame.error)
    if (frame.status === 'partial') return setScanMessage(t('frameN', { i: frame.have, n: frame.total }))
    const decoded = decodeAssignments(frame.payload)
    if (!decoded.ok) return setScanMessage(decoded.error)
    const a = decoded.value
    saveAssignments(a)
    setAssignments(a)
    setManual(false)
    setScanning(false)
    setScanMessage('')
    const first = nextAssignment(a, header.matchNumber) ?? nextAssignment(a, 1)
    setHeader(headerFor({ ...header, eventKey: a.eventKey, scoutName: a.scoutName }, a, first?.matchNumber ?? header.matchNumber))
  }
  const [match, dispatch] = useReducer(
    (s: MatchState, e: MatchEvent | { type: 'reset'; header: MatchHeader }) =>
      e.type === 'reset' ? initialMatch(e.header, season) : matchReducer(s, e, season),
    saved?.match ?? initialMatch(header, season),
  )
  // A name set by an assignment QR is shown in the list even if this phone's roster doesn't have it.
  const names = header.scoutName && !roster.includes(header.scoutName) ? [header.scoutName, ...roster] : roster
  const rosterItems = createListCollection({ items: names.map((name) => ({ label: name, value: name })) })
  const startedAt = useRef(saved?.startedAt ?? 0)
  const [payload, setPayload] = useState(saved?.payload ?? '')
  const now = () => (Date.now() - startedAt.current) / 1000
  // Long-pressing a tap button opens a number box for that button (typed count).
  const [editing, setEditing] = useState<{ action: string; value: string } | null>(null)
  const editInput = useRef<HTMLInputElement>(null)
  const longPress = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean }>({ fired: false })
  const onTapDown = (action: string, count: number) => {
    longPress.current.fired = false
    longPress.current.timer = setTimeout(() => {
      longPress.current.fired = true
      setEditing({ action, value: String(count) })
    }, LONG_PRESS_MS)
  }
  const onTapUp = () => clearTimeout(longPress.current.timer)
  const onTapClick = (action: string, el?: HTMLElement) => {
    if (longPress.current.fired) return
    flashTap(el ?? null)
    dispatch({ type: 'tap', action, t: now() })
  }
  const saveEdit = () => {
    if (!editing) return
    // Read the box directly: the number input only reports its value on blur.
    const count = Number(editInput.current?.value ?? editing.value)
    if (Number.isInteger(count) && count >= 0 && count <= MAX_COUNT) dispatch({ type: 'setCount', action: editing.action, count, t: now() })
    setEditing(null)
  }

  // Save everything on each change so nothing is lost when leaving the page.
  useEffect(() => {
    saveSession({ screen, header, match, startedAt: startedAt.current, payload })
  }, [screen, header, match, payload])

  // While the robot is on the field (start step and match):
  // - a drag down at the top of the page must not trigger Android's pull-to-refresh. The session
  //   would survive the reload, but the screen goes blank for a second mid-match.
  // - the floating "?" guide button is hidden (index.css): on small phones it sat on the right
  //   end of Proceed, so a tap there opened the guide instead of starting the match.
  useEffect(() => {
    if (screen !== 'match' && screen !== 'start') return
    const html = document.documentElement
    html.style.overscrollBehaviorY = 'contain'
    html.dataset.scouting = ''
    return () => {
      html.style.overscrollBehaviorY = ''
      delete html.dataset.scouting
    }
  }, [screen])

  // Re-render a few times a second while a clock is visible (match timer, incap, holds).
  const [, setTick] = useState(0)
  useEffect(() => {
    if (screen !== 'match') return
    const id = setInterval(() => setTick((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [screen])

  // Hold buttons: press-and-hold records a duration; a quick double tap locks the hold on
  // until the next tap. A single quick tap records nothing.
  const holdPress = useRef({ downAt: 0, lastQuickTap: 0, latched: false, ignoreUp: false })
  const onHoldDown = (action: string) => {
    const h = holdPress.current
    // A hold that is still running (locked on, or left over after a reload or an interrupted
    // touch) is stopped and saved by this press instead of being thrown away.
    if (h.latched || match.holding) {
      h.latched = false
      h.ignoreUp = true
      dispatch({ type: 'holdEnd', t: now() })
      return
    }
    h.downAt = Date.now()
    dispatch({ type: 'holdStart', action, t: now() })
  }
  const onHoldUp = () => {
    const h = holdPress.current
    if (h.ignoreUp) {
      h.ignoreUp = false
      return
    }
    if (h.latched || !match.holding) return
    const nowMs = Date.now()
    if (nowMs - h.downAt >= QUICK_TAP_MS) return dispatch({ type: 'holdEnd', t: now() })
    if (nowMs - h.lastQuickTap <= DOUBLE_TAP_MS) {
      h.latched = true
      h.lastQuickTap = 0
      return
    }
    h.lastQuickTap = nowMs
    dispatch({ type: 'holdCancel' })
  }

  /** The match timer starts here: after the start step when the season has one. */
  const beginMatch = () => {
    startedAt.current = Date.now()
    holdPress.current = { downAt: 0, lastQuickTap: 0, latched: false, ignoreUp: false }
    setScreen('match')
  }
  /** Leaves the match for the finish screen. A hold or incap still running ends now, so its time
   *  is kept (e.g. defense locked on until the buzzer) instead of being dropped from the QR. */
  const endRunningHold = () => {
    holdPress.current.latched = false
    if (match.holding) dispatch({ type: 'holdEnd', t: now() })
  }
  const goFinish = () => {
    endRunningHold()
    if (isIncap(match)) dispatch({ type: 'incap', t: now() })
    setScreen('finish')
  }
  const start = () => {
    dispatch({ type: 'reset', header })
    if (season.start) setScreen('start')
    else beginMatch()
  }

  const [showMissing, setShowMissing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  /** Finish button: check required fields, then ask before locking the match into a QR. */
  const requestFinish = () => {
    const missing = missingRequired(match, season)
    if (missing.length > 0) {
      setShowMissing(true)
      // Wait a frame so the error text has rendered, then bring the first missing field to the top.
      requestAnimationFrame(() => document.getElementById(`req-${missing[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      return
    }
    setShowMissing(false)
    setConfirming(true)
  }
  const finish = () => {
    setConfirming(false)
    const encoded = encodeRecord(toRecord(match, season), season)
    savePastQr({ label: `${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`, payload: encoded })
    setPayload(encoded)
    setScreen('qr')
  }

  if (screen === 'setup') {
    const ready = header.scoutName !== '' && header.matchNumber > 0 && header.teamNumber > 0
    const assigned = !!assignments && !manual
    const upcoming = assignments ? nextAssignment(assignments, header.matchNumber) : undefined
    const resting = assigned && header.teamNumber === 0
    return (
      <Stack gap="6">
        <TitleBar
          level={1}
          title={t('scoutTitle')}
          after={assignments ? <Badge colorPalette="brand">{assignments.scoutName}</Badge> : undefined}
          end={
            <Button size="sm" variant="outline" px={{ base: '0', sm: '3.5' }} aria-label={t('scanAssignment')} onClick={() => (setScanning(!scanning), setScanMessage(''))}>
              <LuScanLine />
              <Box as="span" hideBelow="sm">
                {t('scanAssignment')}
              </Box>
            </Button>
          }
        />
        {scanning && (
          <Stack gap="2">
            <CameraScanner onText={onAssignmentScan} />
            {scanMessage && <Text color="fg.muted">{scanMessage}</Text>}
          </Stack>
        )}
        <Stack gap="4">
          {assignments && (
            <Field.Root>
              <Switch.Root checked={manual} onCheckedChange={(e) => setOverride(e.checked)}>
                <Switch.HiddenInput />
                <Switch.Control />
                <Switch.Label>{t('override')}</Switch.Label>
              </Switch.Root>
              <Field.HelperText>{t('overrideHelp')}</Field.HelperText>
            </Field.Root>
          )}
          <Field.Root readOnly={assigned}>
            <Field.Label>{t('pickName')}</Field.Label>
            <Select.Root
              collection={rosterItems}
              value={header.scoutName ? [header.scoutName] : []}
              onValueChange={(e) => setHeader({ ...header, scoutName: e.value[0] ?? '' })}
              readOnly={assigned}
            >
              <Select.HiddenSelect />
              <Select.Control>
                <Select.Trigger>
                  <Select.ValueText placeholder="--" />
                </Select.Trigger>
                <Select.IndicatorGroup>
                  <Select.Indicator />
                </Select.IndicatorGroup>
              </Select.Control>
              <Portal>
                <Select.Positioner>
                  <Select.Content>
                    {rosterItems.items.map((item) => (
                      <Select.Item key={item.value} item={item}>
                        {item.label}
                        <Select.ItemIndicator />
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Positioner>
              </Portal>
            </Select.Root>
          </Field.Root>
          <Field.Root readOnly={assigned}>
            <Field.Label>{t('matchNumber')}</Field.Label>
            <NumberWheel
              readOnly={assigned}
              value={header.matchNumber}
              onChange={goToMatch}
              max={Math.max(150, ...(assignments?.matches.map((m) => m.matchNumber) ?? []))}
              doneLabel={t('done')}
            />
            <Field.HelperText>{assigned ? t('lockedByQr') : t('wheelHint')}</Field.HelperText>
          </Field.Root>
          {!resting && (
            <>
              <Field.Root readOnly={assigned}>
                <Field.Label>{t('station')}</Field.Label>
                <StationPicker value={header.station} readOnly={assigned} onChange={(station) => setHeader({ ...header, station })} />
              </Field.Root>
              <Field.Root readOnly={assigned}>
                <Field.Label>{t('teamNumber')}</Field.Label>
                {/* Uncontrolled while typing: a controlled box could jump the cursor on a slow phone
                    (typing 254 gave 245). An assigned team remounts the box via its key instead. */}
                <NumberInput.Root
                  key={`team-${formKey}-${assigned ? header.teamNumber : 'typed'}`}
                  min={1}
                  readOnly={assigned}
                  defaultValue={header.teamNumber ? String(header.teamNumber) : ''}
                  onValueChange={(e) => setHeader({ ...header, teamNumber: Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber })}
                >
                  {/* No up/down arrows: +1 on a team number is never wanted, and the arrows were
                      23x19 px targets right beside the box on a phone. */}
                  <NumberInput.Input inputMode="numeric" enterKeyHint="done" autoComplete="off" />
                </NumberInput.Root>
              </Field.Root>
            </>
          )}
          {resting && (
            <Alert.Root status="warning">
              <Alert.Indicator />
              <Alert.Title>{upcoming ? t('resting', { n: upcoming.matchNumber }) : t('noMoreAssignments')}</Alert.Title>
              {upcoming && (
                <Button size="xs" variant="outline" ms="auto" onClick={() => goToMatch(upcoming.matchNumber)}>
                  {t('matchN', { n: upcoming.matchNumber })}
                </Button>
              )}
            </Alert.Root>
          )}
          <Field.Root>
            <Switch.Root checked={header.practice} onCheckedChange={(e) => setHeader({ ...header, practice: e.checked })}>
              <Switch.HiddenInput />
              <Switch.Control />
              <Switch.Label>{t('practice')}</Switch.Label>
            </Switch.Root>
            <Field.HelperText>{t('practiceHelp')}</Field.HelperText>
          </Field.Root>
          {ready && (
            <Button size="lg" onClick={start}>
              <LuPlay /> {t('start')}
            </Button>
          )}
        </Stack>
        <PastQrList onShow={(p) => (setPayload(p), setScreen('qr'))} />
      </Stack>
    )
  }

  if (screen === 'start' && season.start) {
    return (
      <Stack gap="3">
        <TitleBar
          level={1}
          title={`${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`}
          keepAfterInline
          after={<Badge colorPalette={header.station.startsWith('red') ? 'red' : 'blue'}>{header.station}</Badge>}
          description={t('startStepHint')}
          end={
            <Button size="sm" variant="ghost" onClick={() => setScreen('setup')}>
              <LuArrowLeft /> {t('back')}
            </Button>
          }
        />
        <StartStep
          config={season.start}
          header={header}
          start={match.start}
          preload={match.preload}
          noShow={match.noShow}
          onChange={(start, preload) => dispatch({ type: 'setStart', start, preload })}
          onNoShow={(noShow) => dispatch({ type: 'setNoShow', noShow })}
          onProceed={beginMatch}
        />
      </Stack>
    )
  }

  if (screen === 'match') {
    const phaseIndex = season.phases.findIndex((p) => p.id === match.phase)
    const isLast = phaseIndex === season.phases.length - 1
    const incap = isIncap(match)
    const elapsed = now()
    const incapNow = incap ? elapsed - match.incap[match.incap.length - 1].start : 0
    const incapTotal = match.incap.reduce((sum, i) => sum + ((i.end ?? elapsed) - i.start), 0)
    return (
      <Stack gap="4">
        <StickyShrink>
          <TitleBar
            level={1}
            size="xl"
            title={`${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`}
            keepAfterInline
            after={<Badge colorPalette={header.station.startsWith('red') ? 'red' : 'blue'}>{header.station}</Badge>}
            end={
              <HStack as="span" gap="1" fontVariantNumeric="tabular-nums" color="fg.muted">
                <LuTimer /> {seconds(elapsed)}
              </HStack>
            }
          />
          <PhaseTabs
            labels={[...season.phases.map((p) => p.label), t('phaseEnd')]}
            current={phaseIndex}
            ariaLabel={t('phaseTabs')}
            onPick={(j) => {
              if (j === season.phases.length) return goFinish()
              // Changing phase saves a running hold first (a phase change is blocked while holding).
              if (j !== phaseIndex) endRunningHold()
              for (let k = phaseIndex; k < j; k++) dispatch({ type: 'nextPhase' })
              for (let k = phaseIndex; k > j; k--) dispatch({ type: 'prevPhase' })
            }}
          />
        </StickyShrink>
        <SimpleGrid columns={{ base: 2, md: 3 }} gap="2">
          {season.actions
            .filter((a) => a.phases.includes(match.phase))
            .map((a) => {
              const count = match.log.filter((l) => l.action === a.id && l.phase === match.phase).length
              const holding = match.holding?.action === a.id
              const disabled = !holding && !canPress(match, a.id, season)
              const common = {
                className: 'action-button',
                // Marks the running hold so touch screens keep its solid colour (see index.css hover rule).
                'data-on': holding || undefined,
                height: 'auto',
                minHeight: '20',
                py: '2',
                variant: holding ? ('solid' as const) : ('outline' as const),
                colorPalette: holding ? 'orange' : undefined,
                disabled,
                flexDirection: 'column' as const,
              }
              const heldFor = holding && match.holding ? elapsed - match.holding.t : 0
              const holdTotal = match.log
                .filter((l) => l.action === a.id && l.phase === match.phase)
                .reduce((sum, l) => sum + (l.dur ?? 0), 0)
              const content = (
                <>
                  <Text whiteSpace="normal" textAlign="center" lineHeight="short">
                    {a.label}
                    {a.kind === 'hold' ? ` (${t('hold')})` : ''}
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" fontVariantNumeric="tabular-nums">
                    {a.kind === 'hold' ? (
                      seconds(holdTotal + heldFor)
                    ) : (
                      <span key={count} className={count > 0 ? 'count-pop' : undefined}>
                        {count}
                      </span>
                    )}
                  </Text>
                </>
              )
              return a.kind === 'tap' ? (
                <Button
                  key={a.id}
                  {...common}
                  onPointerDown={() => onTapDown(a.id, count)}
                  onPointerUp={onTapUp}
                  onPointerLeave={onTapUp}
                  onPointerCancel={onTapUp}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={(e) => onTapClick(a.id, e.currentTarget)}
                >
                  {content}
                </Button>
              ) : (
                <Button
                  key={a.id}
                  {...common}
                  onPointerDown={() => onHoldDown(a.id)}
                  onPointerUp={onHoldUp}
                  onPointerLeave={() => holding && !holdPress.current.latched && dispatch({ type: 'holdEnd', t: now() })}
                  // The phone took the touch away (system gesture, call, screen lock): save the hold so far.
                  onPointerCancel={() => holding && !holdPress.current.latched && dispatch({ type: 'holdEnd', t: now() })}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {content}
                </Button>
              )
            })}
        </SimpleGrid>
        <FixCountSheet
          label={season.actions.find((a) => a.id === editing?.action)?.label}
          value={editing?.value}
          inputRef={editInput}
          onSave={saveEdit}
          onClose={() => setEditing(null)}
        />
        <HStack gap="2" wrap="wrap">
          <Button variant="outline" onClick={() => dispatch({ type: 'undo' })} disabled={match.past.length === 0}>
            <LuUndo2 /> {t('undo')}
          </Button>
          <Button variant="outline" onClick={() => dispatch({ type: 'redo' })} disabled={match.future.length === 0}>
            <LuRedo2 /> {t('redo')}
          </Button>
          <Button
            variant={incap ? 'solid' : 'outline'}
            colorPalette="red"
            onClick={() => dispatch({ type: 'incap', t: now() })}
          >
            {incap ? `${t('incapOn')} ${seconds(incapNow)}` : t('incap')}
            {!incap && incapTotal > 0 && <Text as="span" fontVariantNumeric="tabular-nums">({seconds(incapTotal)})</Text>}
          </Button>
          <Checkbox.Root
            checked={match.noShow}
            onCheckedChange={(e) => dispatch({ type: 'setNoShow', noShow: e.checked === true })}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>{t('noShow')}</Checkbox.Label>
          </Checkbox.Root>
        </HStack>
        <HStack justify="space-between">
          <Button variant="ghost" onClick={() => dispatch({ type: 'prevPhase' })} disabled={phaseIndex === 0}>
            <LuArrowLeft /> {t('back')}
          </Button>
          <Button size="lg" onClick={() => (isLast ? goFinish() : (endRunningHold(), dispatch({ type: 'nextPhase' })))}>
            {t('next')} <LuArrowRight />
          </Button>
        </HStack>
      </Stack>
    )
  }

  if (screen === 'finish') {
    const metrics = summarize(toRecord(match, season), season)
    const missing = showMissing ? missingRequired(match, season) : []
    return (
      <Stack gap="6">
        {missing.length > 0 && (
          <Alert.Root status="error">
            <Alert.Indicator />
            <Alert.Title>{t('fillMissing')}</Alert.Title>
          </Alert.Root>
        )}
        <StickyShrink>
          <TitleBar level={1} title={`${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`} />
        </StickyShrink>
        {match.noShow ? (
          <Alert.Root status="info">
            <Alert.Indicator />
            <Alert.Title>{t('noShowFinish')}</Alert.Title>
          </Alert.Root>
        ) : (
          <>
          <Box id="req-endgame" scrollMarginTop="24">
            <Field.Root invalid={missing.includes('endgame')} required>
            <Field.Label>
              {t('endgame')} <Field.RequiredIndicator />
            </Field.Label>
            <RadioCard.Root
              w="full"
              size="sm"
              value={match.endgame ?? null}
              onValueChange={(e) => e.value && dispatch({ type: 'setEndgame', option: e.value })}
            >
              <SimpleGrid columns={2} gap="2">
                {season.endgame.map((o) => (
                  <RadioCard.Item key={o.id} value={o.id}>
                    <RadioCard.ItemHiddenInput />
                    <RadioCard.ItemControl>
                      <RadioCard.ItemText>{o.label}</RadioCard.ItemText>
                      <RadioCard.ItemIndicator />
                    </RadioCard.ItemControl>
                  </RadioCard.Item>
                ))}
              </SimpleGrid>
            </RadioCard.Root>
            <Field.ErrorText>{t('required')}</Field.ErrorText>
            </Field.Root>
          </Box>
          <Stack gap="5">
            {tagGroups(season).map(([category, tags]) => (
              <Stack key={category ?? '-'} gap="3" role="group" aria-label={category ?? t('tags')}>
                <TitleBar level={3} title={category ?? t('tags')} />
                {tags
                  .filter((tag) => tag.kind === 'level')
                  .map((tag) => {
                    const value = match.tags[tag.id]
                    return (
                      <Box key={tag.id} id={`req-${tag.id}`} scrollMarginTop="24">
                        <Field.Root invalid={missing.includes(tag.id)} required={tag.required}>
                          <Field.Label>
                            {tag.label} {tag.required && <Field.RequiredIndicator />}
                          </Field.Label>
                          <LevelPills tag={tag} value={typeof value === 'number' ? value : undefined} onChange={(n) => dispatch({ type: 'setTag', tag: tag.id, value: n })} />
                          <Field.ErrorText>{t('required')}</Field.ErrorText>
                        </Field.Root>
                      </Box>
                    )
                  })}
                <Wrap gap="2">
                  {tags
                    .filter((tag) => tag.kind === 'bool')
                    .map((tag) => (
                      <BoolPill key={tag.id} tag={tag} checked={match.tags[tag.id] === true} onChange={(on) => dispatch({ type: 'setTag', tag: tag.id, value: on })} />
                    ))}
                </Wrap>
              </Stack>
            ))}
          </Stack>
          </>
        )}
        <Field.Root>
          <Field.Label>{t('notes')}</Field.Label>
          <Textarea rows={3} value={match.notes} onChange={(e) => dispatch({ type: 'setNotes', notes: e.target.value })} />
        </Field.Root>
        <Switch.Root checked={!!match.review} onCheckedChange={(e) => dispatch({ type: 'setReview', review: e.checked })} colorPalette="purple">
          <Switch.HiddenInput />
          <Switch.Control />
          <Switch.Label>{t('reviewThisMatch')}</Switch.Label>
        </Switch.Root>
        <Text fontSize="xs" color="fg.muted" mt="-3">
          {t('reviewThisMatchHint')}
        </Text>
        <Card.Root size="sm">
          <Card.Header>
            <TitleBar level={3} title={t('summary')} description={t('confirmFinish')} />
          </Card.Header>
          <Card.Body>
            <FactList
              items={[
                ...season.actions.map((a) => ({
                  label: a.label,
                  value: a.kind === 'hold' ? `${metrics[`${a.id}.sec`]}s` : metrics[`${a.id}.total`],
                })),
                { label: t('incap'), value: `${metrics['incap.sec']}s` },
              ]}
            />
          </Card.Body>
        </Card.Root>
        <HStack justify="space-between">
          <Button variant="ghost" onClick={() => setScreen('match')}>
            <LuArrowLeft /> {t('back')}
          </Button>
          <Button size="lg" onClick={requestFinish}>
            <LuQrCode /> {t('finish')}
          </Button>
        </HStack>
        <Dialog.Root role="alertdialog" open={confirming} onOpenChange={(e) => setConfirming(e.open)} placement="center">
          <Portal>
            <Dialog.Backdrop />
            <Dialog.Positioner>
              <Dialog.Content>
                <Dialog.Header>
                  <Dialog.Title>{t('confirmQrTitle')}</Dialog.Title>
                </Dialog.Header>
                <Dialog.Body>
                  <Text>{t('confirmQrBody', { n: header.matchNumber, team: header.teamNumber })}</Text>
                </Dialog.Body>
                <Dialog.Footer>
                  <Dialog.ActionTrigger asChild>
                    <Button variant="outline">{t('confirmQrNo')}</Button>
                  </Dialog.ActionTrigger>
                  <Button onClick={finish}>
                    <LuQrCode /> {t('confirmQrYes')}
                  </Button>
                </Dialog.Footer>
              </Dialog.Content>
            </Dialog.Positioner>
          </Portal>
        </Dialog.Root>
      </Stack>
    )
  }

  // The QR on screen is this match's (not an old one re-shown), so its info can still be fixed.
  const isCurrent = payload !== '' && payload === encodeRecord(toRecord(match, season), season)
  const saveMistake = (note: string) => {
    const next = { ...match, mistake: note }
    const encoded = encodeRecord(toRecord(next, season), season)
    replacePastQr(payload, { label: `${t('matchN', { n: match.header.matchNumber })} · ${match.header.teamNumber}`, payload: encoded })
    dispatch({ type: 'setMistake', mistake: note })
    setPayload(encoded)
  }
  const saveFix = (fixed: MatchHeader) => {
    const record = { ...toRecord(match, season), header: fixed }
    const encoded = encodeRecord(record, season)
    replacePastQr(payload, { label: `${t('matchN', { n: fixed.matchNumber })} · ${fixed.teamNumber}`, payload: encoded })
    dispatch({ type: 'setHeader', header: fixed })
    setHeader(fixed)
    setPayload(encoded)
  }
  return (
    <Stack gap="4" align="center" textAlign="center">
      <TitleBar
        level={1}
        title={t('showQr')}
        description={isCurrent ? `${t('matchN', { n: match.header.matchNumber })} · ${match.header.teamNumber} · ${match.header.station}${match.header.practice ? ` · ${t('practice')}` : ''}` : undefined}
      />
      <QrLoop payload={payload} />
      {isCurrent && match.mistake && (
        <Badge colorPalette="orange" size="lg" whiteSpace="normal">
          {t('mistakeNote', { note: match.mistake })}
        </Badge>
      )}
      {isCurrent && (
        <HStack gap="2" wrap="wrap" justify="center">
          <FixMatchInfo header={match.header} onSave={saveFix} lockedByQr={!!assignments && !manual} />
          <MistakeNote initial={match.mistake ?? ''} onSave={saveMistake} />
        </HStack>
      )}
      <Button
        size="lg"
        onClick={() => {
          const following = header.matchNumber + 1
          const next = assignments && !manual ? nextAssignment(assignments, following) : undefined
          const target = next?.matchNumber ?? following
          setHeader(
            assignments && !manual
              ? headerFor({ ...header, practice: false }, assignments, target)
              : { ...header, matchNumber: target, teamNumber: 0, practice: false },
          )
          setScreen('setup')
        }}
      >
        {t('newMatch')}
      </Button>
    </Stack>
  )
}

/** Six station buttons that share the full width, so they fit on narrow phones (360-390 px). */
function StationPicker({ value, readOnly, onChange }: { value: Station; readOnly?: boolean; onChange: (s: Station) => void }) {
  return (
    <SegmentGroup.Root size="sm" w="full" value={value} readOnly={readOnly} onValueChange={(e) => e.value && onChange(e.value as Station)}>
      <SegmentGroup.Indicator />
      {STATIONS.map((s) => (
        <SegmentGroup.Item key={s} value={s} flex="1" minW="0" px="0" justifyContent="center" color={s.startsWith('red') ? 'red.fg' : 'blue.fg'}>
          <SegmentGroup.ItemText>{s}</SegmentGroup.ItemText>
          <SegmentGroup.ItemHiddenInput />
        </SegmentGroup.Item>
      ))}
    </SegmentGroup.Root>
  )
}

/** Tags grouped by their season category, in config order (uncategorised tags last). */
function tagGroups(season: Season): [string | undefined, Season['tags']][] {
  const groups = new Map<string | undefined, Season['tags']>()
  for (const tag of season.tags) groups.set(tag.category, [...(groups.get(tag.category) ?? []), tag])
  const uncategorised = groups.get(undefined)
  groups.delete(undefined)
  return [...groups.entries(), ...(uncategorised ? [[undefined, uncategorised] as [undefined, Season['tags']]] : [])]
}

/** QR screen: a one-line "I made a mistake" note that rides in the QR and shows on the hub Check page. */
function MistakeNote({ initial, onSave }: { initial: string; onSave: (note: string) => void }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(initial)
  if (!open)
    return (
      <Button variant="outline" colorPalette="orange" onClick={() => (setNote(initial), setOpen(true))}>
        <LuTriangleAlert /> {t('iMadeMistake')}
      </Button>
    )
  return (
    <Card.Root size="sm" w="full" textAlign="start">
      <Card.Body>
        <Stack gap="3">
          <Field.Root>
            <Field.Label>{t('mistakeWhat')}</Field.Label>
            <Input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} />
          </Field.Root>
          <HStack justify="end">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              colorPalette="orange"
              disabled={!note.trim()}
              onClick={() => {
                onSave(note.trim())
                setOpen(false)
              }}
            >
              {t('addToQr')}
            </Button>
          </HStack>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}

/**
 * QR screen: lets the scout correct match number, team, station or practice before the hub scans.
 * With an assignment QR (no override) the match, team and station are locked; only practice changes.
 */
function FixMatchInfo({ header, onSave, lockedByQr }: { header: MatchHeader; onSave: (h: MatchHeader) => void; lockedByQr?: boolean }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(header)
  if (!open)
    return (
      <Button variant="outline" onClick={() => (setDraft(header), setOpen(true))}>
        {t('editMatchInfo')}
      </Button>
    )
  const save = () => {
    if (!(draft.matchNumber > 0 && draft.teamNumber > 0)) return
    onSave(draft)
    setOpen(false)
  }
  return (
    <Card.Root size="sm" w="full" textAlign="start">
      <Card.Body>
        <Stack gap="4">
          <HStack gap="3">
            <Field.Root readOnly={lockedByQr}>
              <Field.Label>{t('matchNumber')}</Field.Label>
              <NumberInput.Root
                min={1}
                readOnly={lockedByQr}
                defaultValue={String(header.matchNumber)}
                onValueChange={(e) => setDraft({ ...draft, matchNumber: Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber })}
              >
                <NumberInput.Input inputMode="numeric" />
              </NumberInput.Root>
            </Field.Root>
            <Field.Root readOnly={lockedByQr}>
              <Field.Label>{t('teamNumber')}</Field.Label>
              <NumberInput.Root
                min={1}
                readOnly={lockedByQr}
                defaultValue={String(header.teamNumber)}
                onValueChange={(e) => setDraft({ ...draft, teamNumber: Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber })}
              >
                <NumberInput.Input inputMode="numeric" />
              </NumberInput.Root>
            </Field.Root>
          </HStack>
          <Field.Root readOnly={lockedByQr}>
            <Field.Label>{t('station')}</Field.Label>
            <StationPicker value={draft.station} readOnly={lockedByQr} onChange={(station) => setDraft({ ...draft, station })} />
            {lockedByQr && <Field.HelperText>{t('lockedByQr')}</Field.HelperText>}
          </Field.Root>
          <Switch.Root checked={draft.practice} onCheckedChange={(e) => setDraft({ ...draft, practice: e.checked })}>
            <Switch.HiddenInput />
            <Switch.Control />
            <Switch.Label>{t('practice')}</Switch.Label>
          </Switch.Root>
          <HStack justify="end">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={save}>
              <LuCheck /> {t('save')}
            </Button>
          </HStack>
        </Stack>
      </Card.Body>
    </Card.Root>
  )
}

function PastQrList({ onShow }: { onShow: (payload: string) => void }) {
  const { t } = useLang()
  const past = loadPastQrs()
  if (past.length === 0) return null
  return (
    <Stack gap="3">
      <TitleBar title={t('pastQrs')} after={<Badge>{past.length}</Badge>} />
      <Stack gap="1">
        {past.map((q) => (
          <Button key={q.savedAt} variant="outline" justifyContent="start" onClick={() => onShow(q.payload)}>
            <LuQrCode /> {q.label}
          </Button>
        ))}
      </Stack>
    </Stack>
  )
}
