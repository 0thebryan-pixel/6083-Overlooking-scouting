// Tests: UI. The settings page changes the number of scouts and their names, and checks them.
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithUi } from '../test-utils'
import { SettingsPage } from './SettingsPage'

const six = ['A', 'B', 'C', 'D', 'E', 'F']

describe('SettingsPage', () => {
  it('adds a scout, renames one, and saves', async () => {
    const onSave = vi.fn()
    renderWithUi(<SettingsPage roster={six} defaultRoster={six} onSave={onSave} onReset={() => {}} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /increment/i }))
    expect(screen.getByLabelText('Scout 7')).toHaveValue('Scout 7')
    fireEvent.change(screen.getByLabelText('Scout 1'), { target: { value: ' Amy ' } })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith(['Amy', 'B', 'C', 'D', 'E', 'F', 'Scout 7'])
  })

  it('blocks saving duplicate names', async () => {
    const onSave = vi.fn()
    renderWithUi(<SettingsPage roster={six} defaultRoster={six} onSave={onSave} onReset={() => {}} />)
    fireEvent.change(screen.getByLabelText('Scout 2'), { target: { value: 'a' } })
    expect(screen.getByText('Two scouts have the same name.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
