// Tests: the pit form makes a QR the hub can read, asks for name + team first, and survives a reload.
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { decodePit } from '../core/pit'
import { demoSeason } from '../seasons/demo'
import { renderWithUi } from '../test-utils'
import { PitPage } from './PitPage'

const page = () => renderWithUi(<PitPage season={demoSeason} roster={['Amy', 'Ben']} eventKey="2027demo" />)
const fill = async () => {
  fireEvent.change(screen.getByRole('combobox', { name: 'Pick your name' }), { target: { value: 'Ben' } })
  await userEvent.click(screen.getByRole('spinbutton', { name: 'Team number' }))
  await userEvent.paste('254')
  fireEvent.click(within(screen.getByRole('group', { name: 'Drivetrain' })).getByRole('button', { name: 'Swerve' }))
  fireEvent.click(within(screen.getByRole('group', { name: 'Can score high' })).getByRole('button', { name: 'Yes' }))
  await userEvent.click(screen.getByRole('spinbutton', { name: 'Weight' }))
  await userEvent.paste('118')
  fireEvent.change(screen.getByRole('textbox', { name: 'Best auto' }), { target: { value: '3 piece' } })
}

describe('PitPage', () => {
  beforeEach(() => localStorage.clear())

  it('makes a QR with the answers', async () => {
    page()
    await fill()
    fireEvent.click(screen.getByRole('button', { name: /Make QR/ }))
    expect(screen.getByText('Pit · team 254')).toBeInTheDocument()
    const done = JSON.parse(localStorage.getItem('pit.done')!)
    const decoded = decodePit(done[0].payload)
    expect(decoded.ok && decoded.record).toMatchObject({
      teamNumber: 254,
      scoutName: 'Ben',
      answers: { drivetrain: 'Swerve', score_high: true, weight: 118, auto_best: '3 piece' },
    })
  })

  it('asks for name and team number before making the QR', () => {
    page()
    fireEvent.click(screen.getByRole('button', { name: /Make QR/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your name and the team number first.')
  })

  it('keeps the form after a reload, and Next team starts a fresh form with the same name', async () => {
    const view = page()
    await fill()
    view.unmount()
    page()
    expect(screen.getByRole('spinbutton', { name: 'Team number' })).toHaveValue('254')
    expect(within(screen.getByRole('group', { name: 'Drivetrain' })).getByRole('button', { name: 'Swerve' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Make QR/ }))
    fireEvent.click(screen.getByRole('button', { name: /Next team/ }))
    expect(screen.getByRole('spinbutton', { name: 'Team number' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Pick your name' })).toHaveValue('Ben')
    expect(screen.getByRole('button', { name: '254' })).toBeInTheDocument()
  })
})
