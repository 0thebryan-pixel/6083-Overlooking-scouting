// Front-end: top-level app shell. Language toggle plus scout mode (hub mode comes in T07).
import { EVENT_KEY, ROSTER, SEASON } from './config/team'
import { LangProvider, useLang } from './i18n/LangContext'
import { ScoutApp } from './scout/ScoutApp'

function Shell() {
  const { t, toggle } = useLang()
  return (
    <>
      <nav className="topbar">
        <strong>{t('appTitle')}</strong>
        <button onClick={toggle}>{t('language')}</button>
      </nav>
      <ScoutApp season={SEASON} roster={ROSTER} eventKey={EVENT_KEY} />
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
