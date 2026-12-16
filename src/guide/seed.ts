// Guide: the demo data every chapter starts from: the random event, its scout records and
// Statbotics guesses on the "hub", and the demo scout roster. Chapters add or remove from this in
// their prepare() (e.g. an empty hub for the "first import" demo, a scout mid-match).
import type { DemoSeed } from './demoEnv'
import type { DemoContext } from './types'

export function baseSeed(ctx: DemoContext): DemoSeed {
  const { data } = ctx
  return {
    local: { 'app.roster': JSON.stringify(data.roster) },
    idb: {
      'hub.records': data.records,
      'hub.event': data.event,
      'hub.statbotics': { eventKey: data.event.eventKey, updatedAt: data.event.updatedAt, matches: data.statbotics },
    },
  }
}
