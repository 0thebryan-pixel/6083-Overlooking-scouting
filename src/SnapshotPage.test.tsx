// Tests: UI smoke test. A saved snapshot shows our next match with predicted totals.
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildSnapshot } from './core/snapshot'
import { teamStats } from './core/stats'
import { demoSeason } from './seasons/demo'
import { SnapshotPage } from './SnapshotPage'
import { makeRecord } from './test/fixtures'
import { renderWithUi } from './test-utils'

describe('SnapshotPage', () => {
  beforeEach(() => localStorage.clear())

  it('shows an empty state before any snapshot is scanned', () => {
    renderWithUi(<SnapshotPage season={demoSeason} ourTeam={6083} />)
    expect(screen.getByText('No snapshot yet')).toBeInTheDocument()
  })

  it('shows our upcoming match from a saved snapshot', () => {
    const snap = buildSnapshot({
      eventKey: '2027demo',
      createdAt: '2027-03-12T10:00:00.000Z',
      stats: teamStats([makeRecord(254, 1, 5)], demoSeason),
      schedule: [{ matchNumber: 7, played: false, teams: { red1: 6083, red2: 254, red3: 3, blue1: 4, blue2: 5, blue3: 6 } }],
      season: demoSeason,
      ourTeam: 6083,
    })
    localStorage.setItem('snapshot', JSON.stringify(snap))
    renderWithUi(<SnapshotPage season={demoSeason} ourTeam={6083} />)
    expect(screen.getByText('Match 7')).toBeInTheDocument()
    expect(screen.getAllByText('22').length).toBeGreaterThan(0)
  })
})
