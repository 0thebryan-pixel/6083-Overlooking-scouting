// Tests: UI smoke test. A mismatched match shows up with its difference; conflicts get a TBA-based fix.
import 'fake-indexeddb/auto'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { STATIONS, type Station } from '../core/match'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { CheckPage } from './CheckPage'
import { loadRecords, saveEvent, saveRecords } from './storage'

describe('CheckPage', () => {
  it('lists a mismatch against TBA', async () => {
    const teams = Object.fromEntries(STATIONS.map((s, i) => [s, 100 + i])) as Record<Station, number>
    await saveRecords(STATIONS.map((s) => makeRecord(teams[s], 1, 1, s)))
    await saveEvent({
      eventKey: '2027demo',
      source: 'tba',
      updatedAt: new Date().toISOString(),
      teams: [],
      schedule: [
        {
          matchNumber: 1,
          teams,
          played: true,
          breakdown: { red: { highCount: 5, lowCount: 0, autoHighCount: 0 }, blue: { highCount: 3, lowCount: 0, autoHighCount: 0 } },
        },
      ],
    })
    renderWithUi(<CheckPage season={demoSeason} />)
    expect(await screen.findByText('High goals: 3 / 5 (-2, 40%)')).toBeInTheDocument()
    // Each status badge toggles its rows on and off.
    const mismatch = screen.getByRole('button', { name: 'Mismatch 1' })
    expect(mismatch).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(mismatch)
    expect(mismatch).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByText('High goals: 3 / 5 (-2, 40%)')).not.toBeInTheDocument()
    fireEvent.click(mismatch)
    expect(screen.getByText('High goals: 3 / 5 (-2, 40%)')).toBeInTheDocument()
    // The Scouts tab counts flagged alliances per scout.
    fireEvent.click(screen.getByText('Scouts'))
    const table = await screen.findByRole('table', { name: 'Scouts' })
    expect(within(table).getByText('A')).toBeInTheDocument()
    expect(within(table).getAllByText('1')).toHaveLength(2) // 1 flagged alliance, in match 1
    fireEvent.click(screen.getAllByText('Matches')[0])
    // A wider allowed difference turns the mismatch into OK.
    const tol = screen.getByLabelText('Allowed difference')
    const user = userEvent.setup({ delay: 100 })
    await user.clear(tol)
    await user.type(tol, '50')
    await user.tab()
    await waitFor(() => expect(screen.getByRole('button', { name: 'OK 1' })).toBeInTheDocument())
  })
  const conflictSetup = async () => {
    localStorage.setItem('scout.lang', 'en')
    const a = makeRecord(6508, 1, 2, 'red1')
    const b = makeRecord(6508, 1, 4, 'red2', {})
    b.header = { ...b.header, scoutName: 'B' }
    await saveRecords([a, b])
    await saveEvent({ eventKey: '2027demo', source: 'pasted', updatedAt: '', teams: [], schedule: [] })
    renderWithUi(<CheckPage season={demoSeason} />)
    expect(await screen.findByText('Match 1 · 6508')).toBeInTheDocument()
  }

  it('flags two entries for the same team in one match and can disable one', async () => {
    await conflictSetup()
    fireEvent.click(within(screen.getByLabelText('B · red2')).getByRole('button', { name: 'Leave out of stats' }))
    await waitFor(() => expect(screen.queryByText('Match 1 · 6508')).not.toBeInTheDocument())
    expect((await loadRecords()).find((r) => r.header.scoutName === 'B')?.disabled).toBe(true)
    expect(screen.getByText('Left out of stats')).toBeInTheDocument()
  })

  it('lets the lead fix the team number on one conflicting entry', async () => {
    await conflictSetup()
    // Type at human speed: back-to-back keys race the number box's caret updates in jsdom.
    const user = userEvent.setup({ delay: 100 })
    const row = screen.getByLabelText('B · red2')
    await user.click(within(row).getByRole('button', { name: 'Edit' }))
    const team = within(row).getByLabelText('Team number')
    await user.clear(team)
    await user.type(team, '1678')
    await user.click(within(row).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByText('Match 1 · 6508')).not.toBeInTheDocument())
    expect((await loadRecords()).find((r) => r.header.scoutName === 'B')?.header.teamNumber).toBe(1678)
  })

  it('with the TBA schedule, suggests the right team and applies it', async () => {
    localStorage.setItem('scout.lang', 'en')
    const a = makeRecord(6508, 1, 2, 'red1')
    const b = makeRecord(6508, 1, 4, 'red2')
    b.header = { ...b.header, scoutName: 'B' }
    await saveRecords([a, b])
    const teams = { red1: 6508, red2: 1678, red3: 254, blue1: 1, blue2: 2, blue3: 3 }
    await saveEvent({ eventKey: '2027demo', source: 'tba', updatedAt: '', teams: [], schedule: [{ matchNumber: 1, teams, played: false }] })
    renderWithUi(<CheckPage season={demoSeason} />)
    expect(await screen.findByText(/B was on red2, where TBA lists team 1678/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Change to 1678' }))
    await waitFor(() => expect(screen.queryByText('Match 1 · 6508')).not.toBeInTheDocument())
    expect((await loadRecords()).find((r) => r.header.scoutName === 'B')?.header.teamNumber).toBe(1678)
  })

  it('fixes a mismatch by correcting one robot count', async () => {
    localStorage.setItem('hub.tolerance', '0')
    const teams = Object.fromEntries(STATIONS.map((s, i) => [s, 100 + i])) as Record<Station, number>
    await saveRecords(STATIONS.map((s) => makeRecord(teams[s], 1, 1, s, { header: { eventKey: '2027demo', matchNumber: 1, teamNumber: teams[s], station: s, scoutName: s, practice: false } })))
    await saveEvent({
      eventKey: '2027demo',
      source: 'tba',
      updatedAt: '',
      teams: [],
      schedule: [{ matchNumber: 1, teams, played: true, breakdown: { red: { highCount: 5, lowCount: 0, autoHighCount: 0 }, blue: { highCount: 3, lowCount: 0, autoHighCount: 0 } } }],
    })
    renderWithUi(<CheckPage season={demoSeason} />)
    await screen.findByText('High goals: 3 / 5 (-2, 40%)')
    fireEvent.click(screen.getAllByRole('button', { name: 'Fix counts' })[0])
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('scouts 3 / TBA 5')).toBeInTheDocument()
    const box = within(dialog).getByLabelText('100 Score high · Teleop')
    const user = userEvent.setup({ delay: 50 })
    await user.clear(box)
    await user.type(box, '3')
    await user.tab()
    await waitFor(() => expect(within(dialog).getByText('scouts 5 / TBA 5')).toBeInTheDocument())
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await loadRecords()).find((r) => r.header.station === 'red1')?.log).toHaveLength(3))
    await waitFor(() => expect(screen.queryByText('High goals: 3 / 5 (-2, 40%)')).not.toBeInTheDocument())
  })
})
