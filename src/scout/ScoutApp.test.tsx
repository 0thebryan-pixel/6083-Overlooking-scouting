// Tests: UI smoke test. A scout can set up a match, tap actions, finish, and get a QR
// whose payload decodes back to what they tapped.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest'
import { decodeRecord } from '../core/qr'
import { renderWithUi } from '../test-utils'
import { demoSeason } from '../seasons/demo'
import { saveAssignments } from './assignmentStore'
import { loadPastQrs } from './pastQrs'
import { loadSession } from './session'
import { ScoutApp } from './ScoutApp'

type User = ReturnType<typeof userEvent.setup>
/** Answers the required rating questions (driver skill, defense quality). */
const fillRatings = async (user: User) => {
  for (const group of screen.getAllByRole('radiogroup').filter((g) => g.querySelector('input[value="3"]'))) {
    await user.click(group.querySelector('input[value="3"]')!.closest('label')!)
  }
}
const fillFinish = async (user: User) => {
  await user.click(screen.getByText('Park'))
  await fillRatings(user)
}
/** Start step: pick start box 1, then Proceed. */
const proceedFromStart = () => {
  fireEvent.click(screen.getByRole('radio', { name: 'Start position 1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Proceed' }))
}
const toFinishScreen = async () => {
  fireEvent.click(screen.getByText('Next'))
  fireEvent.click(screen.getByText('Next'))
  fireEvent.click(screen.getByText('Next'))
}

