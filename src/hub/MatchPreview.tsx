// Front-end: 6-robot match preview. One card per robot with its key averages and tags, red
// alliance on the left and blue on the right, plus the predicted score, win chance and (when the
// season records start positions) where each robot usually starts.
import { Badge, Card, HStack, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { FactList, TitleBar } from '@team6083/ui'
import { STATIONS } from '../core/match'
import type { Prediction } from '../core/predict'
import type { Season } from '../core/season'
import type { TeamStat } from '../core/stats'
import type { EventTeam, ScheduledMatch } from '../core/tba'
import { useLang } from '../i18n/LangContext'

interface Props {
  match: ScheduledMatch
  prediction: Prediction
  stats: TeamStat[]
  teams: EventTeam[]
  season: Season
  ourTeam: number
}

export function MatchPreview({ match, prediction, stats, teams, season, ourTeam }: Props) {
  const { t } = useLang()
  const byTeam = new Map(stats.map((s) => [s.team, s]))
  const names = new Map(teams.map((tm) => [tm.number, tm.name]))

  const startLabel = new Map(season.start?.positions.map((p) => [p.id, p.label]) ?? [])
  const startText = (starts: Record<string, number>) => {
    // Dragged spots ("@x,y") are all counted under one "Custom spot" label.
    const byLabel = new Map<string, number>()
    for (const [id, n] of Object.entries(starts)) {
      const label = id.startsWith('@') ? t('customStart') : (startLabel.get(id) ?? id)
      byLabel.set(label, (byLabel.get(label) ?? 0) + n)
    }
    return [...byLabel.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, n]) => `${label} ×${n}`)
      .join(', ')
  }
  const winPct = Math.round(Math.max(prediction.redWin, 1 - prediction.redWin) * 100)
  const favourite = prediction.redWin >= 0.5 ? 'red' : 'blue'

  const robotCard = (team: number, color: 'red' | 'blue') => {
    const s = byTeam.get(team)
    const tagBadges = season.tags
      .filter((tag) => s?.tags[tag.id] !== undefined)
      .map((tag) => {
        const v = s!.tags[tag.id]
        if (tag.kind === 'bool') return v >= 0.5 ? <Badge key={tag.id} colorPalette="orange">{tag.label}</Badge> : null
        return (
          <Badge key={tag.id}>
            {tag.label} {v}
          </Badge>
        )
      })
    return (
      <Card.Root key={team} size="sm" borderTopWidth="3px" borderTopColor={`${color}.solid`}>
        <Card.Header>
          <TitleBar
            level={3}
            title={String(team)}
            after={team === ourTeam ? <Badge colorPalette="brand">6083</Badge> : undefined}
            description={names.get(team) || undefined}
          />
        </Card.Header>
        <Card.Body>
          {s && s.matches > 0 ? (
            <Stack gap="2">
              <FactList
                items={[
                  { label: t('pointsAvg'), value: s.metrics['points.total'].avg },
                  ...season.phases.map((p) => ({ label: p.label, value: s.metrics[`points.${p.id}`].avg })),
                  { label: t('matchesShort'), value: s.noShows ? `${s.matches} (+${s.noShows} ${t('noShow')})` : s.matches },
                  ...(season.start && Object.keys(s.starts).length
                    ? [{ label: t('usualStart'), value: startText(s.starts) }]
                    : []),
                ]}
              />
              <HStack gap="1" wrap="wrap">
                {tagBadges}
              </HStack>
            </Stack>
          ) : (
            <Text color="fg.muted">{t('noDataTeam')}</Text>
          )}
        </Card.Body>
      </Card.Root>
    )
  }

  return (
    <Stack gap="3">
      <TitleBar
        title={t('previewTitle', { n: match.matchNumber })}
        after={
          <Text fontVariantNumeric="tabular-nums" fontWeight="medium">
            <Text as="span" color="red.fg">
              {prediction.red}
            </Text>
            {' – '}
            <Text as="span" color="blue.fg">
              {prediction.blue}
            </Text>
            {!match.played && (
              <Text as="span" ms="2" fontSize="sm" color={`${favourite}.fg`}>
                {t('winChance', { p: winPct })}
              </Text>
            )}
          </Text>
        }
      />
      <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
        {(['red', 'blue'] as const).map((color) => (
          <Stack key={color} gap="3">
            {STATIONS.filter((s) => s.startsWith(color)).map((s) => robotCard(match.teams[s], color))}
          </Stack>
        ))}
      </SimpleGrid>
    </Stack>
  )
}
