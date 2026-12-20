// Front-end: the "Pit scouting" part of the Team page: each answer from the pit form, grouped by
// the season's categories, who asked and when, the notes, and whether photos are in Drive.
import { Badge, HStack, Stack, Text } from '@chakra-ui/react'
import { formatPitAnswer, pitSections, type PitRecord } from '../core/pit'
import type { Season } from '../core/season'
import { useLang } from '../i18n/LangContext'
import { FactRows, SectionHeader } from './parts'

export function PitSection({ season, pit }: { season: Season; pit?: PitRecord }) {
  const { t } = useLang()
  const questions = season.pit ?? []
  if (questions.length === 0) return null
  return (
    <Stack gap="3">
      <SectionHeader>{t('pitTitle')}</SectionHeader>
      {!pit ? (
        <Text color="fg.muted" textAlign="center">
          {t('pitNoneYet')}
        </Text>
      ) : (
        <>
          <HStack justify="center" gap="2" wrap="wrap">
            <Text color="fg.muted" fontSize="sm">
              {t('pitBy', { name: pit.scoutName, time: pit.savedAt ? new Date(pit.savedAt).toLocaleString() : '' })}
            </Text>
            {pit.photos && <Badge colorPalette="blue">{t('pitHasPhotos')}</Badge>}
          </HStack>
          {pitSections(questions).map((s) => (
            <Stack key={s.category} gap="1">
              <Text fontWeight="semibold" color="fg.muted" fontSize="sm">
                {s.category}
              </Text>
              <FactRows rows={s.questions.map((q) => ({ label: q.label, value: formatPitAnswer(q, pit.answers[q.id], [t('yes'), t('no')]) || '—' }))} />
            </Stack>
          ))}
          {pit.notes && <Text whiteSpace="pre-wrap">{pit.notes}</Text>}
        </>
      )}
    </Stack>
  )
}
