// Front-end: "Fix counts" dialog on the Check page. For one mismatched alliance it lists each
// robot's record with number boxes for the counts the failing TBA checks add up (per phase),
// shows scouted vs official totals live, and saves the corrected records.
import { useState } from 'react'
import { Badge, Button, Dialog, Field, HStack, NumberInput, Portal, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { LuCheck, LuWrench } from 'react-icons/lu'
import { correctionCells, countOf, setActionCount } from '../core/corrections'
import { STATIONS, type MatchRecord } from '../core/match'
import { recordKey } from '../core/records'
import type { Season } from '../core/season'
import type { ScheduledMatch } from '../core/tba'
import { validateEvent } from '../core/validation'
import { useLang } from '../i18n/LangContext'

interface Props {
  season: Season
  match: ScheduledMatch
  color: 'red' | 'blue'
  records: MatchRecord[]
  tolerance: number
  /** Ids of the TBA checks that failed for this alliance. */
  failing: string[]
  onSave: (changes: [MatchRecord, MatchRecord][]) => void
}

export function MismatchFix({ season, match, color, records, tolerance, failing, onSave }: Props) {
  const { t } = useLang()
  const [drafts, setDrafts] = useState<Map<string, MatchRecord>>(new Map())
  const stations = STATIONS.filter((s) => s.startsWith(color))
  const mine = records
    .filter((r) => !r.disabled && !r.header.practice && r.header.matchNumber === match.matchNumber && stations.includes(r.header.station))
    .sort((a, b) => stations.indexOf(a.header.station) - stations.indexOf(b.header.station))
  const cells = correctionCells(season, failing)
  const draftOf = (r: MatchRecord) => drafts.get(recordKey(r.header)) ?? r
  const withDrafts = records.map((r) => drafts.get(recordKey(r.header)) ?? r)
  // Every check of this alliance, so a fix for one count can't quietly break another (e.g. high
  // goals vs auto high goals both count "Score high").
  const live = validateEvent(withDrafts, [match], season, tolerance)[0].alliances[color].checks
  const title = `${t('fixCounts')} · ${t('matchN', { n: match.matchNumber })} · ${t(color)}`

  const save = () => {
    const changes: [MatchRecord, MatchRecord][] = []
    for (const r of mine) {
      const d = drafts.get(recordKey(r.header))
      if (d && d !== r) changes.push([r, d])
    }
    onSave(changes)
    setDrafts(new Map())
  }

  return (
    <Dialog.Root size={{ base: 'full', md: 'lg' }} onExitComplete={() => setDrafts(new Map())}>
      <Dialog.Trigger asChild>
        <Button size="xs" variant="outline" alignSelf="start">
          <LuWrench /> {t('fixCounts')}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="5">
                <Text color="fg.muted">{t('fixCountsHint')}</Text>
                <Stack gap="1">
                  {live.map((c) => (
                    <HStack key={c.id} gap="2" wrap="wrap">
                      <Text fontWeight="medium">{c.label}</Text>
                      <Text fontVariantNumeric="tabular-nums">{t('scoutedVsTba', { scouted: c.scouted, official: c.official })}</Text>
                      <Badge colorPalette={c.ok ? 'green' : 'red'}>{c.ok ? t('statusOk') : `${c.diff > 0 ? '+' : ''}${c.diff}`}</Badge>
                    </HStack>
                  ))}
                </Stack>
                {mine.map((r) => {
                  const d = draftOf(r)
                  return (
                    <Stack key={recordKey(r.header)} gap="2" borderTopWidth="1px" pt="3">
                      <Text fontWeight="medium">
                        {r.header.station} · {r.header.teamNumber} · {r.header.scoutName}
                      </Text>
                      {r.mistake && (
                        <Badge colorPalette="orange" whiteSpace="normal" alignSelf="start">
                          {t('mistakeFrom', { scout: r.header.scoutName, team: r.header.teamNumber })}: {r.mistake}
                        </Badge>
                      )}
                      {r.noShow ? (
                        <Text color="fg.muted">{t('noShow')}</Text>
                      ) : (
                        <SimpleGrid columns={{ base: 2, sm: 3 }} gap="3">
                          {cells.map((cell) => (
                            <Field.Root key={`${cell.action}.${cell.phase}`}>
                              <Field.Label fontSize="xs">{cell.label}</Field.Label>
                              <NumberInput.Root
                                size="sm"
                                min={0}
                                value={String(countOf(d, cell.action, cell.phase))}
                                onValueChange={(e) => {
                                  if (Number.isNaN(e.valueAsNumber)) return
                                  const next = setActionCount(d, season, cell.action, cell.phase, e.valueAsNumber)
                                  setDrafts((m) => new Map(m).set(recordKey(r.header), next))
                                }}
                              >
                                <NumberInput.Control />
                                <NumberInput.Input inputMode="numeric" aria-label={`${r.header.teamNumber} ${cell.label}`} />
                              </NumberInput.Root>
                            </Field.Root>
                          ))}
                        </SimpleGrid>
                      )}
                    </Stack>
                  )
                })}
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button variant="outline">{t('cancel')}</Button>
              </Dialog.ActionTrigger>
              <Dialog.ActionTrigger asChild>
                <Button disabled={drafts.size === 0} onClick={save}>
                  <LuCheck /> {t('save')}
                </Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
