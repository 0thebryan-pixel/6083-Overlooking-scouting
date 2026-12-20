// Front-end: tiny hash router ("#/scout", "#/hub/scan", "#/hub/team?n=254", ...). Hash URLs work on
// GitHub Pages and offline without any server rewrites. Query values after "?" are page params.
import { useEffect, useState } from 'react'

export type Route =
  | '/scout'
  | '/snapshot'
  | '/pit'
  | '/hub/scan'
  | '/hub/teams'
  | '/hub/team'
  | '/hub/tags'
  | '/hub/partners'
  | '/hub/rankings'
  | '/hub/rotation'
  | '/hub/event'
  | '/hub/data'
  | '/hub/check'
  | '/hub/matches'
  | '/hub/picklist'
  | '/settings'
  | '/guide'
export const ROUTES: Route[] = [
  '/scout',
  '/snapshot',
  '/pit',
  '/hub/scan',
  '/hub/teams',
  '/hub/team',
  '/hub/tags',
  '/hub/partners',
  '/hub/rankings',
  '/hub/rotation',
  '/hub/event',
  '/hub/data',
  '/hub/check',
  '/hub/matches',
  '/hub/picklist',
  '/settings',
  '/guide',
]
const LAST_ROUTE_KEY = 'app.route'

function parse(): { route: Route; params: URLSearchParams } {
  const [path, query = ''] = window.location.hash.replace(/^#/, '').split('?')
  if (ROUTES.includes(path as Route)) return { route: path as Route, params: new URLSearchParams(query) }
  const last = (localStorage.getItem(LAST_ROUTE_KEY) as Route) || '/scout'
  return { route: ROUTES.includes(last) ? last : '/scout', params: new URLSearchParams() }
}

/** Current route and its params; re-renders on every hash change. */
export function useHashLocation() {
  const [loc, setLoc] = useState(parse)
  useEffect(() => {
    const onChange = () => {
      const next = parse()
      localStorage.setItem(LAST_ROUTE_KEY, next.route)
      setLoc(next)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return loc
}

export function useHashRoute(): Route {
  return useHashLocation().route
}

/** Link to a team's page. */
export const teamHref = (team: number) => `#/hub/team?n=${team}`
