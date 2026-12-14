// Tests: UI smoke test. Teams are ranked by score and the arrows change (and save) the order.
import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clear } from 'idb-keyval'
import { beforeEach, describe, expect, it } from 'vitest'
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

describe('PicklistPage tiers and alliance selection', () => {
  beforeEach(() => clear())
  it('adds a named divider, locks the order, and shows changes in alliance selection', async () => {
    await saveRecords([makeRecord(254, 1, 2), makeRecord(6083, 1, 9, 'blue1'), makeRecord(118, 1, 5, 'red2')])
    renderWithUi(<PicklistPage season={demoSeason} />)
    await screen.findAllByTestId(/^pick-/)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Divider name'), '2nd pick')
    await user.click(screen.getByRole('button', { name: 'Add divider' }))
    expect(screen.getByTestId('divider-2nd pick')).toBeInTheDocument()
    expect((await loadPicklist())?.order).toContain('2nd pick')

    await user.click(screen.getByRole('button', { name: 'Lock order' }))
    expect((await loadPicklist())?.locked).toEqual([6083, 118, 254])
    await user.click(screen.getByRole('button', { name: 'Move up 254' }))

    await user.click(screen.getByText('Alliance selection'))
    const row = screen.getByTestId('pick-254')
    expect(within(row).getByText('+1')).toBeInTheDocument()
    await user.click(within(row).getByRole('checkbox'))
    expect((await loadPicklist())?.picked).toEqual([254])
  })

  it('moves a team to the DNP list and sends it back', async () => {
    await saveRecords([makeRecord(254, 1, 2), makeRecord(6083, 1, 9, 'blue1')])
    renderWithUi(<PicklistPage season={demoSeason} />)
    await screen.findAllByTestId(/^pick-/)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '⋯ 254' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Do not pick' }))
    await waitFor(() => expect(screen.queryByTestId('pick-254')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /DNP list/ }))
    await user.click(screen.getByRole('button', { name: 'Send back 254' }))
    expect(await screen.findByTestId('pick-254')).toBeInTheDocument()
    expect((await loadPicklist())?.dnp).toEqual([])
  })
})
