// Tests: UI smoke test. With a saved schedule, the Rotation page shows shifts and a scout's QR info.
import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithUi } from '../test-utils'
import { RotationPage } from './RotationPage'
import { saveEvent } from './storage'

describe('RotationPage', () => {
  it('shows the rotation grouped by shift', async () => {
    await saveEvent({
      eventKey: '2027demo',
      source: 'pasted',
      updatedAt: new Date().toISOString(),
      teams: [],
      schedule: Array.from({ length: 12 }, (_, i) => ({
        matchNumber: i + 1,
        played: false,
        teams: { red1: 1 + i, red2: 20 + i, red3: 40 + i, blue1: 60 + i, blue2: 80 + i, blue3: 100 + i },
      })),
    })
    renderWithUi(<RotationPage roster={['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']} shiftLength={10} />)
    expect(await screen.findByText('Shift 1: matches 1-10')).toBeInTheDocument()
    expect(screen.getByText('Shift 2: matches 11-12')).toBeInTheDocument()
    expect(screen.getByText(/Assigned: \d+ matches for A/)).toBeInTheDocument()
  })
})
