// Tests: UI smoke test. Pasting a scout's QR text into the hub saves it and shows a green confirm.
import 'fake-indexeddb/auto'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { encodeRecord, toFrames } from '../core/qr'
import { renderWithUi } from '../test-utils'
import { demoSeason } from '../seasons/demo'
import { HubApp } from './HubApp'
import { loadPits, loadRecords, saveRecords } from './storage'
import { encodePit } from '../core/pit'
import { makeRecord } from '../test/fixtures'

describe('HubApp', () => {
  beforeEach(() => localStorage.setItem('scout.lang', 'en'))

  it('saves a pasted QR and confirms it', async () => {
    renderWithUi(<HubApp season={demoSeason} />)
    const [frame] = toFrames(
      encodeRecord(
        {
          header: { eventKey: '2027demo', matchNumber: 9, teamNumber: 971, station: 'red2', scoutName: 'Amy', practice: false },
          log: [],
          incap: [],
          noShow: true,
          tags: {},
          notes: '',
        },
        demoSeason,
      ),
    )
    const input = screen.getByLabelText(/Handheld scanner/)
    await waitFor(() => expect(input).toBeEnabled())
    fireEvent.change(input, { target: { value: frame } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByText('Saved: match 9, team 971 (Amy)')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Records (1)' })).toHaveTextContent('971')
    expect(await loadRecords()).toHaveLength(1)
  })
  it('saves a pasted pit scouting code to the pit list', async () => {
    renderWithUi(<HubApp season={demoSeason} />)
    const [frame] = toFrames(encodePit({ eventKey: '2027demo', teamNumber: 1678, scoutName: 'Amy', answers: { drivetrain: 'Swerve' }, notes: '', photos: false, savedAt: '2027-03-12T00:00:00Z' }))
    const input = screen.getByLabelText(/Handheld scanner/)
    await waitFor(() => expect(input).toBeEnabled())
    fireEvent.change(input, { target: { value: frame } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByText('Pit scouting saved: team 1678')).toBeInTheDocument()
    expect((await loadPits()).map((p) => p.teamNumber)).toEqual([1678])
    expect((await loadRecords()).some((r) => r.header.teamNumber === 1678)).toBe(false)
  })

  it('clears the scan message when the camera is turned off', async () => {
    renderWithUi(<HubApp season={demoSeason} />)
    const input = screen.getByLabelText(/Handheld scanner/)
    await waitFor(() => expect(input).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Start camera' }))
    fireEvent.change(input, { target: { value: 'hello' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(await screen.findByText('Not a scouting QR code')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stop camera' }))
    expect(screen.queryByText('Not a scouting QR code')).not.toBeInTheDocument()
  })
  it('links conflicts to the Check page', async () => {
    const b = makeRecord(6508, 1, 2, 'red2')
    await saveRecords([makeRecord(6508, 1, 1), { ...b, header: { ...b.header, scoutName: 'B' } }])
    renderWithUi(<HubApp season={demoSeason} />)
    const link = await screen.findByRole('link', { name: 'Resolve on Check page' })
    expect(link).toHaveAttribute('href', '#/hub/check')
  })
})
