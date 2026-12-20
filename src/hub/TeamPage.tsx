// Front-end: hub Team page, laid out like the whitepaper's Team Details screen: "To L4M" toggle,
// big team number, notes box, then grey-pill sections (Misc. Data, Pickability, Ranking Info,
// Totals Data, Action Data) with a rank beside every datapoint and Avg/Mdn/Max/Min/SD columns.
// Tapping a datapoint opens its per-match bar chart (One/Split, Add team up to 4, Go to match);
// prev/next arrows step team by team, which doubles as the outlier check. Tags, pit scouting
// answers and scout notes below.
import { deepSolid } from '../shared/contrast'
import { HubSkeleton } from '../shared/motion'
import { useEffect, useMemo, useState } from 'react'
import { Badge, Box, Button, createListCollection, Heading, HStack, IconButton, Portal, SegmentGroup, Select, Stack, Text, Textarea, Wrap } from '@chakra-ui/react'
import { EmptyState } from '@team6083/ui'
import { LuArrowLeft, LuArrowRight, LuChartColumn, LuPencil, LuX } from 'react-icons/lu'
import { rankTeams } from '../core/picklist'
import { predictedRankings } from '../core/rankings'
import type { Season } from '../core/season'
import { metricRanks, statColumns, teamMatches, teamStats } from '../core/stats'
import { tagCounts, type TagCount } from '../core/tags'
import { useLang } from '../i18n/LangContext'
import { teamHref } from '../useHashRoute'
import { MatchBars, SERIES_COLORS } from './MatchBars'
import { chipRows, DatapointTable, FactRows, SectionHeader, TagChip, tagPalette } from './parts'
import { loadNotes, loadPicklist, loadPits, saveNotes } from './storage'
import { PitSection } from './PitSection'
import type { PitRecord } from '../core/pit'
import { useHubData } from './useHubData'

const MAX_TEAMS = 4

