// Front-end: top-level app shell. Language toggle and the switch between scout mode (phones)
// and hub mode (laptop). The chosen mode is remembered on the device.
import { useState } from 'react'
import { EVENT_KEY, ROSTER, SEASON } from './config/team'
import { HubApp } from './hub/HubApp'
import { LangProvider, useLang } from './i18n/LangContext'
import { ScoutApp } from './scout/ScoutApp'

type Mode = 'scout' | 'hub'
const MODE_KEY = 'app.mode'

function Shell() {
  const { t, toggle } = useLang()
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) as Mode) || 'scout')
  const switchMode = (next: Mode) => {
    localStorage.setItem(MODE_KEY, next)
    setMode(next)
  }
  return (
    <>
      <nav className="topbar">
        <strong>{t('appTitle')}</strong>
        <span className="row">
          <button onClick={() => switchMode(mode === 'scout' ? 'hub' : 'scout')}>
            {mode === 'scout' ? t('hub') : t('scout')}
          </button>
          <button onClick={toggle}>{t('language')}</button>
        </span>
      </nav>
      {mode === 'scout' ? (
        <ScoutApp season={SEASON} roster={ROSTER} eventKey={EVENT_KEY} />
      ) : (
        <HubApp season={SEASON} eventKey={EVENT_KEY} />
      )}
    </>
  )
}

export default function App() {
  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  )
}
