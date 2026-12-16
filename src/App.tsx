// Front-end: top-level app shell built on the team UI library (@team6083/ui AppShell).
// Pages: Scout (phones); Scan, Matches, Teams, Pick list, Strategy and Manage groups (hub laptop), Settings (scout roster). Language lives in the account menu.
import { useState } from 'react'
import { AccountMenu, AppShell, LanguageMenu, PageColumn, Toaster, UiProvider } from '@team6083/ui'
import { LuCalendarDays, LuChartColumn, LuClipboardCheck, LuClipboardList, LuDatabase, LuListOrdered, LuSettings, LuSmartphone, LuSwords, LuScanLine, LuUsers, LuLightbulb, LuTags, LuHandshake, LuTrophy, LuSlidersHorizontal } from 'react-icons/lu'
import { EVENT_KEY, ROSTER, SEASON, SHIFT_LENGTH, TEAM_NUMBER } from './config/team'
import { EventPanel } from './hub/EventPanel'
import { HubApp } from './hub/HubApp'
import { CheckPage } from './hub/CheckPage'
import { DataPage } from './hub/DataPage'
import { MatchesPage } from './hub/MatchesPage'
import { PicklistPage } from './hub/PicklistPage'
import { RotationPage } from './hub/RotationPage'
import { TeamsPage } from './hub/TeamsPage'
import type { Lang } from './i18n/i18n'
import { LangProvider, useLang } from './i18n/LangContext'
import { ScoutApp } from './scout/ScoutApp'
import { SnapshotPage } from './SnapshotPage'
import { useHashLocation } from './useHashRoute'
import { TeamPage } from './hub/TeamPage'
import { TagsPage } from './hub/TagsPage'
import { PartnersPage } from './hub/PartnersPage'
import { RankingsPage } from './hub/RankingsPage'
import { clearRoster, loadRoster, saveRoster } from './settings/roster'
import { SettingsPage } from './settings/SettingsPage'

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
        ]}
        account={
          <AccountMenu name="FRC 6083" detail={t('thisDevice')}>
            <LanguageMenu languages={LANGUAGES} value={lang} onChange={(v) => setLang(v as Lang)} />
          </AccountMenu>
        }
      >
        {route === '/scout' && (
          <PageColumn>
            <ScoutApp season={SEASON} roster={roster} eventKey={EVENT_KEY} />
          </PageColumn>
        )}
        {route === '/settings' && (
          <PageColumn>
            <SettingsPage
              roster={roster}
              defaultRoster={ROSTER}
              onSave={(next) => (saveRoster(next), setRoster(next))}
              onReset={() => (clearRoster(), setRoster(ROSTER))}
            />
          </PageColumn>
        )}
        {route === '/snapshot' && (
          <PageColumn>
            <SnapshotPage season={SEASON} ourTeam={TEAM_NUMBER} />
          </PageColumn>
        )}
        {route === '/hub/scan' && (
          <PageColumn>
            <HubApp season={SEASON} />
          </PageColumn>
        )}
        {route === '/hub/matches' && (
          <PageColumn>
            <MatchesPage key={params.get('m') ?? ''} season={SEASON} ourTeam={TEAM_NUMBER} initialMatch={params.get('m') ? Number(params.get('m')) : undefined} />
          </PageColumn>
        )}
        {route === '/hub/teams' && <TeamsPage season={SEASON} ourTeam={TEAM_NUMBER} />}
        {route === '/hub/partners' && (
          <PageColumn>
            <PartnersPage season={SEASON} ourTeam={TEAM_NUMBER} />
          </PageColumn>
        )}
        {route === '/hub/rankings' && (
          <PageColumn>
            <RankingsPage season={SEASON} ourTeam={TEAM_NUMBER} />
          </PageColumn>
        )}
        {route === '/hub/tags' && (
          <PageColumn>
            <TagsPage season={SEASON} />
          </PageColumn>
        )}
        {route === '/hub/team' && (
          <PageColumn>
            <TeamPage season={SEASON} team={Number(params.get('n') ?? TEAM_NUMBER)} />
          </PageColumn>
        )}
        {route === '/hub/picklist' && (
          <PageColumn>
            <PicklistPage season={SEASON} />
          </PageColumn>
        )}
        {route === '/hub/check' && (
          <PageColumn>
            <CheckPage season={SEASON} />
          </PageColumn>
        )}
        {route === '/hub/rotation' && <RotationPage roster={roster} shiftLength={SHIFT_LENGTH} />}
        {route === '/hub/data' && (
          <PageColumn>
            <DataPage season={SEASON} roster={roster} />
          </PageColumn>
        )}
        {route === '/hub/event' && (
          <PageColumn>
            <EventPanel defaultEventKey={EVENT_KEY} />
          </PageColumn>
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
