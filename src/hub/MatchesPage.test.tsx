// Tests: UI smoke test. The schedule shows predictions and previews our next match by default.
import 'fake-indexeddb/auto'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { MatchesPage } from './MatchesPage'
import { saveEvent, saveRecords } from './storage'

describe('MatchesPage', () => {
  it('previews our next match with predicted scores', async () => {
    await saveRecords([makeRecord(254, 1, 5)])
    await saveEvent({
      eventKey: '2027demo',
      source: 'pasted',
      updatedAt: new Date().toISOString(),
      teams: [{ number: 6083, name: 'OVERLOOKING' }],
      schedule: [
        { matchNumber: 1, played: true, score: { red: 30, blue: 20 }, teams: { red1: 254, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 } },
        { matchNumber: 2, played: false, teams: { red1: 254, red2: 6083, red3: 3, blue1: 4, blue2: 5, blue3: 6 } },
      ],
    })
    renderWithUi(<MatchesPage season={demoSeason} ourTeam={6083} />)
    expect(await screen.findByText('Match 2 preview')).toBeInTheDocument()
    expect(screen.getByText('OVERLOOKING')).toBeInTheDocument()
    const played = screen.getByRole('button', { name: 'match 1' })
    expect(within(played).getByText('30')).toBeInTheDocument()
    expect(within(played).getByText('20')).toBeInTheDocument()
    const next = screen.getByRole('button', { name: 'match 2' })
    expect(within(next).getByText('22')).toBeInTheDocument()
    expect(within(next).getByText(/Win \d+%/)).toBeInTheDocument()
  })

  it('opens the match given in the link', async () => {
    renderWithUi(<MatchesPage season={demoSeason} ourTeam={6083} initialMatch={1} />)
    expect(await screen.findByText('Match 1 preview')).toBeInTheDocument()
  })
})
