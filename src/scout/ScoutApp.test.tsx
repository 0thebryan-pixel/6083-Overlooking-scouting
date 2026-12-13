// Tests: UI smoke test. A scout can set up a match, tap actions, finish, and get a QR
// whose payload decodes back to what they tapped.
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { decodeRecord } from '../core/qr'
import { LangProvider } from '../i18n/LangContext'
import { demoSeason } from '../seasons/demo'
import { loadPastQrs } from './pastQrs'
import { ScoutApp } from './ScoutApp'

describe('ScoutApp', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('scout.lang', 'en')
  })

  it('records a match and produces a decodable QR', async () => {
    render(
      <LangProvider>
        <ScoutApp season={demoSeason} roster={['Amy', 'Ben']} eventKey="2027demo" />
      </LangProvider>,
    )
    fireEvent.change(screen.getByLabelText('Pick your name'), { target: { value: 'Ben' } })
    fireEvent.change(screen.getByLabelText('Match number'), { target: { value: '7' } })
    fireEvent.change(screen.getByLabelText('Team number'), { target: { value: '254' } })
    fireEvent.click(screen.getByText('Start match'))

    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    fireEvent.click(screen.getByRole('button', { name: /Score high/ }))
    fireEvent.click(screen.getByText('Undo'))
    fireEvent.click(screen.getByText('Next')) // to teleop
    fireEvent.click(screen.getByRole('button', { name: /Score low/ }))
    fireEvent.click(screen.getByText('Next')) // to endgame
    fireEvent.click(screen.getByText('Next')) // to finish screen
    fireEvent.click(screen.getByLabelText('Climb'))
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
})
