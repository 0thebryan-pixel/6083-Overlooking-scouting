// Front-end: top-level app shell built on the team UI library (@team6083/ui AppShell).
// Pages: Scout and Pit scouting (phones); Scan, Matches, Teams, Pick list, Strategy and Manage groups (hub laptop), Settings (scout roster),
// Guide (tutorials with cursor demos). Which page each route shows lives in routes.tsx. Language lives in the account menu.
import { useState } from 'react'
import { AccountMenu, AppShell, LanguageMenu, Toaster, UiProvider } from '@team6083/ui'
import { LuCalendarDays, LuChartColumn, LuClipboardCheck, LuClipboardList, LuDatabase, LuListOrdered, LuSettings, LuSmartphone, LuSwords, LuScanLine, LuUsers, LuLightbulb, LuTags, LuHandshake, LuTrophy, LuSlidersHorizontal, LuGraduationCap, LuWrench } from 'react-icons/lu'
import { ROSTER, SEASON } from './config/team'
import { GuidePage } from './guide/GuidePage'
import { HelpButton } from './guide/HelpButton'
import type { Lang } from './i18n/i18n'
import { LangProvider, useLang } from './i18n/LangContext'
import { RoutePage } from './routes'
import { useHashLocation } from './useHashRoute'
import { loadRoster } from './settings/roster'

const LANGUAGES = [
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
]

function Shell() {
  const { t, lang, setLang } = useLang()
  const { route, params } = useHashLocation()
  const [roster, setRoster] = useState(() => loadRoster(ROSTER))
  return (
    <UiProvider locale={lang}>
      <AppShell
        appName={t('appTitle')}
        orgName="FRC 6083"
        width="wide"
        homeHref="#/scout"
        nav={[
          { href: '#/scout', label: t('scout'), icon: <LuClipboardList />, active: route === '/scout' },
          ...(SEASON.pit?.length ? [{ href: '#/pit', label: t('tabPit'), icon: <LuWrench />, active: route === '/pit' }] : []),
          { href: '#/snapshot', label: t('tabSnapshot'), icon: <LuSmartphone />, active: route === '/snapshot' },
          { href: '#/hub/scan', label: t('tabScan'), icon: <LuScanLine />, active: route === '/hub/scan' },
          { href: '#/hub/matches', label: t('tabMatches'), icon: <LuSwords />, active: route === '/hub/matches' },
          { href: '#/hub/teams', label: t('tabTeams'), icon: <LuChartColumn />, active: route === '/hub/teams' || route === '/hub/team' },
          { href: '#/hub/picklist', label: t('tabPicklist'), icon: <LuListOrdered />, active: route === '/hub/picklist' },
          {
            label: t('tabStrategy'),
            icon: <LuLightbulb />,
            items: [
              { href: '#/hub/partners', label: t('tabPartners'), icon: <LuHandshake />, active: route === '/hub/partners' },
              { href: '#/hub/tags', label: t('tabTags'), icon: <LuTags />, active: route === '/hub/tags' },
              { href: '#/hub/rankings', label: t('tabRankings'), icon: <LuTrophy />, active: route === '/hub/rankings' },
            ],
          },
          {
            label: t('tabManage'),
            icon: <LuSettings />,
            items: [
              { href: '#/hub/check', label: t('tabCheck'), icon: <LuClipboardCheck />, active: route === '/hub/check' },
              { href: '#/hub/rotation', label: t('tabRotation'), icon: <LuUsers />, active: route === '/hub/rotation' },
              { href: '#/hub/event', label: t('tabEvent'), icon: <LuCalendarDays />, active: route === '/hub/event' },
              { href: '#/hub/data', label: t('tabData'), icon: <LuDatabase />, active: route === '/hub/data' },
              { href: '#/settings', label: t('tabSettings'), icon: <LuSlidersHorizontal />, active: route === '/settings' },
            ],
          },
          { href: '#/guide', label: t('tabGuide'), icon: <LuGraduationCap />, active: route === '/guide' },
        ]}
        account={
          <AccountMenu name="FRC 6083" detail={t('thisDevice')}>
            <LanguageMenu languages={LANGUAGES} value={lang} onChange={(v) => setLang(v as Lang)} />
          </AccountMenu>
        }
      >
        {route === '/guide' ? (
          <GuidePage />
        ) : (
          <>
            <RoutePage route={route} params={params} roster={roster} setRoster={setRoster} />
            <HelpButton route={route} />
          </>
        )}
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
