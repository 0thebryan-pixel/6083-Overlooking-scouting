// Tests: UI smoke test. Tags page lists count chips per team and filters with AND / OR chips.
import 'fake-indexeddb/auto'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { demoSeason } from '../seasons/demo'
import { makeRecord } from '../test/fixtures'
import { renderWithUi } from '../test-utils'
import { TagsPage } from './TagsPage'
import { saveEvent, saveRecords } from './storage'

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
})
