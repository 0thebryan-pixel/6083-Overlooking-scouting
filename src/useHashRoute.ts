// Front-end: tiny hash router ("#/scout", "#/hub/scan", "#/hub/teams", "#/hub/rotation", "#/hub/event"). Hash URLs work on
// GitHub Pages and offline without any server rewrites.
import { useEffect, useState } from 'react'

export type Route = '/scout' | '/snapshot' | '/hub/scan' | '/hub/teams' | '/hub/rotation' | '/hub/event' | '/hub/data' | '/hub/check' | '/hub/matches' | '/hub/picklist'
const ROUTES: Route[] = ['/scout', '/snapshot', '/hub/scan', '/hub/teams', '/hub/rotation', '/hub/event', '/hub/data', '/hub/check', '/hub/matches', '/hub/picklist']
const LAST_ROUTE_KEY = 'app.route'

function current(): Route {
  const hash = window.location.hash.replace(/^#/, '') as Route
  if (ROUTES.includes(hash)) return hash
  return (localStorage.getItem(LAST_ROUTE_KEY) as Route) || '/scout'
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(current)
  useEffect(() => {
    const onChange = () => {
      const next = current()
      localStorage.setItem(LAST_ROUTE_KEY, next)
      setRoute(next)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
