// Tests: UI smoke test. A scout can set up a match, tap actions, finish, and get a QR
// whose payload decodes back to what they tapped.
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { decodeRecord } from '../core/qr'
import { renderWithUi } from '../test-utils'
import { demoSeason } from '../seasons/demo'
import { saveAssignments } from './assignmentStore'
import { loadPastQrs } from './pastQrs'
import { loadSession } from './session'
import { ScoutApp } from './ScoutApp'

describe('ScoutApp', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('scout.lang', 'en')
  })

  it('records a match and produces a decodable QR', async () => {
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy', 'Ben']} eventKey="2027demo" />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('combobox', { name: 'Pick your name' }))
    await user.click(await screen.findByRole('option', { name: 'Ben' }))
    await user.clear(screen.getByLabelText('Match number'))
    await user.type(screen.getByLabelText('Match number'), '7')
    await user.type(screen.getByLabelText('Team number'), '254')
    fireEvent.click(screen.getByText('Start match'))

    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    fireEvent.click(screen.getByText('Undo'))
    fireEvent.click(screen.getByText('Next')) // to teleop
    fireEvent.click(screen.getByRole('button', { name: /Score low/ }))
    fireEvent.click(screen.getByText('Next')) // to endgame
    fireEvent.click(screen.getByText('Next')) // to finish screen
    await user.click(screen.getByText('Climb'))
    fireEvent.click(screen.getByText('Finish & make QR'))

    expect(await screen.findByText('Code 1 of 1')).toBeInTheDocument()
    const [saved] = loadPastQrs()
    const decoded = decodeRecord(saved.payload, demoSeason)
    expect(decoded.ok).toBe(true)
    if (decoded.ok) {
      expect(decoded.record.header).toMatchObject({ scoutName: 'Ben', matchNumber: 7, teamNumber: 254 })
      expect(decoded.record.log.map((a) => `${a.action}@${a.phase}`)).toEqual(['score_high@auto', 'score_low@teleop'])
      expect(decoded.record.endgame).toBe('climb')
    }
  })

  it('fills match, station and team from scanned assignments and jumps to the next assigned match', async () => {
    saveAssignments({
      eventKey: '2027demo',
      scoutName: 'Amy',
      matches: [
        { matchNumber: 2, station: 'blue2', teamNumber: 6083 },
        { matchNumber: 5, station: 'red3', teamNumber: 254 },
      ],
    })
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy', 'Ben']} eventKey="2027demo" />)
    expect(screen.getByLabelText('Match number')).toHaveValue('2')
    expect(screen.getByLabelText('Team number')).toHaveValue('6083')
    expect(screen.getByRole('radio', { name: 'blue2' })).toBeChecked()

    fireEvent.click(screen.getByText('Start match'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Finish & make QR'))
    fireEvent.click(await screen.findByRole('button', { name: 'Next match' }))

    expect(screen.getByLabelText('Match number')).toHaveValue('5')
    expect(screen.getByLabelText('Team number')).toHaveValue('254')
  })

  it('shows a break message when the typed match is not assigned', async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 7, station: 'red1', teamNumber: 1 }] })
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    const user = userEvent.setup()
    await user.clear(screen.getByLabelText('Match number'))
    await user.type(screen.getByLabelText('Match number'), '3')
    expect(screen.getByText('Break: your next match is 7')).toBeInTheDocument()
  })

  const startDemoMatch = async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 1, station: 'red1', teamNumber: 6083 }] })
    const view = renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    fireEvent.click(screen.getByText('Start match'))
    return view
  }

  it('keeps a match in progress after leaving the page and coming back', async () => {
    const view = await startDemoMatch()
    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    view.unmount()
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    expect(screen.getByRole('button', { name: /Score high/ })).toHaveTextContent('1')
  })

  it('opens a number box on long press and saves the typed count', async () => {
    await startDemoMatch()
    const button = screen.getByRole('button', { name: /Score high/ })
    fireEvent.pointerDown(button)
    await new Promise((r) => setTimeout(r, 600))
    fireEvent.pointerUp(button)
    const input = await screen.findByLabelText('Score high')
    const user = userEvent.setup()
    await user.clear(input)
    await user.type(input, '4')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadSession()?.match.log.filter((a) => a.action === 'score_high')).toHaveLength(4)
    expect(screen.getByRole('button', { name: /Score high/ })).toHaveTextContent('4')
  })

  it('counts a short press as one tap', async () => {
    await startDemoMatch()
    const button = screen.getByRole('button', { name: /Score high/ })
    fireEvent.pointerDown(button)
    fireEvent.pointerUp(button)
    fireEvent.click(button)
    expect(button).toHaveTextContent('1')
  })

  it('locks a hold button on with a quick double tap, and the next tap stops it', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByText('Next')) // teleop has defense
    const defense = screen.getByRole('button', { name: /Playing defense/ })
    fireEvent.pointerDown(defense)
    fireEvent.pointerUp(defense)
    fireEvent.pointerDown(defense)
    fireEvent.pointerUp(defense)
    expect(loadSession()?.match.holding?.action).toBe('defense')
    expect(loadSession()?.match.log).toEqual([])
    fireEvent.pointerDown(defense)
    fireEvent.pointerUp(defense)
    expect(loadSession()?.match.holding).toBeUndefined()
    expect(loadSession()?.match.log.map((a) => a.action)).toEqual(['defense'])
  })

  it('ignores a single quick tap on a hold button', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByText('Next'))
    const defense = screen.getByRole('button', { name: /Playing defense/ })
    fireEvent.pointerDown(defense)
    fireEvent.pointerUp(defense)
    expect(loadSession()?.match.log).toEqual([])
    expect(loadSession()?.match.holding).toBeUndefined()
  })
})
