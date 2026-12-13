// Tests: UI smoke test. Pasting a scout's QR text into the hub saves it and shows a green confirm.
import 'fake-indexeddb/auto'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { encodeRecord, toFrames } from '../core/qr'
import { LangProvider } from '../i18n/LangContext'
import { demoSeason } from '../seasons/demo'
import { HubApp } from './HubApp'
import { loadRecords } from './storage'

describe('HubApp', () => {
  beforeEach(() => localStorage.setItem('scout.lang', 'en'))

  it('saves a pasted QR and confirms it', async () => {
    render(
      <LangProvider>
        <HubApp season={demoSeason} eventKey="2027demo" />
      </LangProvider>,
    )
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
    expect(screen.getByText('Records (1)')).toBeInTheDocument()
    expect(await loadRecords()).toHaveLength(1)
  })
})