export function TeamPage({ season, team }: { season: Season; team: number }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [l4m, setL4m] = useState(false)
  const [metric, setMetric] = useState<string>()
  const [split, setSplit] = useState(false)
  const [extra, setExtra] = useState<number[]>([])
  const [selected, setSelected] = useState<{ team: number; match: number }>()
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [editing, setEditing] = useState<string | null>(null)
  const [weights, setWeights] = useState(season.pickWeights)
  const [pits, setPits] = useState<PitRecord[]>([])

  useEffect(() => {
    void loadNotes().then(setNotes)
    void loadPits().then(setPits)
    void loadPicklist().then((p) => p && setWeights(p.weights))
  }, [])
  // A new team starts with a clean chart.
  useEffect(() => {
    setExtra([])
    setSelected(undefined)
    setEditing(null)
  }, [team])

  const opts = { lastN: l4m ? 4 : undefined }
  const stats = useMemo(() => (records ? teamStats(records, season, opts) : []), [records, season, l4m]) // eslint-disable-line react-hooks/exhaustive-deps
  const ranks = useMemo(() => metricRanks(stats, season), [stats, season])
  const pick = useMemo(() => rankTeams(stats, weights), [stats, weights])
  const rankings = useMemo(() => (event ? predictedRankings(event.schedule, stats, season) : []), [event, stats, season])
  const counts = useMemo(() => (records ? tagCounts(records, season) : new Map<number, TagCount[]>()), [records, season])

  if (loading || !records) return <HubSkeleton />
  const names = new Map(event?.teams.map((tm) => [tm.number, tm.name]) ?? [])
  const teams = [...new Set([...stats.map((s) => s.team), ...(event?.teams.map((tm) => tm.number) ?? [])])].sort((a, b) => a - b)
  const index = teams.indexOf(team)
  const stat = stats.find((s) => s.team === team)
  const myRanks = ranks.get(team) ?? {}
  const pickIndex = pick.findIndex((p) => p.team === team)
  const ranking = rankings.find((r) => r.team === team)
  const columns = statColumns(season)
  const labels = { datapoint: t('datapoint'), avg: t('avgShort'), median: t('mdnShort'), max: t('maxShort'), min: t('minShort'), sd: t('sdShort') }
  const rowsFor = (keys: typeof columns) =>
    stat
      ? keys.map((c) => ({ key: c.key, label: c.label, rank: myRanks[c.key], summary: stat.metrics[c.key], unit: c.unit === 'sec' ? 's' : '' }))
      : []
  const pointCols = columns.filter((c) => c.key.startsWith('points.'))
  const otherCols = columns.filter((c) => !c.key.startsWith('points.'))
  const series = [team, ...extra].map((tm) => ({ team: tm, matches: teamMatches(records, season, tm, opts) }))
  const myMatches = series[0].matches
  const teamItems = createListCollection({
    items: teams.filter((tm) => tm !== team && !extra.includes(tm)).map((tm) => ({ label: String(tm), value: String(tm) })),
  })
  const myTags = counts.get(team) ?? []
  const categories = [...new Set(season.tags.map((tg) => tg.category ?? 'Other'))]

  const chartCard = metric && stat ? (
        <Stack gap="3" borderWidth="1px" rounded="l3" p="4">
          <HStack justify="space-between" align="start" wrap="wrap" gap="3">
            <Stack gap="0">
              <Heading size="lg">{columns.find((c) => c.key === metric)?.label}</Heading>
              <Text color="fg.muted" fontSize="lg">
                {team}
              </Text>
            </Stack>
            <SegmentGroup.Root size="sm" value={split ? 'split' : 'one'} onValueChange={(e) => setSplit(e.value === 'split')}>
              <SegmentGroup.Indicator />
              <SegmentGroup.Items
                items={[
                  { value: 'one', label: t('one') },
                  { value: 'split', label: t('split') },
                ]}
              />
            </SegmentGroup.Root>
          </HStack>
          <Wrap gap="2" align="center">
            {series.map((s, i) => (
              <TagChip
                key={s.team}
                dot
                palette={SERIES_COLORS[i].split('.')[0]}
                end={
                  i > 0 ? (
                    <Box as="button" aria-label={`${t('remove')} ${s.team}`} onClick={() => setExtra(extra.filter((x) => x !== s.team))}>
                      <LuX />
                    </Box>
                  ) : undefined
                }
              >
                {s.team}
              </TagChip>
            ))}
            {series.length < MAX_TEAMS && teamItems.items.length > 0 && (
              <Select.Root
                collection={teamItems}
                size="sm"
                width="36"
                value={[]}
                onValueChange={(e) => e.value[0] && setExtra([...extra, Number(e.value[0])])}
              >
                <Select.HiddenSelect />
                <Select.Control>
                  <Select.Trigger aria-label={t('addTeam')}>
                    <Select.ValueText placeholder={`+ ${t('addTeam')}`} />
                  </Select.Trigger>
                </Select.Control>
                <Portal>
                  <Select.Positioner>
                    <Select.Content>
                      {teamItems.items.map((item) => (
                        <Select.Item key={item.value} item={item}>
                          {item.label}
                        </Select.Item>
                      ))}
                    </Select.Content>
                  </Select.Positioner>
                </Portal>
              </Select.Root>
            )}
          </Wrap>
          <MatchBars metric={metric} series={series} split={split} selected={selected} onSelect={setSelected} xLabel={t('matchNumberAxis')} />
          <HStack justify="space-between">
            <Text color="fg.muted" fontSize="sm">
              {selected ? `${selected.team} · ${t('matchN', { n: selected.match })}` : t('tapBarHint')}
            </Text>
            <Button size="sm" variant="subtle" disabled={!selected} asChild={!!selected}>
              {selected ? <a href={`#/hub/matches?m=${selected.match}`}>{t('goToMatch')}</a> : <span>{t('goToMatch')}</span>}
            </Button>
          </HStack>
        </Stack>
  ) : null
  const pointsSelected = !!metric && pointCols.some((c) => c.key === metric)

  return (
    <Stack gap="5">
      <HStack justify="space-between" gap="2">
        <IconButton variant="ghost" aria-label={t('prevTeam')} disabled={index <= 0} asChild={index > 0}>
          {index > 0 ? (
            <a href={teamHref(teams[index - 1])}>
              <LuArrowLeft />
            </a>
          ) : (
            <LuArrowLeft />
          )}
        </IconButton>
        <Button colorPalette="green" variant={l4m ? 'solid' : 'subtle'} {...(l4m ? deepSolid('green') : {})} size={{ base: 'md', sm: 'lg' }} onClick={() => setL4m(!l4m)} aria-pressed={l4m}>
          {l4m ? t('allMatches') : t('toL4m')}
        </Button>
        <Heading as="h1" size={{ base: '4xl', sm: '5xl' }} fontVariantNumeric="tabular-nums" lineHeight="1">
          {team}
        </Heading>
        <IconButton variant="ghost" aria-label={t('nextTeam')} disabled={index < 0 || index >= teams.length - 1} asChild={index >= 0 && index < teams.length - 1}>
          {index >= 0 && index < teams.length - 1 ? (
            <a href={teamHref(teams[index + 1])}>
              <LuArrowRight />
            </a>
          ) : (
            <LuArrowRight />
          )}
        </IconButton>
      </HStack>
      {names.get(team) && (
        <Text textAlign="center" fontSize="xl" fontWeight="semibold" color="fg.muted">
          {names.get(team)}
        </Text>
      )}

      {/* Notes box: tap to edit, like their "Notes (click below to edit)" band. */}
      <Box bg="green.subtle" rounded="l2" p="3">
        {editing === null ? (
          <Stack gap="1" as="button" textAlign="start" w="full" onClick={() => setEditing(notes[team] ?? '')} aria-label={t('editNotes')}>
            <HStack justify="center" color="fg.muted">
              <LuPencil />
              <Text>{t('notesClickToEdit')}</Text>
            </HStack>
            {notes[team] && <Text whiteSpace="pre-wrap">{notes[team]}</Text>}
          </Stack>
        ) : (
          <Stack gap="2">
            <Textarea aria-label={t('notes')} rows={3} value={editing} onChange={(e) => setEditing(e.target.value)} bg="bg" />
            <HStack justify="end">
              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                {t('cancel')}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const next = { ...notes, [team]: editing }
                  setNotes(next)
                  void saveNotes(next)
                  setEditing(null)
                }}
              >
                {t('save')}
              </Button>
            </HStack>
          </Stack>
        )}
      </Box>

      {!stat ? (
        <EmptyState icon={<LuChartColumn />} title={t('noData')} description={t('noDataHint')} />
      ) : (
        <>
          <SectionHeader>{t('miscData')}</SectionHeader>
          <FactRows
            rows={[
              { label: t('matchesPlayed'), value: stat.matches + stat.noShows },
              { label: t('matchesWithData'), value: stat.matches },
              { label: t('noShow'), value: stat.noShows },
            ]}
          />
          <SectionHeader>{t('pickability')}</SectionHeader>
          <FactRows rows={[{ label: t('pickScore'), value: pick[pickIndex]?.score ?? 0, rank: pickIndex + 1 }]} />
          {ranking && (
            <>
              <SectionHeader>{t('rankingInfo')}</SectionHeader>
              <FactRows
                rows={[
                  { label: t('currentRank'), value: ranking.rank },
                  { label: t('meanRp'), value: ranking.meanRp },
                  { label: t('predictedRank'), value: ranking.predictedRank },
                ]}
              />
            </>
          )}
          <SectionHeader>{t('totalsData')}</SectionHeader>
          <DatapointTable rows={rowsFor(pointCols)} selected={metric} onSelect={setMetric} labels={labels} />
          {pointsSelected && chartCard}
          <SectionHeader>{t('actionData')}</SectionHeader>
          <DatapointTable rows={rowsFor(otherCols)} selected={metric} onSelect={setMetric} labels={labels} />
          {!pointsSelected && chartCard}
        </>
      )}

      {myTags.length > 0 && (
        <Stack gap="3">
          <SectionHeader>{t('tags')}</SectionHeader>
          {categories.map((cat) => {
            const chips = myTags.filter((c) => (season.tags.find((tg) => tg.id === c.tag)?.category ?? 'Other') === cat)
            if (chips.length === 0) return null
            return (
              <Box key={cat} bg="bg.muted" rounded="l3" p="3">
                <Text mb="2" fontSize="lg">
                  {cat}
                </Text>
                <Stack gap="2">
                  {chipRows(chips, season.tags).map((row) => (
                    <Wrap key={`${row[0].tag}-${row[0].level ?? ''}`} gap="2">
                      {row.map((c) => {
                        const def = season.tags.find((tg) => tg.id === c.tag)
                        return (
                          <TagChip key={`${c.tag}-${c.level ?? ''}`} palette={tagPalette(def, c.level)} label={`${def?.label}${c.level ? ` ${c.level}` : ''}`}>
                            {def?.label}
                            {c.level ? ` (${c.level})` : ''}: {c.count}
                          </TagChip>
                        )
                      })}
                    </Wrap>
                  ))}
                </Stack>
              </Box>
            )
          })}
        </Stack>
      )}

      <PitSection season={season} pit={pits.find((p) => p.teamNumber === team)} />
      {myMatches.some((m) => m.records.some((r) => r.notes || r.review || r.mistake)) && (
        <Stack gap="2">
          <SectionHeader>{t('scoutNotes')}</SectionHeader>
          {myMatches.flatMap((m) =>
            m.records
              .filter((r) => r.notes || r.review || r.mistake)
              .map((r) => (
                <HStack key={`${m.match}-${r.header.scoutName}`} align="start" gap="3" borderBottomWidth="1px" py="2">
                  <Badge variant="outline">{t('matchN', { n: m.match })}</Badge>
                  <Stack gap="1" flex="1">
                    {r.notes && <Text>{r.notes}</Text>}
                    <HStack gap="2">
                      <Text color="fg.muted" fontSize="xs">
                        {r.header.scoutName}
                      </Text>
                      {r.review && <Badge colorPalette="blue">{t('reviewFlag')}</Badge>}
                      {r.mistake && <Badge colorPalette="orange">{`${t('mistakeBadge')}: ${r.mistake}`}</Badge>}
                    </HStack>
                  </Stack>
                </HStack>
              )),
          )}
        </Stack>
      )}
    </Stack>
  )
}
