// Tests: UI smoke test. Tags page lists count chips per team, filters with AND / OR chips, and
// moves teams on the pick list.
import 'fake-indexeddb/auto'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { TagsPage } from './TagsPage'
import { loadPicklist, saveEvent, savePicklist, saveRecords } from './storage'

describe('TagsPage', () => {
  beforeEach(async () => {
    localStorage.setItem('scout.lang', 'en')
    await saveRecords([
      makeRecord(254, 1, 0, 'red1', { tags: { driver_skill: 4, died: true } }),
      makeRecord(254, 2, 0, 'red1', { tags: { driver_skill: 4 } }),
      makeRecord(1678, 1, 0, 'red2', { tags: { driver_skill: 2 } }),
    ])
    await saveEvent({ eventKey: '2027demo', source: 'pasted', updatedAt: '', teams: [], schedule: [] })
  })

  it('shows count chips and the matches behind a chip', async () => {
    renderWithUi(<TagsPage season={demoSeason} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Driver skill (4): 2' }))
    expect(screen.getByText('Driver skill (4): matches 1, 2')).toBeInTheDocument()
  })

  it('filters teams by tag chips', async () => {
    renderWithUi(<TagsPage season={demoSeason} />)
    const user = userEvent.setup()
    expect(await screen.findByLabelText('team 1678')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Add tag/ }))
    await user.click(await screen.findByRole('button', { name: 'Died on field' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByLabelText('team 1678')).not.toBeInTheDocument()
    expect(screen.getByLabelText('team 254')).toBeInTheDocument()
  })

  it('moves a team on the pick list and marks do-not-pick from its card', async () => {
    await savePicklist({ weights: { 'tag.driver_skill': 1 }, order: ['1st pick'], picked: [], dnp: [] })
    renderWithUi(<TagsPage season={demoSeason} />)
    const user = userEvent.setup()
    expect(await screen.findByRole('button', { name: 'Pick list for 1678' })).toHaveTextContent('#2')
    await user.click(screen.getByRole('button', { name: 'Pick list for 1678' }))
    await user.click(await screen.findByRole('menuitem', { name: /Move under “1st pick”/ }))
    expect((await loadPicklist())?.order).toEqual(['1st pick', 1678, 254])
    expect(screen.getByRole('button', { name: 'Pick list for 1678' })).toHaveTextContent('#1')
    const trigger = screen.getByRole('button', { name: 'Pick list for 254' })
    await user.click(trigger)
    // Only look inside 254's menu (the first menu may still be closing in jsdom).
    const menu = document.getElementById(trigger.getAttribute('aria-controls')!)!
    await user.click(within(menu).getByRole('menuitem', { name: /Do not pick/ }))
    expect((await loadPicklist())?.dnp).toEqual([254])
    expect(screen.getByRole('button', { name: 'Pick list for 254' })).toHaveTextContent('DNP')
  })
})
