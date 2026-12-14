// Tests: UI. Rankings page lists teams by current rank and switches to predicted ranks.
import 'fake-indexeddb/auto'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { RankingsPage } from './RankingsPage'
import { saveEvent, saveRecords } from './storage'

describe('RankingsPage', () => {
  it('shows current and predicted rankings', async () => {
    await saveRecords([makeRecord(4, 1, 5)])
    await saveEvent({
      eventKey: '2027demo',
      source: 'pasted',
      updatedAt: new Date().toISOString(),
      teams: [],
      schedule: [
        { matchNumber: 1, played: true, score: { red: 10, blue: 30 }, teams: { red1: 1, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 } },
        { matchNumber: 2, played: false, teams: { red1: 1, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 } },
      ],
    })
    renderWithUi(<RankingsPage season={demoSeason} ourTeam={6083} />)
    const table = await screen.findByRole('table', { name: 'Rankings' })
    const first = within(table).getAllByRole('row')[1]
    expect(within(first).getByText('4')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Predicted rankings'))
    expect(screen.getByText('Predicted RP')).toBeInTheDocument()
  })
})
