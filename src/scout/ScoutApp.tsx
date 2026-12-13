// Front-end: scout mode. Walks one scout through a match: setup -> phase screens (action
// buttons driven by the season config) -> endgame/tags/notes -> looping QR for the hub.
// Built with Chakra UI v3 via the team library (@team6083/ui).
import { useReducer, useRef, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Field,
  HStack,
  Input,
  NativeSelect,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
} from '@chakra-ui/react'
import { TitleBar } from '@team6083/ui'
import { LuQrCode } from 'react-icons/lu'
import {
  STATIONS,
  canPress,
  initialMatch,
  isIncap,
  matchReducer,
  summarize,
  toRecord,
  type MatchEvent,
  type MatchHeader,
  type MatchState,
  type Station,
} from '../core/match'
import { encodeRecord } from '../core/qr'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { loadPastQrs, savePastQr } from './pastQrs'
import { QrLoop } from './QrLoop'

type Screen = 'setup' | 'match' | 'finish' | 'qr'

interface Props {
  season: Season
  roster: string[]
  eventKey: string
}

export function ScoutApp({ season, roster, eventKey }: Props) {
  const { t } = useLang()
  const [screen, setScreen] = useState<Screen>('setup')
  const [header, setHeader] = useState<MatchHeader>({
    eventKey,
    matchNumber: 1,
    teamNumber: 0,
    station: 'red1',
    scoutName: '',
    practice: false,
  })
  const [match, dispatch] = useReducer(
    (s: MatchState, e: MatchEvent | { type: 'reset'; header: MatchHeader }) =>
      e.type === 'reset' ? initialMatch(e.header, season) : matchReducer(s, e, season),
    initialMatch(header, season),
  )
  const startedAt = useRef(0)
  const [payload, setPayload] = useState('')
  const now = () => (Date.now() - startedAt.current) / 1000

  const start = () => {
    dispatch({ type: 'reset', header })
    startedAt.current = Date.now()
    setScreen('match')
  }

  const finish = () => {
    const encoded = encodeRecord(toRecord(match), season)
    savePastQr({ label: `${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`, payload: encoded })
    setPayload(encoded)
    setScreen('qr')
  }

  if (screen === 'setup') {
    const ready = header.scoutName !== '' && header.matchNumber > 0 && header.teamNumber > 0
    return (
      <Stack gap="6">
        <TitleBar level={1} title={t('scoutTitle')} />
        <Stack gap="4">
          <Field.Root>
            <Field.Label>{t('pickName')}</Field.Label>
            <NativeSelect.Root>
              <NativeSelect.Field
                value={header.scoutName}
                onChange={(e) => setHeader({ ...header, scoutName: e.target.value })}
              >
                <option value="">--</option>
                {roster.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </Field.Root>
          <HStack gap="3" align="end">
            <Field.Root>
              <Field.Label>{t('matchNumber')}</Field.Label>
              <Input
                type="number"
                inputMode="numeric"
                value={header.matchNumber || ''}
                onChange={(e) => setHeader({ ...header, matchNumber: Number(e.target.value) })}
              />
            </Field.Root>
            <Field.Root>
              <Field.Label>{t('station')}</Field.Label>
              <NativeSelect.Root>
                <NativeSelect.Field
                  value={header.station}
                  onChange={(e) => setHeader({ ...header, station: e.target.value as Station })}
                >
                  {STATIONS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
          </HStack>
          <Field.Root>
            <Field.Label>{t('teamNumber')}</Field.Label>
            <Input
              type="number"
              inputMode="numeric"
              value={header.teamNumber || ''}
              onChange={(e) => setHeader({ ...header, teamNumber: Number(e.target.value) })}
            />
          </Field.Root>
          <Checkbox.Root
            checked={header.practice}
            onCheckedChange={(e) => setHeader({ ...header, practice: e.checked === true })}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>{t('practice')}</Checkbox.Label>
          </Checkbox.Root>
          {ready ? (
            <Button size="lg" onClick={start}>
              {t('start')}
            </Button>
          ) : null}
        </Stack>
        <PastQrList onShow={(p) => (setPayload(p), setScreen('qr'))} />
      </Stack>
    )
  }

  if (screen === 'match') {
    const phaseIndex = season.phases.findIndex((p) => p.id === match.phase)
    const isLast = phaseIndex === season.phases.length - 1
    const incap = isIncap(match)
    return (
      <Stack gap="4">
        <TitleBar
          level={1}
          size="xl"
          title={`${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`}
          keepAfterInline
          after={<Badge colorPalette={header.station.startsWith('red') ? 'red' : 'blue'}>{header.station}</Badge>}
          end={
            <Badge colorPalette="brand" size="lg">
              {season.phases[phaseIndex].label}
            </Badge>
          }
        />
        <SimpleGrid columns={{ base: 2, md: 3 }} gap="2">
          {season.actions
            .filter((a) => a.phases.includes(match.phase))
            .map((a) => {
              const count = match.log.filter((l) => l.action === a.id && l.phase === match.phase).length
              const holding = match.holding?.action === a.id
              const disabled = !holding && !canPress(match, a.id, season)
              const common = {
                className: 'action-button',
                height: '20',
                variant: holding ? ('solid' as const) : ('outline' as const),
                colorPalette: holding ? 'orange' : undefined,
                disabled,
                flexDirection: 'column' as const,
              }
              const content = (
                <>
                  <Text>
                    {a.label}
                    {a.kind === 'hold' ? ` (${t('hold')})` : ''}
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" fontVariantNumeric="tabular-nums">
                    {count}
                  </Text>
                </>
              )
              return a.kind === 'tap' ? (
                <Button key={a.id} {...common} onClick={() => dispatch({ type: 'tap', action: a.id, t: now() })}>
                  {content}
                </Button>
              ) : (
                <Button
                  key={a.id}
                  {...common}
                  onPointerDown={() => dispatch({ type: 'holdStart', action: a.id, t: now() })}
                  onPointerUp={() => dispatch({ type: 'holdEnd', t: now() })}
                  onPointerLeave={() => holding && dispatch({ type: 'holdEnd', t: now() })}
                >
                  {content}
                </Button>
              )
            })}
        </SimpleGrid>
        <HStack gap="2" wrap="wrap">
          <Button variant="outline" onClick={() => dispatch({ type: 'undo' })} disabled={match.log.length === 0}>
            {t('undo')}
          </Button>
          <Button variant="outline" onClick={() => dispatch({ type: 'redo' })} disabled={match.redo.length === 0}>
            {t('redo')}
          </Button>
          <Button
            variant={incap ? 'solid' : 'outline'}
            colorPalette="red"
            onClick={() => dispatch({ type: 'incap', t: now() })}
          >
            {incap ? t('incapOn') : t('incap')}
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
            {t('back')}
          </Button>
          <Button size="lg" onClick={() => (isLast ? setScreen('finish') : dispatch({ type: 'nextPhase' }))}>
            {t('next')}
          </Button>
        </HStack>
      </Stack>
    )
  }

  if (screen === 'finish') {
    const metrics = summarize(match, season)
    return (
      <Stack gap="6">
        <TitleBar level={1} title={`${t('matchN', { n: header.matchNumber })} · ${header.teamNumber}`} />
        <Stack gap="3">
          <TitleBar title={t('endgame')} />
          <SimpleGrid columns={2} gap="2">
            {season.endgame.map((o) => (
              <Button
                key={o.id}
                variant={match.endgame === o.id ? 'solid' : 'outline'}
                aria-pressed={match.endgame === o.id}
                onClick={() => dispatch({ type: 'setEndgame', option: o.id })}
              >
                {o.label}
              </Button>
            ))}
          </SimpleGrid>
        </Stack>
        <Stack gap="3">
          <TitleBar title={t('tags')} />
          {season.tags.map((tag) => (
            <HStack key={tag.id} justify="space-between" wrap="wrap">
              <Text>{tag.label}</Text>
              <HStack gap="1">
                {(tag.kind === 'bool' ? [true, false] : [1, 2, 3, 4]).map((v) => (
                  <Button
                    key={String(v)}
                    size="sm"
                    variant={match.tags[tag.id] === v ? 'solid' : 'outline'}
                    onClick={() => dispatch({ type: 'setTag', tag: tag.id, value: v })}
                  >
                    {typeof v === 'boolean' ? (v ? t('yes') : t('no')) : v}
                  </Button>
                ))}
              </HStack>
            </HStack>
          ))}
        </Stack>
        <Field.Root>
          <Field.Label>{t('notes')}</Field.Label>
          <Textarea value={match.notes} onChange={(e) => dispatch({ type: 'setNotes', notes: e.target.value })} />
        </Field.Root>
        <Card.Root size="sm">
          <Card.Body>
            <Stack gap="3">
              <TitleBar level={3} title={t('summary')} />
              <Stack gap="1">
                {season.actions.map((a) => (
                  <HStack key={a.id} justify="space-between">
                    <Text color="fg.muted">{a.label}</Text>
                    <Text fontVariantNumeric="tabular-nums">
                      {a.kind === 'hold' ? `${metrics[`${a.id}.sec`]}s` : metrics[`${a.id}.total`]}
                    </Text>
                  </HStack>
                ))}
                <HStack justify="space-between">
                  <Text color="fg.muted">{t('incap')}</Text>
                  <Text fontVariantNumeric="tabular-nums">{metrics['incap.sec']}s</Text>
                </HStack>
              </Stack>
              <Text color="fg.muted">{t('confirmFinish')}</Text>
            </Stack>
          </Card.Body>
        </Card.Root>
        <HStack justify="space-between">
          <Button variant="ghost" onClick={() => setScreen('match')}>
            {t('back')}
          </Button>
          <Button size="lg" onClick={finish}>
            <LuQrCode /> {t('finish')}
          </Button>
        </HStack>
      </Stack>
    )
  }

  return (
    <Stack gap="4" align="center" textAlign="center">
      <TitleBar level={1} title={t('showQr')} />
      <QrLoop payload={payload} />
      <Button
        size="lg"
        onClick={() => {
          setHeader({ ...header, matchNumber: header.matchNumber + 1, teamNumber: 0, practice: false })
          setScreen('setup')
        }}
      >
        {t('newMatch')}
      </Button>
    </Stack>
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
