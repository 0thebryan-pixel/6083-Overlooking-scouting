// Tests: UI smoke test. The Team page shows ranks and stats, opens a chart for a datapoint,
// and saves hub notes.
import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { TeamPage } from './TeamPage'
import { loadNotes, saveEvent, savePits, saveRecords } from './storage'

describe('TeamPage', () => {
  beforeEach(async () => {
    localStorage.setItem('scout.lang', 'en')
    await saveRecords([makeRecord(254, 1, 4), makeRecord(254, 5, 8), makeRecord(1678, 2, 2, 'red2', { tags: { driver_skill: 4 } })])
    await saveEvent({ eventKey: '2027demo', source: 'pasted', updatedAt: '', teams: [{ number: 254, name: 'Cheesy Poofs' }], schedule: [] })
  })

  it('shows the team with ranked datapoints and a chart for the tapped row', async () => {
    renderWithUi(<TeamPage season={demoSeason} team={254} />)
    expect(await screen.findByRole('heading', { name: '254' })).toBeInTheDocument()
    const row = screen.getByRole('row', { name: 'Score high' })
    // rank 1 of 2 teams; avg 6, median 6, max 8, min 4
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['1', 'Score high', '6', '6', '8', '4', '2.83'])
    await userEvent.setup().click(row)
    expect(screen.getByText('Tap a bar to pick a match.')).toBeInTheDocument()
  })

  it('shows the pit scouting answers for the team', async () => {
    await savePits([{ eventKey: '2027demo', teamNumber: 254, scoutName: 'Ben', answers: { drivetrain: 'Swerve', weight: 118, score_high: true }, notes: 'Friendly team', photos: true, savedAt: '2027-03-12T00:00:00Z' }])
    renderWithUi(<TeamPage season={demoSeason} team={254} />)
    expect(await screen.findByText('Friendly team')).toBeInTheDocument()
    expect(screen.getByText('118 lb')).toBeInTheDocument()
    expect(screen.getByText('Photos in Drive')).toBeInTheDocument()
  })

  it('saves hub notes for the team', async () => {
    renderWithUi(<TeamPage season={demoSeason} team={254} />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Edit notes' }))
    await user.type(screen.getByLabelText('Notes'), 'Great feeder')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await loadNotes())[254]).toBe('Great feeder'))
  })
})
