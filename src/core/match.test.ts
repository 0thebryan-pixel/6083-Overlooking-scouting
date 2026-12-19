// Tests: match action log reducer and derived summary (counts, durations, points).
import { describe, expect, it } from 'vitest'
import { initialMatch, matchReducer, missingRequired, summarize, toRecord, type MatchEvent, type MatchHeader, type MatchState } from './match'
import { demoSeason } from '../seasons/demo'

const header: MatchHeader = {
  eventKey: '2027demo',
  matchNumber: 12,
  teamNumber: 6083,
  station: 'red1',
  scoutName: 'Amy',
  practice: false,
}

const play = (...events: MatchEvent[]): MatchState =>
  events.reduce((s, e) => matchReducer(s, e, demoSeason), initialMatch(header, demoSeason))

describe('matchReducer', () => {
  it('logs taps with phase and time', () => {
    const s = play({ type: 'tap', action: 'score_high', t: 3.2 })
    expect(s.log).toEqual([{ action: 'score_high', phase: 'auto', t: 3.2 }])
  })

  it('ignores a button that is not in the current phase', () => {
    const s = play({ type: 'tap', action: 'drop', t: 1 })
    expect(s.log).toEqual([])
  })

  it('undo removes the last action and redo puts it back', () => {
    let s = play({ type: 'tap', action: 'score_high', t: 1 }, { type: 'tap', action: 'miss', t: 2 }, { type: 'undo' })
    expect(s.log.map((a) => a.action)).toEqual(['score_high'])
    s = matchReducer(s, { type: 'redo' }, demoSeason)
    expect(s.log.map((a) => a.action)).toEqual(['score_high', 'miss'])
  })

  it('keeps the last 50 undo steps so a long match stays small to save', () => {
    const taps = Array.from({ length: 200 }, (_, i): MatchEvent => ({ type: 'tap', action: 'score_high', t: i }))
    let s = play(...taps)
    expect(s.past).toHaveLength(50)
    for (let i = 0; i < 50; i++) s = matchReducer(s, { type: 'undo' }, demoSeason)
    expect(s.log).toHaveLength(150)
  })

  it('a new tap after undo clears the redo stack', () => {
    let s = play({ type: 'tap', action: 'score_high', t: 1 }, { type: 'undo' }, { type: 'tap', action: 'miss', t: 2 })
    s = matchReducer(s, { type: 'redo' }, demoSeason)
    expect(s.log.map((a) => a.action)).toEqual(['miss'])
  })

  it('locks other buttons while incap is on and records the incap time', () => {
    const s = play(
      { type: 'incap', t: 20 },
      { type: 'tap', action: 'score_high', t: 25 },
      { type: 'incap', t: 30 },
      { type: 'tap', action: 'score_high', t: 31 },
    )
    expect(s.log.map((a) => a.t)).toEqual([31])
    expect(s.incap).toEqual([{ start: 20, end: 30 }])
  })

  it('records hold actions with a duration', () => {
    const s = play(
      { type: 'nextPhase' },
      { type: 'holdStart', action: 'defense', t: 40 },
      { type: 'holdEnd', t: 52.5 },
    )
    expect(s.log).toEqual([{ action: 'defense', phase: 'teleop', t: 40, dur: 12.5 }])
  })

  it('only goes back a phase when nothing was logged in the current one', () => {
    let s = play({ type: 'nextPhase' }, { type: 'prevPhase' })
    expect(s.phase).toBe('auto')
    s = play({ type: 'nextPhase' }, { type: 'tap', action: 'score_low', t: 20 }, { type: 'prevPhase' })
    expect(s.phase).toBe('teleop')
  })

  it('stores endgame, tags, notes and no-show', () => {
    const s = play(
      { type: 'setEndgame', option: 'climb' },
      { type: 'setTag', tag: 'driver_skill', value: 3 },
      { type: 'setTag', tag: 'tippy', value: true },
      { type: 'setNotes', notes: 'fast cycles' },
      { type: 'setNoShow', noShow: true },
    )
    expect(s.endgame).toBe('climb')
    expect(s.tags).toEqual({ driver_skill: 3, tippy: true })
    expect(s.notes).toBe('fast cycles')
    expect(s.noShow).toBe(true)
  })

  it('ignores taps when the robot is a no-show', () => {
    const s = play({ type: 'setNoShow', noShow: true }, { type: 'tap', action: 'score_high', t: 1 })
    expect(s.log).toEqual([])
  })
  it('setCount adds entries at the given time to reach a typed count', () => {
    const s = play({ type: 'tap', action: 'score_high', t: 1 }, { type: 'setCount', action: 'score_high', count: 3, t: 9 })
    expect(s.log).toEqual([
      { action: 'score_high', phase: 'auto', t: 1 },
      { action: 'score_high', phase: 'auto', t: 9 },
      { action: 'score_high', phase: 'auto', t: 9 },
    ])
  })

  it('setCount removes the latest entries of that action in this phase only', () => {
    const s = play(
      { type: 'tap', action: 'score_high', t: 1 },
      { type: 'tap', action: 'miss', t: 2 },
      { type: 'tap', action: 'score_high', t: 3 },
      { type: 'nextPhase' },
      { type: 'tap', action: 'score_high', t: 20 },
      { type: 'prevPhase' }, // not allowed: teleop has an entry, stays in teleop
      { type: 'setCount', action: 'score_high', count: 0, t: 25 },
    )
    expect(s.log.map((a) => `${a.action}@${a.phase}`)).toEqual(['score_high@auto', 'miss@auto', 'score_high@auto'])
  })

  it('undo after a typed count goes back to the count before it, and redo restores it', () => {
    let s = play(
      { type: 'tap', action: 'score_high', t: 1 },
      { type: 'tap', action: 'score_high', t: 2 },
      { type: 'setCount', action: 'score_high', count: 7, t: 9 },
      { type: 'undo' },
    )
    expect(s.log.filter((a) => a.action === 'score_high')).toHaveLength(2)
    s = matchReducer(s, { type: 'redo' }, demoSeason)
    expect(s.log.filter((a) => a.action === 'score_high')).toHaveLength(7)
  })

  it('undo after lowering a typed count brings the removed taps back with their times', () => {
    const s = play(
      { type: 'tap', action: 'score_high', t: 1 },
      { type: 'tap', action: 'score_high', t: 2 },
      { type: 'setCount', action: 'score_high', count: 0, t: 9 },
      { type: 'undo' },
    )
    expect(s.log.map((a) => a.t)).toEqual([1, 2])
  })

  it('holdCancel drops a running hold without logging it', () => {
    const s = play({ type: 'nextPhase' }, { type: 'holdStart', action: 'defense', t: 30 }, { type: 'holdCancel' })
    expect(s.holding).toBeUndefined()
    expect(s.log).toEqual([])
  })
})

