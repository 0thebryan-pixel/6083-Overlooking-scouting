// Tests: UI smoke test. A mismatched match shows up with its difference.
import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { STATIONS, type Station } from '../core/match'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { CheckPage } from './CheckPage'
import { saveEvent, saveRecords } from './storage'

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
    expect(await screen.findByText('High goals: 3 / 5 (-2)')).toBeInTheDocument()
  })
})
