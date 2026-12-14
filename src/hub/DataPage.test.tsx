// Tests: UI smoke test. Restoring a backup CSV adds its records to the hub.
import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { notesToCsv, recordsToCsv } from '../core/csv'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { DataPage } from './DataPage'
import { loadNotes, loadRecords, saveNotes, saveRecords } from './storage'

describe('DataPage', () => {
  it('restores records from a backup CSV without losing existing ones', async () => {
    await saveRecords([makeRecord(1, 1, 1)])
    renderWithUi(<DataPage season={demoSeason} />)
    const csv = recordsToCsv([makeRecord(1, 1, 1), makeRecord(2, 1, 3, 'blue1')], demoSeason)
    const input = await screen.findByLabelText('Restore from backup CSV')
    await userEvent.upload(input as HTMLInputElement, new File([csv], 'backup.csv', { type: 'text/csv' }))
    expect(await screen.findByText(/Restored: 1 new, 0 updated, 1 already here, 0 damaged rows/)).toBeInTheDocument()
    expect(await loadRecords()).toHaveLength(2)
  })

  it('restores team notes from a notes CSV, keeping other notes', async () => {
    await saveNotes({ 118: 'keep me' })
    renderWithUi(<DataPage season={demoSeason} />)
    const input = await screen.findByLabelText('Restore from backup CSV')
    await userEvent.upload(input as HTMLInputElement, new File([notesToCsv({ 254: 'fast' })], 'notes.csv', { type: 'text/csv' }))
    expect(await screen.findByText('Team notes restored (1 teams)')).toBeInTheDocument()
    expect(await loadNotes()).toEqual({ 118: 'keep me', 254: 'fast' })
  })
})