const finishAndConfirm = async () => {
  fireEvent.click(screen.getByText('Finish & make QR'))
  if (screen.queryByText('Please fill in the highlighted fields first.')) return
  fireEvent.click(await screen.findByRole('button', { name: 'Yes, make QR' }))
}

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
    // One paste, not three keystrokes: under a loaded test runner the number box's caret could
    // land mid-text (254 became 245). Real browsers were checked separately.
    await user.click(screen.getByLabelText('Team number'))
    await user.paste('254')
    fireEvent.click(screen.getByText('Start match'))
    proceedFromStart()

    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    fireEvent.click(screen.getByText('Undo'))
    fireEvent.click(screen.getByText('Next')) // to teleop
    fireEvent.click(screen.getByRole('button', { name: /Score low/ }))
    fireEvent.click(screen.getByText('Next')) // to endgame
    fireEvent.click(screen.getByText('Next')) // to finish screen
    await user.click(screen.getByText('Climb'))
    await fillRatings(user)
    await finishAndConfirm()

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
    proceedFromStart()
    await toFinishScreen()
    await fillFinish(userEvent.setup())
    await finishAndConfirm()
    fireEvent.click(await screen.findByRole('button', { name: 'Next match' }))

    expect(screen.getByLabelText('Match number')).toHaveValue('5')
    expect(screen.getByLabelText('Team number')).toHaveValue('254')
  })

  it('with an assignment QR, shows the name in the list and locks match, team and station', async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 7, station: 'red1', teamNumber: 1 }] })
    // This phone's roster doesn't list Amy; the scanned name still shows in the box.
    renderWithUi(<ScoutApp season={demoSeason} roster={['Scout 1', 'Scout 2']} eventKey="2027demo" />)
    expect(screen.getByRole('combobox', { name: 'Pick your name' })).toHaveTextContent('Amy')
    expect(screen.getByLabelText('Match number')).toHaveValue('7')
    expect(screen.getByLabelText('Match number')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Team number')).toHaveAttribute('readonly')
    expect(screen.getByRole('radio', { name: 'blue1' })).toBeDisabled()
    // Practice stays editable.
    await userEvent.setup().click(screen.getByText('Practice match'))
    expect(screen.getByRole('checkbox', { name: 'Practice match' })).toBeChecked()
  })

  const startDemoMatchNoProceed = () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 1, station: 'red1', teamNumber: 6083 }] })
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    fireEvent.click(screen.getByText('Start match'))
  }
  const startDemoMatch = async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 1, station: 'red1', teamNumber: 6083 }] })
    const view = renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    fireEvent.click(screen.getByText('Start match'))
    proceedFromStart()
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
    // Set the box directly: typing races the bottom sheet's open animation in jsdom (flaky).
    fireEvent.change(input, { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(loadSession()?.match.log.filter((a) => a.action === 'score_high')).toHaveLength(4)
    // The sheet may still be sliding away (page hidden from screen readers until it's gone).
    expect(screen.getByRole('button', { name: /Score high/, hidden: true })).toHaveTextContent('4')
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

  it('saves a hold left running after a reload when the scout taps the button again', async () => {
    const view = await startDemoMatch()
    fireEvent.click(screen.getByText('Next'))
    fireEvent.pointerDown(screen.getByRole('button', { name: /Playing defense/ }))
    expect(loadSession()?.match.holding?.action).toBe('defense')
    // The page reloads mid-hold (crash, refresh): the hold comes back running.
    view.unmount()
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    const defense = screen.getByRole('button', { name: /Playing defense/ })
    fireEvent.pointerDown(defense)
    fireEvent.pointerUp(defense)
    expect(loadSession()?.match.holding).toBeUndefined()
    expect(loadSession()?.match.log.map((a) => a.action)).toEqual(['defense'])
  })

  it('saves the hold so far when the phone cancels the touch', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByText('Next'))
    const defense = screen.getByRole('button', { name: /Playing defense/ })
    fireEvent.pointerDown(defense)
    fireEvent.pointerCancel(defense)
    expect(loadSession()?.match.holding).toBeUndefined()
    expect(loadSession()?.match.log.map((a) => a.action)).toEqual(['defense'])
  })

  it('saves a running hold when the scout jumps to Finish', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByText('Next'))
    fireEvent.pointerDown(screen.getByRole('button', { name: /Playing defense/ }))
    fireEvent.click(screen.getByRole('tab', { name: 'Finish' }))
    expect(loadSession()?.match.holding).toBeUndefined()
    expect(loadSession()?.match.log.map((a) => a.action)).toEqual(['defense'])
  })

  it('saves a running hold and moves on when the scout taps Next', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByText('Next'))
    fireEvent.pointerDown(screen.getByRole('button', { name: /Playing defense/ }))
    fireEvent.click(screen.getByText('Next'))
    expect(loadSession()?.match.holding).toBeUndefined()
    expect(loadSession()?.match.phase).not.toBe('teleop')
    expect(loadSession()?.match.log.map((a) => a.action)).toEqual(['defense'])
  })

  it('ends a running incap when the scout jumps to Finish', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByRole('button', { name: 'Incap' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Finish' }))
    expect(loadSession()?.match.incap[0]?.end).toBeDefined()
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
  it('will not make the QR until endgame and ratings are filled in', async () => {
    const scrolledTo: string[] = []
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolledTo.push(this.id)
    }
    onTestFinished(() => {
      Element.prototype.scrollIntoView = original
    })
    await startDemoMatch()
    await toFinishScreen()
    await finishAndConfirm()
    expect(screen.getByText('Please fill in the highlighted fields first.')).toBeInTheDocument()
    expect(screen.getAllByText('Required: please fill this in')).toHaveLength(3)
    await waitFor(() => expect(scrolledTo).toContain('req-endgame'))
    expect(screen.queryByText('Code 1 of 1')).not.toBeInTheDocument()
    await fillFinish(userEvent.setup())
    await finishAndConfirm()
    expect(await screen.findByText('Code 1 of 1')).toBeInTheDocument()
  })

  it('with an assignment, the QR screen only lets the scout change practice', async () => {
    await startDemoMatch()
    await toFinishScreen()
    const user = userEvent.setup()
    await fillFinish(user)
    await finishAndConfirm()
    await user.click(await screen.findByRole('button', { name: 'Edit match info' }))
    expect(screen.getByLabelText('Team number')).toHaveAttribute('readonly')
    await user.click(screen.getAllByText('Practice match').at(-1)!)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const decoded = decodeRecord(loadPastQrs()[0].payload, demoSeason)
    expect(decoded.ok && decoded.record.header).toMatchObject({ teamNumber: 6083, practice: true })
  })

  it('lets the scout fix match info on the QR screen and updates the QR', async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 1, station: 'red1', teamNumber: 6083 }] })
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    const user = userEvent.setup()
    await user.click(screen.getByLabelText('Override assignment'))
    fireEvent.click(screen.getByText('Start match'))
    proceedFromStart()
    await toFinishScreen()
    await fillFinish(user)
    await finishAndConfirm()
    await user.click(await screen.findByRole('button', { name: 'Edit match info' }))
    const team = screen.getByLabelText('Team number')
    const slow = userEvent.setup({ delay: 100 }) // human speed; fast keys race the caret in jsdom
    await slow.clear(team)
    await slow.type(team, '254')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    const past = loadPastQrs()
    expect(past).toHaveLength(1)
    const decoded = decodeRecord(past[0].payload, demoSeason)
    expect(decoded.ok && decoded.record.header.teamNumber).toBe(254)
    expect(loadSession()?.payload).toBe(past[0].payload)
  })

  it('flags the match for review and adds a mistake note that rides in the QR', async () => {
    await startDemoMatch()
    await toFinishScreen()
    const user = userEvent.setup()
    await fillFinish(user)
    await user.click(screen.getByLabelText('Review this match'))
    await finishAndConfirm()
    await user.click(await screen.findByRole('button', { name: 'I made a mistake' }))
    await user.type(screen.getByLabelText('What was wrong?'), 'missed 2 highs')
    await user.click(screen.getByRole('button', { name: 'Add to QR' }))
    expect(screen.getByText('Mistake note: missed 2 highs')).toBeInTheDocument()
    const past = loadPastQrs()
    expect(past).toHaveLength(1)
    const decoded = decodeRecord(past[0].payload, demoSeason)
    expect(decoded.ok && decoded.record).toMatchObject({ review: true, mistake: 'missed 2 highs' })
  })

  it('records the start position and preload before the match, and can flip the field', async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 1, station: 'red1', teamNumber: 6083 }] })
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    const user = userEvent.setup()
    fireEvent.click(screen.getByText('Start match'))
    await user.click(screen.getByRole('radio', { name: 'Start position 3' }))
    expect(screen.getByRole('radio', { name: 'Start position 3' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Has preload' }))
    // red1: our (red) wall starts on the left; switching puts blue on the left.
    expect(screen.getByTestId('left-wall')).toHaveAttribute('data-color', 'red')
    await user.click(screen.getByRole('button', { name: 'Switch orientation' }))
    expect(localStorage.getItem('scout.flip')).toBe('1')
    expect(screen.getByTestId('left-wall')).toHaveAttribute('data-color', 'blue')
    await user.click(screen.getByRole('button', { name: 'Proceed' }))
    expect(screen.getByRole('button', { name: /Score high/ })).toBeInTheDocument()
    await toFinishScreen()
    await fillFinish(user)
    await finishAndConfirm()
    const decoded = decodeRecord(loadPastQrs()[0].payload, demoSeason)
    expect(decoded.ok && decoded.record).toMatchObject({ start: 'p3', preload: true })
  })

  it('groups tags by category on the finish screen', async () => {
    await startDemoMatch()
    await toFinishScreen()
    expect(within(screen.getByRole('group', { name: 'Broken' })).getByText('Died on field')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Driving' })).getByText('Driver skill')).toBeInTheDocument()
  })

  it('drag mode saves a custom start spot', async () => {
    await startDemoMatchNoProceed()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Drag' }))
    const robot = screen.getByRole('slider', { name: /Robot start spot/ })
    robot.focus()
    await user.keyboard('{ArrowDown}{ArrowDown}')
    await user.click(screen.getByRole('button', { name: 'Proceed' }))
    await toFinishScreen()
    await fillFinish(user)
    await finishAndConfirm()
    const decoded = decodeRecord(loadPastQrs()[0].payload, demoSeason)
    expect(decoded.ok && decoded.record.start).toBe('@18,47') // centre of our half (18,45), nudged down twice
  })

  it('needs a start spot or No-show before the match starts', async () => {
    await startDemoMatchNoProceed()
    fireEvent.click(screen.getByRole('button', { name: 'Proceed' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pick where the robot starts')
    expect(screen.queryByRole('button', { name: /Score high/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'No-show' }))
    fireEvent.click(screen.getByRole('button', { name: 'Proceed' }))
    expect(screen.getByRole('button', { name: /Score high/ })).toBeInTheDocument()
  })

  it('goes back from the start step to fix the match info', async () => {
    await startDemoMatchNoProceed()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('Start match')).toBeInTheDocument()
  })

  it('keeps the dragged robot on our alliance half', async () => {
    await startDemoMatchNoProceed()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Drag' }))
    const robot = screen.getByRole('slider', { name: /Robot start spot/ })
    robot.focus()
    for (let i = 0; i < 6; i++) await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(robot).toHaveAttribute('aria-valuetext', '36, 45') // 50% centre line minus the robot's 14% width
    for (let i = 0; i < 6; i++) await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(robot).toHaveAttribute('aria-valuetext', '6, 45') // stops at our wall
  })

  it('puts the assigned values back when override is turned off', async () => {
    saveAssignments({ eventKey: '2027demo', scoutName: 'Amy', matches: [{ matchNumber: 2, station: 'blue2', teamNumber: 6083 }] })
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    const user = userEvent.setup()
    await user.click(screen.getByLabelText('Override assignment'))
    await user.clear(screen.getByLabelText('Team number'))
    // One paste, not three keystrokes: under a loaded test runner the number box's caret could
    // land mid-text (254 became 245). Real browsers were checked separately.
    await user.click(screen.getByLabelText('Team number'))
    await user.paste('999')
    await user.clear(screen.getByLabelText('Match number'))
    await user.type(screen.getByLabelText('Match number'), '9')
    await user.click(screen.getByLabelText('Override assignment'))
    expect(screen.getByLabelText('Match number')).toHaveValue('2')
    expect(screen.getByLabelText('Team number')).toHaveValue('6083')
  })
  it('asks before making the QR, and Go back keeps the finish screen', async () => {
    await startDemoMatch()
    await toFinishScreen()
    await fillFinish(userEvent.setup())
    fireEvent.click(screen.getByText('Finish & make QR'))
    expect(await screen.findByText('Finish this match?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }))
    // jsdom never finishes the close animation, so check the dialog's state instead of its removal.
    await waitFor(() => expect(screen.getByRole('alertdialog', { hidden: true })).toHaveAttribute('data-state', 'closed'))
    expect(screen.getByText('Finish & make QR')).toBeInTheDocument()
    expect(screen.queryByText('Code 1 of 1')).not.toBeInTheDocument()
    expect(loadPastQrs()).toHaveLength(0)
  })
  it('a no-show skips endgame and ratings and its QR has no robot data', async () => {
    await startDemoMatch()
    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    await userEvent.setup().click(screen.getByText('No-show'))
    await toFinishScreen()
    expect(screen.getByText('No-show: robot data is not saved, only notes.')).toBeInTheDocument()
    expect(screen.queryByText('Driver skill')).not.toBeInTheDocument()
    await finishAndConfirm()
    expect(await screen.findByText('Code 1 of 1')).toBeInTheDocument()
    const decoded = decodeRecord(loadPastQrs()[0].payload, demoSeason)
    expect(decoded.ok && decoded.record).toMatchObject({ noShow: true, log: [], tags: {} })
  })
  it('opens a number wheel when the match box is held, and scrolling picks a number', async () => {
    renderWithUi(<ScoutApp season={demoSeason} roster={['Amy']} eventKey="2027demo" />)
    const box = screen.getByLabelText('Match number')
    fireEvent.pointerDown(box)
    await new Promise((r) => setTimeout(r, 500))
    fireEvent.pointerUp(box)
    const wheel = await screen.findByRole('listbox', { name: 'wheel' })
    wheel.scrollTop = 44 * 11 // row 12
    fireEvent.scroll(wheel)
    expect(box).toHaveValue('12')
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('listbox', { name: 'wheel' })).not.toBeInTheDocument()
  })
})
