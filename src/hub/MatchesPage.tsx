// Front-end: hub "Matches" page, laid out like the whitepaper's schedule: match number with a
// check (played) or clock, red and blue alliance blocks (winner outlined, our team highlighted),
// actual or predicted scores with win %, and ranking-point icons (● win, ◆ bonus). Picking a
// match (or arriving with ?m=) opens the 6-robot preview above the list. Statbotics predictions
// can be fetched (or pasted when offline) and shown in an extra "SB" column, with a count of how
// many played matches each source called right.
import { HubSkeleton, ProgressButton } from '../shared/motion'
import { useEffect, useMemo, useState } from 'react'
import { Badge, Box, Button, Card, Grid, HStack, Link, Stack, Switch, Text, Textarea } from '@chakra-ui/react'
import { EmptyState, TitleBar, toaster } from '@team6083/ui'
import { LuCalendarX, LuCheck, LuClipboardPaste, LuClock, LuDownload } from 'react-icons/lu'
import { STATIONS } from '../core/match'
import { predictMatch, predictRp } from '../core/predict'
import type { Season } from '../core/season'
import { compareAccuracy, fetchStatbotics, parseStatbotics, statboticsUrl, type SbPredictions } from '../core/statbotics'
import { teamStats } from '../core/stats'
import type { ScheduledMatch } from '../core/tba'
import { useLang } from '../i18n/LangContext'
import { MatchPreview } from './MatchPreview'
import { loadStatbotics, saveStatbotics, type StoredStatbotics } from './storage'
import { useHubData } from './useHubData'

