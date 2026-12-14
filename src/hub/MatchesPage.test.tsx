// Tests: UI smoke test. The schedule shows predictions and previews our next match by default.
import 'fake-indexeddb/auto'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

  it('takes pasted Statbotics predictions and compares accuracy', async () => {
    renderWithUi(<MatchesPage season={demoSeason} ourTeam={6083} />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Paste JSON/ }))
    const json = JSON.stringify([
      { comp_level: 'qm', match_number: 1, pred: { red_score: 41.2, blue_score: 30, red_win_prob: 0.66 } },
      { comp_level: 'qm', match_number: 2, pred: { red_score: 20, blue_score: 25, red_win_prob: 0.4 } },
    ])
    fireEvent.change(screen.getByRole('textbox', { name: 'Paste JSON' }), { target: { value: json } })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Winner called right, played matches: ours 1/1, Statbotics 1/1')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: 'match 2' })).getByText('SB 60%')).toBeInTheDocument()
  })

  it('opens the match given in the link', async () => {
    renderWithUi(<MatchesPage season={demoSeason} ourTeam={6083} initialMatch={1} />)
    expect(await screen.findByText('Match 1 preview')).toBeInTheDocument()
  })
})
