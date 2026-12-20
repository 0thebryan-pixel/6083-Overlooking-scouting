// Front-end: which page each route shows. Used by the app shell and by the guide's demo stage,
// so a demo plays the very same page the user sees.
import { PageColumn } from '@team6083/ui'
import { EVENT_KEY, ROSTER, SEASON, SHIFT_LENGTH, TEAM_NUMBER } from './config/team'
import { EventPanel } from './hub/EventPanel'
import { HubApp } from './hub/HubApp'
import { CheckPage } from './hub/CheckPage'
import { DataPage } from './hub/DataPage'
import { MatchesPage } from './hub/MatchesPage'
import { PicklistPage } from './hub/PicklistPage'
import { RotationPage } from './hub/RotationPage'
import { TeamsPage } from './hub/TeamsPage'
import { ScoutApp } from './scout/ScoutApp'
import { PitPage } from './scout/PitPage'
import { SnapshotPage } from './SnapshotPage'
import type { Route } from './useHashRoute'
import { TeamPage } from './hub/TeamPage'
import { TagsPage } from './hub/TagsPage'
import { PartnersPage } from './hub/PartnersPage'
import { RankingsPage } from './hub/RankingsPage'
import { clearRoster, saveRoster } from './settings/roster'
import { SettingsPage } from './settings/SettingsPage'

interface Props {
  route: Route
  params: URLSearchParams
  roster: string[]
  setRoster: (roster: string[]) => void
}

export function RoutePage({ route, params, roster, setRoster }: Props) {
  return (
    <>
          {route === '/scout' && (
            <PageColumn>
              <ScoutApp season={SEASON} roster={roster} eventKey={EVENT_KEY} />
            </PageColumn>
          )}
          {route === '/pit' && (
            <PageColumn>
              <PitPage season={SEASON} roster={roster} eventKey={EVENT_KEY} />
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
    </>
  )
}
