// Front-end: hub conflict list. When two QR codes claim the same team in the same match
// (e.g. two scouts both typed 6508 for match 1), each entry is shown with its scout, station
// and points so the lead can fix one entry's match info or disable it (left out of stats).
import { useState } from 'react'
import { Badge, Button, Card, Field, HStack, NumberInput, SegmentGroup, Stack, Text } from '@chakra-ui/react'
import { TitleBar } from '@team6083/ui'
import { LuBan, LuCheck, LuPencil, LuRotateCcw } from 'react-icons/lu'
import { STATIONS, summarize, type MatchHeader, type MatchRecord, type Station } from '../core/match'
import { findConflicts, recordKey } from '../core/records'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'

interface Props {
  season: Season
  records: MatchRecord[]
  /** Called with the record as it was and its new version (edited header or disabled flag). */
  onChange: (old: MatchRecord, updated: MatchRecord) => void
}

export function ConflictPanel({ season, records, onChange }: Props) {
  const { t } = useLang()
  const groups = findConflicts(records)
  const disabled = records.filter((r) => r.disabled)
  if (groups.length === 0 && disabled.length === 0) return null
  return (
    <Stack gap="3">
      <TitleBar title={t('conflictsTitle')} after={<Badge colorPalette={groups.length ? 'red' : 'gray'}>{groups.length}</Badge>} description={t('conflictsHint')} />
      {groups.map((group) => {
        const h = group[0].header
        return (
          <Card.Root key={recordKey(h)} size="sm" borderColor="red.muted">
            <Card.Header>
              <TitleBar level={3} title={`${h.practice ? `${t('practice')} · ` : ''}${t('matchN', { n: h.matchNumber })} · ${h.teamNumber}`} description={t('conflictN', { n: group.length })} />
            </Card.Header>
            <Card.Body>
              <Stack gap="3">
                {group.map((r) => (
                  <EntryRow key={recordKey(r.header)} season={season} record={r} onChange={onChange} />
                ))}
              </Stack>
            </Card.Body>
          </Card.Root>
        )
      })}
      {disabled.length > 0 && (
        <Card.Root size="sm">
          <Card.Header>
            <TitleBar level={3} title={t('disabledEntries')} after={<Badge>{disabled.length}</Badge>} />
          </Card.Header>
          <Card.Body>
            <Stack gap="3">
              {disabled.map((r) => (
                <EntryRow key={recordKey(r.header)} season={season} record={r} onChange={onChange} showMatch />
              ))}
            </Stack>
          </Card.Body>
        </Card.Root>
      )}
    </Stack>
  )
}

function EntryRow({ season, record, onChange, showMatch }: { season: Season; record: MatchRecord; onChange: Props['onChange']; showMatch?: boolean }) {
  const { t } = useLang()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<MatchHeader>(record.header)
  const h = record.header
  const points = summarize(record, season)['points.total']
  const label = `${h.scoutName} · ${h.station}${showMatch ? ` · ${t('matchN', { n: h.matchNumber })} · ${h.teamNumber}` : ''}`
  return (
    <Stack gap="2" aria-label={label}>
      <HStack justify="space-between" wrap="wrap" gap="2">
        <Stack gap="0">
          <Text fontWeight="medium">{label}</Text>
          <Text color="fg.muted" fontSize="sm">
            {record.noShow ? t('noShow') : t('pointsN', { n: points })}
          </Text>
        </Stack>
        <HStack gap="2">
          {!record.disabled && (
            <Button size="xs" variant="outline" onClick={() => (setDraft(h), setEditing(!editing))}>
              <LuPencil /> {t('edit')}
            </Button>
          )}
          <Button size="xs" variant="outline" onClick={() => onChange(record, { ...record, disabled: !record.disabled })}>
            {record.disabled ? <LuRotateCcw /> : <LuBan />} {record.disabled ? t('enable') : t('disable')}
          </Button>
        </HStack>
      </HStack>
      {editing && (
        <Stack gap="3" p="3" borderWidth="1px" borderRadius="l2">
          <HStack gap="3">
            <Field.Root>
              <Field.Label>{t('matchNumber')}</Field.Label>
              <NumberInput.Root
                size="sm"
                min={1}
                defaultValue={String(h.matchNumber)}
                onValueChange={(e) => setDraft({ ...draft, matchNumber: Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber })}
              >
                <NumberInput.Input inputMode="numeric" />
              </NumberInput.Root>
            </Field.Root>
            <Field.Root>
              <Field.Label>{t('teamNumber')}</Field.Label>
              <NumberInput.Root
                size="sm"
                min={1}
                defaultValue={String(h.teamNumber)}
                onValueChange={(e) => setDraft({ ...draft, teamNumber: Number.isNaN(e.valueAsNumber) ? 0 : e.valueAsNumber })}
              >
                <NumberInput.Input inputMode="numeric" />
              </NumberInput.Root>
            </Field.Root>
          </HStack>
          <Field.Root>
            <Field.Label>{t('station')}</Field.Label>
            <SegmentGroup.Root size="xs" value={draft.station} onValueChange={(e) => e.value && setDraft({ ...draft, station: e.value as Station })}>
              <SegmentGroup.Indicator />
              <SegmentGroup.Items items={STATIONS} />
            </SegmentGroup.Root>
          </Field.Root>
          <HStack justify="end">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t('cancel')}
            </Button>
            <Button
              size="sm"
              disabled={!(draft.matchNumber > 0 && draft.teamNumber > 0)}
              onClick={() => {
                setEditing(false)
                onChange(record, { ...record, header: draft })
              }}
            >
              <LuCheck /> {t('save')}
            </Button>
          </HStack>
        </Stack>
      )}
    </Stack>
  )
}
