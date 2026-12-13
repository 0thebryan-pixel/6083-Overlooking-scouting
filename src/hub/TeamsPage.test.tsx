// Tests: UI smoke test. Saved records show up as a team table, best team first.
import 'fake-indexeddb/auto'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { saveRecords } from './storage'
import { TeamsPage } from './TeamsPage'

describe('TeamsPage', () => {
  it('lists teams sorted by points', async () => {
    await saveRecords([makeRecord(254, 1, 2), makeRecord(6083, 1, 9, 'blue1')])
    renderWithUi(<TeamsPage season={demoSeason} ourTeam={6083} />)
    const table = await screen.findByRole('table', { name: 'Team stats' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('6083')
    expect(rows[1]).toHaveTextContent('254')
  })
})
