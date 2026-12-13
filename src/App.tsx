// Front-end: top-level app shell built on the team UI library (@team6083/ui AppShell).
// Pages: Scout (phones), Scan and Event (hub laptop). Language lives in the account menu.
import { AccountMenu, AppShell, LanguageMenu, Toaster, UiProvider } from '@team6083/ui'
import { LuCalendarDays, LuClipboardList, LuScanLine } from 'react-icons/lu'
import { EVENT_KEY, ROSTER, SEASON } from './config/team'
import { EventPanel } from './hub/EventPanel'
import { HubApp } from './hub/HubApp'
import type { Lang } from './i18n/i18n'
import { LangProvider, useLang } from './i18n/LangContext'
import { ScoutApp } from './scout/ScoutApp'
import { useHashRoute } from './useHashRoute'

const LANGUAGES = [
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
]

function Shell() {
  const { t, lang, setLang } = useLang()
  const route = useHashRoute()
  return (
    <UiProvider locale={lang}>
      <AppShell
        appName={t('appTitle')}
        orgName="FRC 6083"
        homeHref="#/scout"
        nav={[
          { href: '#/scout', label: t('scout'), icon: <LuClipboardList />, active: route === '/scout' },
          { href: '#/hub/scan', label: t('tabScan'), icon: <LuScanLine />, active: route === '/hub/scan' },
          { href: '#/hub/event', label: t('tabEvent'), icon: <LuCalendarDays />, active: route === '/hub/event' },
        ]}
        account={
          <AccountMenu name={t('thisDevice')}>
            <LanguageMenu languages={LANGUAGES} value={lang} onChange={(v) => setLang(v as Lang)} />
          </AccountMenu>
        }
      >
        {route === '/scout' && <ScoutApp season={SEASON} roster={ROSTER} eventKey={EVENT_KEY} />}
        {route === '/hub/scan' && <HubApp season={SEASON} />}
        {route === '/hub/event' && <EventPanel defaultEventKey={EVENT_KEY} />}
      </AppShell>
      <Toaster />
    </UiProvider>
  )
}

export default function App() {
  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  )
}
