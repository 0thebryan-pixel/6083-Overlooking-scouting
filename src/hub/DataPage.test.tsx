// Tests: UI smoke test. Restoring a backup CSV adds its records to the hub; test data fills the hub.
import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { notesToCsv, recordsToCsv } from '../core/csv'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { DataPage } from './DataPage'
import { loadEvent, loadNotes, loadRecords, saveEvent, saveNotes, saveRecords } from './storage'

const ROSTER8 = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

describe('DataPage', () => {
  it('restores records from a backup CSV without losing existing ones', async () => {
    await saveRecords([makeRecord(1, 1, 1)])
    renderWithUi(<DataPage season={demoSeason} roster={ROSTER8} />)
    const csv = recordsToCsv([makeRecord(1, 1, 1), makeRecord(2, 1, 3, 'blue1')], demoSeason)
    const input = await screen.findByLabelText('Restore from backup CSV')
    await userEvent.upload(input as HTMLInputElement, new File([csv], 'backup.csv', { type: 'text/csv' }))
    expect(await screen.findByText(/Restored: 1 new, 0 updated, 1 already here, 0 damaged rows/)).toBeInTheDocument()
    expect(await loadRecords()).toHaveLength(2)
  })

  it('restores team notes from a notes CSV, keeping other notes', async () => {
    await saveNotes({ 118: 'keep me' })
    renderWithUi(<DataPage season={demoSeason} roster={ROSTER8} />)
    const input = await screen.findByLabelText('Restore from backup CSV')
    await userEvent.upload(input as HTMLInputElement, new File([notesToCsv({ 254: 'fast' })], 'notes.csv', { type: 'text/csv' }))
    expect(await screen.findByText('Team notes restored (1 teams)')).toBeInTheDocument()
    expect(await loadNotes()).toEqual({ 118: 'keep me', 254: 'fast' })
  })

  it('generates test data for the imported event after a press and hold', async () => {
    await saveRecords([makeRecord(1, 1, 1)])
    const schedule = Array.from({ length: 10 }, (_, i) => ({
      matchNumber: i + 1,
      teams: { red1: 1, red2: 2, red3: 3, blue1: 4, blue2: 5, blue3: 6 },
      played: true,
      score: { red: 100, blue: 50 },
    }))
    await saveEvent({ eventKey: '2026ausc', schedule, teams: [], source: 'tba', updatedAt: '' })
    renderWithUi(<DataPage season={demoSeason} roster={ROSTER8} />)
    const upTo = await screen.findByRole('spinbutton', { name: 'Pretend the event has played up to match' })
    await userEvent.clear(upTo)
    await userEvent.type(upTo, '6')
    // Press and hold to confirm (a quick tap does nothing).
    const gen = screen.getByRole('button', { name: 'Generate test data' })
    await userEvent.click(gen)
    expect(await loadRecords()).toHaveLength(1)
    await userEvent.pointer({ keys: '[MouseLeft>]', target: gen })
    await new Promise((r) => setTimeout(r, 80))
    await userEvent.pointer({ keys: '[/MouseLeft]', target: gen })
    expect(await screen.findByText('Made 37 test records for 2026ausc (matches 1-6).')).toBeInTheDocument()
    expect(await loadRecords()).toHaveLength(37)
    expect((await loadEvent())?.schedule.filter((m) => m.played)).toHaveLength(6)
  })
})