describe('summarize', () => {
  it('derives counts per phase, hold seconds, incap seconds and points', () => {
    const s = play(
      { type: 'tap', action: 'leave', t: 1 },
      { type: 'tap', action: 'score_high', t: 4 },
      { type: 'tap', action: 'score_high', t: 8 },
      { type: 'nextPhase' },
      { type: 'tap', action: 'score_high', t: 30 },
      { type: 'tap', action: 'score_low', t: 40 },
      { type: 'holdStart', action: 'defense', t: 50 },
      { type: 'holdEnd', t: 60 },
      { type: 'incap', t: 70 },
      { type: 'incap', t: 75.5 },
      { type: 'setEndgame', option: 'climb' },
    )
    const m = summarize(s, demoSeason)
    expect(m['score_high.auto']).toBe(2)
    expect(m['score_high.teleop']).toBe(1)
    expect(m['score_high.total']).toBe(3)
    expect(m['score_low.total']).toBe(1)
    expect(m['miss.total']).toBe(0)
    expect(m['defense.sec']).toBe(10)
    expect(m['incap.sec']).toBe(5.5)
    // auto: leave 3 + 2 high * 6 = 15; teleop: 4 + 2 = 6; endgame climb 10
    expect(m['points.auto']).toBe(15)
    expect(m['points.teleop']).toBe(6)
    expect(m['points.endgame']).toBe(10)
    expect(m['points.total']).toBe(31)
  })
})