export function MatchesPage({ season, ourTeam, initialMatch }: { season: Season; ourTeam: number; initialMatch?: number }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [ours, setOurs] = useState(false)
  const [selected, setSelected] = useState<number | undefined>(initialMatch)
  const stats = useMemo(() => (records ? teamStats(records, season) : []), [records, season])
  const [sb, setSb] = useState<StoredStatbotics>()
  const [pasting, setPasting] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void loadStatbotics().then(setSb)
  }, [])

  if (loading) return <HubSkeleton />
  if (!event || event.schedule.length === 0) {
    return (
      <Stack gap="6">
        <TitleBar level={1} title={t('matchesTitle')} />
        <EmptyState icon={<LuCalendarX />} title={t('noEventData')} description={t('needEventHint')} />
      </Stack>
    )
  }

  const isOurs = (m: ScheduledMatch) => Object.values(m.teams).includes(ourTeam)
  const rows = event.schedule.filter((m) => !ours || isOurs(m))
  // Default preview: our next unplayed match, else the next unplayed one.
  const upcoming = event.schedule.find((m) => !m.played && isOurs(m)) ?? event.schedule.find((m) => !m.played)
  const previewMatch = event.schedule.find((m) => m.matchNumber === (selected ?? upcoming?.matchNumber))

  const sbMatches: SbPredictions | undefined = sb && sb.eventKey === event.eventKey ? sb.matches : undefined
  const keepSb = async (matches: SbPredictions) => {
    const stored = { eventKey: event.eventKey, updatedAt: new Date().toISOString(), matches }
    await saveStatbotics(stored)
    setSb(stored)
    toaster.create({ title: t('sbLoaded', { n: Object.keys(matches).length }), type: 'success' })
  }
  const getSb = async () => {
    setBusy(true)
    try {
      await keepSb(await fetchStatbotics(event.eventKey))
    } catch (err) {
      toaster.create({ title: t('sbFailed'), description: (err as Error).message, type: 'error' })
    } finally {
      setBusy(false)
    }
  }
  const pasteSb = async () => {
    try {
      await keepSb(parseStatbotics(JSON.parse(pasteText)))
      setPasting(false)
      setPasteText('')
    } catch {
      toaster.create({ title: t('sbBadPaste'), type: 'error' })
    }
  }
  const accuracy = sbMatches ? compareAccuracy(event.schedule, (m) => predictMatch(m, stats).redWin, sbMatches) : undefined

  const winRp = season.ranking?.win ?? 2
  const sbWinner = (n: number) => {
    const p = sbMatches?.[n]
    return !p || p.redWin === 0.5 ? undefined : p.redWin > 0.5 ? 'red' : 'blue'
  }
  const row = (m: ScheduledMatch) => {
    const p = predictMatch(m, stats)
    const rp = predictRp(m, stats, season)
    const winner = m.score ? (m.score.red > m.score.blue ? 'red' : m.score.blue > m.score.red ? 'blue' : undefined) : p.favourite === 'even' ? undefined : p.favourite
    const icons = (color: 'red' | 'blue') => {
      if (m.score) {
        const tbaRp = m.breakdown?.[color]?.rp
        const bonus = typeof tbaRp === 'number' ? Math.max(0, tbaRp - (winner === color ? winRp : 0)) : 0
        return `${winner === color ? '●' : ''}${'◆'.repeat(bonus)}`
      }
      return `${winner === color ? '●' : ''}${'◆'.repeat(rp[color].bonus.length)}`
    }
    const block = (color: 'red' | 'blue') => (
      <HStack
        bg={`${color}.solid`}
        color={`${color}.contrast`}
        justify="space-around"
        px="2"
        py="1.5"
        borderWidth="3px"
        borderColor={winner === color ? 'fg' : 'transparent'}
        fontWeight={winner === color ? 'bold' : 'normal'}
        fontSize={{ base: 'sm', sm: 'md', md: 'lg' }}
        fontVariantNumeric="tabular-nums"
      >
        {STATIONS.filter((s) => s.startsWith(color)).map((s) => (
          <Box key={s} px="1" bg={m.teams[s] === ourTeam ? 'yellow.solid' : undefined} color={m.teams[s] === ourTeam ? 'yellow.contrast' : undefined}>
            {m.teams[s]}
          </Box>
        ))}
      </HStack>
    )
    const score = (color: 'red' | 'blue') =>
      m.score ? (
        <Text fontWeight={winner === color ? 'bold' : 'normal'}>{m.score[color]}</Text>
      ) : (
        <Text fontStyle="italic" color="fg.muted">
          {p[color]}
        </Text>
      )
    const winPct = Math.round((p.redWin >= 0.5 ? p.redWin : 1 - p.redWin) * 100)
    return (
      <Grid
        key={m.matchNumber}
        as="button"
        aria-label={`match ${m.matchNumber}`}
        onClick={() => {
          setSelected(m.matchNumber)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        templateColumns={
          sbMatches
            ? { base: '2rem minmax(0,1fr) 3rem 3.25rem 2.25rem', sm: '3rem minmax(0,1fr) 4rem 4.5rem 3rem' }
            : { base: '2.25rem minmax(0,1fr) 3.25rem 2.5rem', sm: '3rem minmax(0,1fr) 4rem 3rem' }
        }
        columnGap={{ base: '1', sm: '2' }}
        alignItems="center"
        py="2"
        px="1"
        w="full"
        textAlign="start"
        borderBottomWidth="1px"
        bg={isOurs(m) ? 'green.subtle' : m.matchNumber === previewMatch?.matchNumber ? 'bg.muted' : undefined}
      >
        <Stack gap="0.5" align="center" fontSize={{ base: 'md', sm: 'lg' }}>
          <Text fontVariantNumeric="tabular-nums">{m.matchNumber}</Text>
          {m.played ? <LuCheck /> : <LuClock />}
        </Stack>
        <Stack gap="0">
          {block('red')}
          {block('blue')}
        </Stack>
        <Stack gap="1" align="end" fontVariantNumeric="tabular-nums">
          {score('red')}
          {score('blue')}
          {!m.score && winner && (
            <Text fontSize="2xs" color={`${winner}.fg`}>
              {t('winChance', { p: winPct })}
            </Text>
          )}
        </Stack>
        {sbMatches && (
          <Stack gap="1" align="end" fontVariantNumeric="tabular-nums" borderStartWidth="1px" ps="2" color="fg.muted" aria-label={t('sbColumn')}>
            {sbMatches[m.matchNumber] ? (
              <>
                <Text color={sbWinner(m.matchNumber) === 'red' ? 'red.fg' : undefined}>{sbMatches[m.matchNumber].red}</Text>
                <Text color={sbWinner(m.matchNumber) === 'blue' ? 'blue.fg' : undefined}>{sbMatches[m.matchNumber].blue}</Text>
                <Text fontSize="2xs">SB {Math.round(Math.max(sbMatches[m.matchNumber].redWin, 1 - sbMatches[m.matchNumber].redWin) * 100)}%</Text>
              </>
            ) : (
              <Text>–</Text>
            )}
          </Stack>
        )}
        <Stack gap="1" borderStartWidth="1px" ps="2" fontSize="sm" opacity={m.score ? 1 : 0.6}>
          <Text minH="5">{icons('red')}</Text>
          <Text minH="5">{icons('blue')}</Text>
        </Stack>
      </Grid>
    )
  }

  return (
    <Stack gap="6">
      <TitleBar level={1} title={t('matchesTitle')} after={<Badge>{event.schedule.length}</Badge>} />
      {previewMatch && (
        <MatchPreview
          match={previewMatch}
          prediction={predictMatch(previewMatch, stats)}
          stats={stats}
          teams={event.teams}
          season={season}
          ourTeam={ourTeam}
        />
      )}
      <Switch.Root checked={ours} onCheckedChange={(e) => setOurs(e.checked)}>
        <Switch.HiddenInput />
        <Switch.Control />
        <Switch.Label>{t('ourMatches')}</Switch.Label>
      </Switch.Root>
      <Card.Root size="sm" variant="subtle">
        <Card.Body>
          <Stack gap="2">
            <HStack justify="space-between" wrap="wrap" gap="2">
              <Text fontWeight="semibold">{t('sbTitle')}</Text>
              <HStack gap="2">
                <ProgressButton size="sm" variant="outline" busy={busy} onClick={() => void getSb()}>
                  <LuDownload /> {t('sbFetch')}
                </ProgressButton>
                <Button size="sm" variant="ghost" onClick={() => setPasting(!pasting)}>
                  <LuClipboardPaste /> {t('sbPaste')}
                </Button>
              </HStack>
            </HStack>
            {accuracy ? (
              <Text fontSize="sm" aria-label={t('sbAccuracyLabel')}>
                {t('sbAccuracy', { ours: accuracy.ours, sb: accuracy.statbotics, n: accuracy.played, nsb: accuracy.both })}
              </Text>
            ) : (
              <Text fontSize="sm" color="fg.muted">
                {t('sbHint')}
              </Text>
            )}
            {pasting && (
              <Stack gap="2">
                <Text fontSize="xs" color="fg.muted">
                  {t('sbPasteHint')}{' '}
                  <Link href={statboticsUrl(event.eventKey)} target="_blank" rel="noreferrer" colorPalette="brand">
                    {statboticsUrl(event.eventKey)}
                  </Link>
                </Text>
                <Textarea rows={4} aria-label={t('sbPaste')} value={pasteText} onChange={(e) => setPasteText(e.target.value)} fontFamily="mono" fontSize="xs" />
                <Button size="sm" alignSelf="end" disabled={!pasteText.trim()} onClick={() => void pasteSb()}>
                  <LuCheck /> {t('save')}
                </Button>
              </Stack>
            )}
          </Stack>
        </Card.Body>
      </Card.Root>
      <Text color="fg.muted" fontSize="xs">
        {t('rpLegend')}
      </Text>
      <Stack gap="0" aria-label={t('matchesTitle')}>
        {rows.map(row)}
      </Stack>
    </Stack>
  )
}
