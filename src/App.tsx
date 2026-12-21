// Front-end: top-level app shell built on the team UI library (@team6083/ui AppShell).
// Pages: Scout and Pit scouting (phones); Scan, Matches, Teams, Pick list, Strategy and Manage groups (hub laptop), Settings (scout roster),
// Guide (tutorials with cursor demos). Which page each route shows lives in routes.tsx. Language lives in the account menu.
// No orgName ("FRC 6083" beside the name pushed it to "6083 ..." on laptops); the app version (e.g. v0.9.312)
// sits under the name instead, and hovering it shows the commit id.
import { useState } from 'react'
import { Box } from '@chakra-ui/react'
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

/**
 * A nav label. Between tablet and wide-laptop widths the 10 nav entries don't fit beside the app
 * name, so index.css hides the words there (screen readers still read them) and the bar shows
 * icons only. Phones use the drawer, which always shows the words.
 */
const NavLabel = ({ children }: { children: string }) => (
  <span className="nav-label">
    {children}
  </span>
)

function Shell() {
  const { t, lang, setLang } = useLang()
  const { route, params } = useHashLocation()
  const [roster, setRoster] = useState(() => loadRoster(ROSTER))
  return (
    <UiProvider locale={lang}>
      <AppShell
        appName={
          // The version sits under the name (beside it, it squeezed the name on laptops).
          <Box as="span" display="inline-flex" flexDirection="column" lineHeight="1.15" title={`commit ${__APP_COMMIT__}`}>
            {t('appTitle')}
            <Box as="span" textStyle="xs" fontWeight="normal" color="fg.muted">
              v{__APP_VERSION__}
            </Box>
          </Box>
        }
        buildInfo={`v${__APP_VERSION__} · ${__APP_COMMIT__}`}
        width="wide"
        homeHref="#/scout"
        nav={[
          { href: '#/scout', label: <NavLabel>{t('scout')}</NavLabel>, icon: <LuClipboardList />, active: route === '/scout' },
          ...(SEASON.pit?.length ? [{ href: '#/pit', label: <NavLabel>{t('tabPit')}</NavLabel>, icon: <LuWrench />, active: route === '/pit' }] : []),
          { href: '#/snapshot', label: <NavLabel>{t('tabSnapshot')}</NavLabel>, icon: <LuSmartphone />, active: route === '/snapshot' },
          { href: '#/hub/scan', label: <NavLabel>{t('tabScan')}</NavLabel>, icon: <LuScanLine />, active: route === '/hub/scan' },
          { href: '#/hub/matches', label: <NavLabel>{t('tabMatches')}</NavLabel>, icon: <LuSwords />, active: route === '/hub/matches' },
          { href: '#/hub/teams', label: <NavLabel>{t('tabTeams')}</NavLabel>, icon: <LuChartColumn />, active: route === '/hub/teams' || route === '/hub/team' },
          { href: '#/hub/picklist', label: <NavLabel>{t('tabPicklist')}</NavLabel>, icon: <LuListOrdered />, active: route === '/hub/picklist' },
          {
            label: <NavLabel>{t('tabStrategy')}</NavLabel>,
            icon: <LuLightbulb />,
            items: [
              { href: '#/hub/partners', label: <NavLabel>{t('tabPartners')}</NavLabel>, icon: <LuHandshake />, active: route === '/hub/partners' },
              { href: '#/hub/tags', label: <NavLabel>{t('tabTags')}</NavLabel>, icon: <LuTags />, active: route === '/hub/tags' },
              { href: '#/hub/rankings', label: <NavLabel>{t('tabRankings')}</NavLabel>, icon: <LuTrophy />, active: route === '/hub/rankings' },
            ],
          },
          {
            label: <NavLabel>{t('tabManage')}</NavLabel>,
            icon: <LuSettings />,
            items: [
              { href: '#/hub/check', label: <NavLabel>{t('tabCheck')}</NavLabel>, icon: <LuClipboardCheck />, active: route === '/hub/check' },
              { href: '#/hub/rotation', label: <NavLabel>{t('tabRotation')}</NavLabel>, icon: <LuUsers />, active: route === '/hub/rotation' },
              { href: '#/hub/event', label: <NavLabel>{t('tabEvent')}</NavLabel>, icon: <LuCalendarDays />, active: route === '/hub/event' },
              { href: '#/hub/data', label: <NavLabel>{t('tabData')}</NavLabel>, icon: <LuDatabase />, active: route === '/hub/data' },
              { href: '#/settings', label: <NavLabel>{t('tabSettings')}</NavLabel>, icon: <LuSlidersHorizontal />, active: route === '/settings' },
            ],
          },
          { href: '#/guide', label: <NavLabel>{t('tabGuide')}</NavLabel>, icon: <LuGraduationCap />, active: route === '/guide' },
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