describe('setHeader', () => {
  it('changes match info without touching the log or undo history', () => {
    const s = play({ type: 'tap', action: 'score_high', t: 20 }, { type: 'setHeader', header: { ...header, teamNumber: 254 } })
    expect(s.header.teamNumber).toBe(254)
    expect(s.log).toHaveLength(1)
    expect(matchReducer(s, { type: 'undo' }, demoSeason).header.teamNumber).toBe(254)
  })
})

describe('missingRequired', () => {
  it('lists endgame and required tags that are still empty', () => {
    expect(missingRequired(play(), demoSeason)).toEqual(['endgame', 'driver_skill', 'defense_quality'])
  })

  it('is empty once they are filled in', () => {
    const s = play(
      { type: 'setEndgame', option: 'park' },
      { type: 'setTag', tag: 'driver_skill', value: 3 },
      { type: 'setTag', tag: 'defense_quality', value: 1 },
    )
    expect(missingRequired(s, demoSeason)).toEqual([])
  })

  it('asks for nothing when the robot was a no-show', () => {
    expect(missingRequired(play({ type: 'setNoShow', noShow: true }), demoSeason)).toEqual([])
  })
})

describe('toRecord', () => {
  it('drops all robot data for a no-show but keeps notes, so unticking no-show brings it back', () => {
    const s = play(
      { type: 'tap', action: 'score_high', t: 3 },
      { type: 'incap', t: 5 },
      { type: 'setEndgame', option: 'climb' },
      { type: 'setTag', tag: 'driver_skill', value: 3 },
      { type: 'setNotes', notes: 'never left the queue' },
      { type: 'setNoShow', noShow: true },
    )
    expect(toRecord(s, demoSeason)).toEqual({ header, log: [], incap: [], noShow: true, endgame: undefined, tags: {}, notes: 'never left the queue' })
    expect(toRecord(matchReducer(s, { type: 'setNoShow', noShow: false }, demoSeason), demoSeason).log).toHaveLength(1)
  })

  it('keeps actions the season marks as scored without the robot (human player)', () => {
    const season = { ...demoSeason, actions: demoSeason.actions.map((a) => (a.id === 'score_low' ? { ...a, noShowOk: true } : a)) }
    const s = [
      { type: 'tap', action: 'score_low', t: 3 },
      { type: 'tap', action: 'score_high', t: 4 },
      { type: 'setNoShow', noShow: true },
      { type: 'tap', action: 'score_low', t: 6 },
    ].reduce((st, e) => matchReducer(st, e as MatchEvent, season), initialMatch(header, season))
    expect(toRecord(s, season).log.map((a) => a.action)).toEqual(['score_low', 'score_low'])
  })
})

describe('start, review and mistake', () => {
  it('stores start position and preload, and a no-show drops them', () => {
    const s = play({ type: 'setStart', start: 'p2', preload: true })
    expect(toRecord(s, demoSeason)).toMatchObject({ start: 'p2', preload: true })
    const ns = matchReducer(s, { type: 'setNoShow', noShow: true }, demoSeason)
    expect(toRecord(ns, demoSeason).start).toBeUndefined()
  })

  it('keeps the review flag and mistake note, even for a no-show', () => {
    const s = play({ type: 'setReview', review: true }, { type: 'setMistake', mistake: 'wrong team' }, { type: 'setNoShow', noShow: true })
    expect(toRecord(s, demoSeason)).toMatchObject({ review: true, mistake: 'wrong team' })
  })
})
