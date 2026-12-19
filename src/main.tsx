// Front-end: boots React into the page, loads global styles, wraps the app in a crash screen,
// and registers the offline service worker. A newly deployed version is applied only while
// no match is being scouted, so a deploy never reloads a phone mid-match.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './shared/ErrorBoundary'
import { registerSW } from 'virtual:pwa-register'
import { loadSession } from './scout/session'

/** True while a scout is on the start, match or finish screen (reloading then would interrupt them). */
function scoutingNow() {
  const screen = loadSession()?.screen
  return screen === 'start' || screen === 'match' || screen === 'finish'
}

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    const apply = () => {
      if (scoutingNow()) return false
      void updateSW(true)
      return true
    }
    // Waits for the scout to finish the match (checked every few seconds).
    if (!apply()) {
      const timer = setInterval(() => apply() && clearInterval(timer), 5000)
    }
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
