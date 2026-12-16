// Guide demos: every demo the Guide page lists, in page order within each group.
// To add a demo: write a script file next to this one and add it here.
import type { Demo, GuideGroup } from '../types'
import { checkDemo, dataDemo, eventDemo, matchesDemo, rotationDemo, scanDemo } from './hubEvent'
import { scoutDemo } from './scout'
import { partnersDemo, picklistDemo, rankingsDemo, tagsDemo, teamsDemo } from './strategy'
import { settingsDemo } from './settings'
import { snapshotDemo } from './snapshot'

export const DEMOS: Demo[] = [scoutDemo, snapshotDemo, settingsDemo, scanDemo, matchesDemo, checkDemo, rotationDemo, eventDemo, dataDemo, teamsDemo, picklistDemo, partnersDemo, tagsDemo, rankingsDemo]

export const GROUPS: { id: GuideGroup; label: 'groupScoutPhone' | 'groupHubEvent' | 'groupStrategy' }[] = [
  { id: 'scoutPhone', label: 'groupScoutPhone' },
  { id: 'hubEvent', label: 'groupHubEvent' },
  { id: 'strategy', label: 'groupStrategy' },
]

/** The demo about a page (for that page's "?" button). */
export const demoForRoute = (route: string) => DEMOS.find((d) => d.routes.includes(route as Demo['routes'][number]))
