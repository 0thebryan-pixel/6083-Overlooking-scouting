// Front-end: hub "Rankings" page, like the whitepaper's rankings view. Current tab: rank by mean
// RP from played matches, ties broken by average alliance score then total RP (Played and Avg
// score columns show why). Predicted tab: adds each team's expected RP from unplayed matches
// (win chance x win RP + predicted bonus RP) and shows the predicted rank. Our team highlighted.
import { HubSkeleton } from '../shared/motion'
import { useMemo, useState } from 'react'
import { SegmentGroup, Stack, Table, Text } from '@chakra-ui/react'
import { EmptyState, TitleBar } from '@team6083/ui'
import { LuTrophy } from 'react-icons/lu'
import { predictedRankings } from '../core/rankings'
import type { Season } from '../core/season'
import { teamStats } from '../core/stats'
import { useLang } from '../i18n/LangContext'
import { TeamLink } from './parts'
import { useHubData } from './useHubData'

export function RankingsPage({ season, ourTeam }: { season: Season; ourTeam: number }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [tab, setTab] = useState<'current' | 'predicted'>('current')
  const rows = useMemo(() => {
    if (!records || !event) return []
    const all = predictedRankings(event.schedule, teamStats(records, season), season)
    return [...all].sort((a, b) => (tab === 'current' ? a.rank - b.rank : a.predictedRank - b.predictedRank) || a.team - b.team)
  }, [records, event, season, tab])

  if (loading) return <HubSkeleton />
  return (
    <Stack gap="4">
      <TitleBar level={1} title={t('rankingsTitle')} />
      {rows.length === 0 ? (
        <EmptyState icon={<LuTrophy />} title={t('noEventData')} />
      ) : (
        <>
          <SegmentGroup.Root value={tab} onValueChange={(e) => setTab(e.value as 'current' | 'predicted')} size="sm" alignSelf="start">
            <SegmentGroup.Indicator />
            <SegmentGroup.Items items={[{ value: 'current', label: t('currentRankings') }, { value: 'predicted', label: t('predictedRankings') }]} />
          </SegmentGroup.Root>
          <Table.Root size="sm" aria-label={t('rankingsTitle')} interactive>
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeader>{tab === 'current' ? t('rankShort') : t('predRankShort')}</Table.ColumnHeader>
                <Table.ColumnHeader>{t('team')}</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">{t('playedShort')}</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">{t('meanRp')}</Table.ColumnHeader>
                {tab === 'current' && <Table.ColumnHeader textAlign="end">{t('avgScoreCol')}</Table.ColumnHeader>}
                <Table.ColumnHeader textAlign="end">{t('totalRp')}</Table.ColumnHeader>
                {tab === 'predicted' && <Table.ColumnHeader textAlign="end">{t('predictedRp')}</Table.ColumnHeader>}
                {tab === 'predicted' && <Table.ColumnHeader textAlign="end">{t('rankShort')}</Table.ColumnHeader>}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((r) => (
                <Table.Row key={r.team} bg={r.team === ourTeam ? 'green.subtle' : undefined}>
                  <Table.Cell fontWeight="bold" fontSize="lg">
                    {tab === 'current' ? r.rank : r.predictedRank}
                  </Table.Cell>
                  <Table.Cell>
                    <TeamLink team={r.team} />
                  </Table.Cell>
                  <Table.Cell textAlign="end">{r.played}</Table.Cell>
                  <Table.Cell textAlign="end">{r.meanRp}</Table.Cell>
                  {tab === 'current' && <Table.Cell textAlign="end">{r.avgScore}</Table.Cell>}
                  <Table.Cell textAlign="end">{r.totalRp}</Table.Cell>
                  {tab === 'predicted' && <Table.Cell textAlign="end">{r.predictedRp}</Table.Cell>}
                  {tab === 'predicted' && (
                    <Table.Cell textAlign="end" color="fg.muted">
                      {r.rank}
                    </Table.Cell>
                  )}
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
          <Text fontSize="xs" color="fg.muted">
            {t('rankTieHint')}
          </Text>
        </>
      )}
    </Stack>
  )
}
