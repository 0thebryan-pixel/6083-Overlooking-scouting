// Tests: UI smoke test. "Our matches" lists our next matches and a team's reliability details.
import 'fake-indexeddb/auto'
import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { PartnersPage } from './PartnersPage'
import { saveEvent, saveRecords } from './storage'

describe('PartnersPage', () => {
  beforeEach(async () => {
    localStorage.setItem('scout.lang', 'en')
    await saveRecords([makeRecord(254, 1, 0, 'red1', { tags: { died: true } })])
    await saveEvent({
      eventKey: '2027demo',
      source: 'pasted',
      updatedAt: '',
      teams: [],
      schedule: [{ matchNumber: 5, played: false, teams: { red1: 6083, red2: 254, red3: 1, blue1: 2, blue2: 3, blue3: 4 } }],
    })
  })

  it('shows our next match and a partner’s broken tags', async () => {
    renderWithUi(<PartnersPage season={demoSeason} ourTeam={6083} />)
    expect(await screen.findByLabelText('match 5')).toHaveTextContent('M5254')
    fireEvent.click(screen.getByRole('button', { name: '254' }))
    expect(screen.getByText('Died on field: M1')).toBeInTheDocument()
    expect(screen.getByLabelText('M5 Partner')).toBeInTheDocument()
  })
})
