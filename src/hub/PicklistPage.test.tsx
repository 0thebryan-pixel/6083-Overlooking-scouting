// Tests: UI smoke test. Teams are ranked by score and the arrows change (and save) the order.
import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { PicklistPage } from './PicklistPage'
import { loadPicklist, saveRecords } from './storage'

describe('PicklistPage', () => {
  it('ranks by score and saves a manual move', async () => {
    await saveRecords([makeRecord(254, 1, 2), makeRecord(6083, 1, 9, 'blue1')])
    renderWithUi(<PicklistPage season={demoSeason} />)
    const rows = await screen.findAllByTestId(/^pick-/)
    expect(rows.map((r) => r.dataset.testid)).toEqual(['pick-6083', 'pick-254'])
    await userEvent.click(screen.getByRole('button', { name: 'Move up 254' }))
    expect(screen.getAllByTestId(/^pick-/).map((r) => r.dataset.testid)).toEqual(['pick-254', 'pick-6083'])
    expect((await loadPicklist())?.order).toEqual([254, 6083])
  })
})
