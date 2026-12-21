// Front-end: hub Tags page, modelled on the whitepaper's Tags screens. A collapsible "Filter and
// search" panel (search box, tag-chip filter box with an & / or switch, sort-by-tag row, Clear
// options / Done), then one card per team with category boxes of coloured count chips
// (level 1-4 = red / orange / yellow / green). Tapping a chip lists the matches it came from.
// Each team shows its pick list place, and a menu moves it on the pick list or marks do-not-pick.
import { Glide, HubSkeleton, vtName, withViewTransition } from '../shared/motion'
import { useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Button,
  CloseButton,
  createListCollection,
  Dialog,
  Heading,
  HStack,
  IconButton,
  Input,
  Menu,
  InputGroup,
  Portal,
  Select,
  Stack,
  Text,
  Wrap,
} from '@chakra-ui/react'
import { EmptyState } from '@team6083/ui'
import { LuArrowDownToLine, LuArrowUpToLine, LuBan, LuCheck, LuChevronDown, LuChevronUp, LuCornerDownRight, LuListFilter, LuListOrdered, LuPlus, LuSearch, LuTags, LuUndo2, LuX } from 'react-icons/lu'
import type { Season } from '../core/season'
import { countFor, filterTeams, sortByTag, tagCounts, type TagCount, type TagFilter } from '../core/tags'
import { useLang } from '../i18n/LangContext'
import { chipRows, TagChip, TeamLink, tagPalette } from './parts'
import { useHubData } from './useHubData'
import { usePicklist } from './usePicklist'

const LEVELS = [1, 2, 3, 4]
const filterKey = (f: TagFilter) => `${f.tag}:${f.level ?? ''}`

export function TagsPage({ season }: { season: Season }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [open, setOpen] = useState(true)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<TagFilter[]>([])
  const [mode, setMode] = useState<'and' | 'or'>('and')
  const [sortTag, setSortTag] = useState<string>()
  const [sortLevel, setSortLevel] = useState<number>()
  const [picker, setPicker] = useState(false)
  const [shown, setShown] = useState<string>()
  const [collapsed, setCollapsed] = useState<number[]>([])
  const pick = usePicklist(records, season)
  const counts = useMemo(() => (records ? tagCounts(records, season) : new Map<number, TagCount[]>()), [records, season])

  if (loading) return <HubSkeleton />
  const names = new Map(event?.teams.map((tm) => [tm.number, tm.name]) ?? [])
  const def = (id: string) => season.tags.find((tg) => tg.id === id)
  const chipText = (f: TagFilter) => `${def(f.tag)?.label ?? f.tag}${f.level ? ` (${f.level})` : ''}`
  const categories = [...new Set(season.tags.map((tg) => tg.category ?? 'Other'))]
  const activeCount = filters.length + (search ? 1 : 0) + (sortTag ? 1 : 0)

  let teams = filterTeams(counts, filters, mode)
  if (search.trim()) {
    const q = search.trim().toLowerCase()
    teams = teams.filter((tm) => String(tm).includes(q) || (names.get(tm) ?? '').toLowerCase().includes(q))
  }
  if (sortTag) teams = sortByTag(teams, counts, { tag: sortTag, level: sortLevel })

  const toggleFilter = (f: TagFilter) =>
    withViewTransition(() =>
      setFilters(filters.some((x) => filterKey(x) === filterKey(f)) ? filters.filter((x) => filterKey(x) !== filterKey(f)) : [...filters, f]),
    )
  const sortItems = createListCollection({ items: season.tags.map((tg) => ({ label: tg.label, value: tg.id })) })
  const sortDef = sortTag ? def(sortTag) : undefined
  const cycleLevel = () => {
    if (sortDef?.kind !== 'level') return
    const i = sortLevel === undefined ? 0 : LEVELS.indexOf(sortLevel) + 1
    setSortLevel(i >= LEVELS.length ? undefined : LEVELS[i])
  }

  return (
    <Stack gap="4">
      {/* The page has no visible title (the filter box is the top); screen readers still get one. */}
      <Heading as="h1" srOnly>
        {t('tabTags')}
      </Heading>
      <HStack as="button" onClick={() => setOpen(!open)} justify="space-between" w="full" py="2" aria-expanded={open}>
        <HStack gap="3">
          <LuListFilter />
          <Text fontSize="lg">{t('filterAndSearch')}</Text>
          {activeCount > 0 && (
            <Badge colorPalette="red" variant="solid" rounded="full">
              {activeCount}
            </Badge>
          )}
        </HStack>
        {open ? <LuChevronUp /> : <LuChevronDown />}
      </HStack>

      {open && (
        <Stack gap="3">
          <InputGroup startElement={<LuSearch />}>
            <Input size="lg" placeholder={t('search')} aria-label={t('search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </InputGroup>
          {/* Tag filter box: chips with a coloured dot, + Add tag(s), and the & / or switch. */}
          <HStack borderWidth="2px" rounded="l2" p="3" align="start" gap="3">
            <Box pt="1.5" color="fg.muted">
              <LuListFilter />
            </Box>
            <Wrap gap="2" flex="1">
              {filters.map((f) => (
                <TagChip
                  key={filterKey(f)}
                  dot
                  palette={tagPalette(def(f.tag), f.level)}
                  end={
                    <Box as="button" aria-label={`${t('remove')} ${chipText(f)}`} onClick={() => toggleFilter(f)}>
                      <LuX />
                    </Box>
                  }
                >
                  {chipText(f)}
                </TagChip>
              ))}
              <Button size="sm" variant="outline" onClick={() => setPicker(true)}>
                <LuPlus /> {t('addTags')}
              </Button>
            </Wrap>
            <Button
              rounded="full"
              variant="outline"
              size="md"
              minW="14"
              aria-label={mode === 'and' ? t('matchAll') : t('matchAny')}
              title={mode === 'and' ? t('matchAll') : t('matchAny')}
              onClick={() => withViewTransition(() => setMode(mode === 'and' ? 'or' : 'and'))}
            >
              {mode === 'and' ? '&' : 'or'}
            </Button>
          </HStack>
          {/* Sort box: pick a tag, then All or one level. */}
          <HStack borderWidth="2px" rounded="l2" p="3" gap="3">
            <Box color="fg.muted">
              <LuListFilter />
            </Box>
            <Select.Root
              collection={sortItems}
              size="sm"
              flex="1"
              value={sortTag ? [sortTag] : []}
              onValueChange={(e) => withViewTransition(() => (setSortTag(e.value[0]), setSortLevel(undefined)))}
            >
              <Select.HiddenSelect />
              <Select.Control>
                <Select.Trigger aria-label={t('sortBy')}>
                  <Select.ValueText placeholder={`+ ${t('selectTag')}`} />
                </Select.Trigger>
                <Select.IndicatorGroup>
                  <Select.Indicator />
                </Select.IndicatorGroup>
              </Select.Control>
              <Portal>
                <Select.Positioner>
                  <Select.Content>
                    {sortItems.items.map((item) => (
                      <Select.Item key={item.value} item={item}>
                        {item.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select.Positioner>
              </Portal>
            </Select.Root>
            <Button rounded="full" variant="outline" minW="14" disabled={sortDef?.kind !== 'level'} onClick={cycleLevel} aria-label={t('levelN', { n: sortLevel ?? '-' })}>
              {sortLevel ?? t('allLevels')}
            </Button>
          </HStack>
          <HStack justify="end" gap="3">
            <Button
              rounded="full"
              variant="outline"
              onClick={() => withViewTransition(() => (setFilters([]), setSearch(''), setSortTag(undefined), setSortLevel(undefined), setMode('and')))}
            >
              <LuX /> {t('clearOptions')}
            </Button>
            <Button rounded="full" variant="outline" onClick={() => setOpen(false)}>
              <LuCheck /> {t('done')}
            </Button>
          </HStack>
        </Stack>
      )}

      {teams.length === 0 ? (
        <EmptyState icon={<LuTags />} title={counts.size === 0 ? t('noData') : t('noTeamsMatch')} />
      ) : (
        teams.map((team) => {
          const list = counts.get(team) ?? []
          const isCollapsed = collapsed.includes(team)
          return (
            <Stack key={team} gap="0" borderTopWidth="1px" pt="3" aria-label={`team ${team}`} style={{ viewTransitionName: vtName('tag-team', team) }}>
              <HStack justify="space-between" align="start">
                {/* minW 0 + wrapping anywhere: a long team name with no spaces stays inside the page. */}
                <Stack gap="0" minW="0">
                  <Heading size="3xl" fontWeight="normal">
                    <TeamLink team={team} />
                  </Heading>
                  {names.get(team) && <Text overflowWrap="anywhere">{names.get(team)}</Text>}
                </Stack>
                <HStack>
                  {sortTag && <Badge size="lg">{countFor(list, { tag: sortTag, level: sortLevel })}</Badge>}
                  {pick.ready && <PickMenu team={team} pick={pick} />}
                  <IconButton
                    variant="ghost"
                    aria-label={String(team)}
                    onClick={() => setCollapsed(isCollapsed ? collapsed.filter((x) => x !== team) : [...collapsed, team])}
                  >
                    {isCollapsed ? <LuChevronDown /> : <LuChevronUp />}
                  </IconButton>
                </HStack>
              </HStack>
              <Glide open={!isCollapsed}>
                <Stack gap="3" pt="3">
                {categories.map((cat) => {
                  const chips = list.filter((c) => (def(c.tag)?.category ?? 'Other') === cat)
                  if (chips.length === 0) return null
                  const open = chips.find((c) => `${team}:${filterKey(c)}` === shown)
                  return (
                    <Box key={cat} bg="bg.muted" rounded="l3" p="3">
                      <Text fontSize="lg" mb="2">
                        {cat}
                      </Text>
                      <Stack gap="2">
                        {chipRows(chips, season.tags).map((row) => (
                          <Wrap key={filterKey(row[0])} gap="2">
                            {row.map((c) => {
                              const key = `${team}:${filterKey(c)}`
                              return (
                                <TagChip
                                  key={key}
                                  palette={tagPalette(def(c.tag), c.level)}
                                  label={`${chipText(c)}: ${c.count}`}
                                  onClick={() => setShown(shown === key ? undefined : key)}
                                >
                                  {chipText(c)}: {c.count}
                                </TagChip>
                              )
                            })}
                          </Wrap>
                        ))}
                      </Stack>
                      {open && (
                        <Text mt="2" color="fg.muted" fontSize="sm">
                          {t('tagMatches', { tag: chipText(open), list: open.matches.join(', ') })}
                        </Text>
                      )}
                    </Box>
                  )
                })}
                </Stack>
              </Glide>
            </Stack>
          )
        })
      )}

      <Dialog.Root open={picker} onOpenChange={(e) => setPicker(e.open)} size="md" scrollBehavior="inside">
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>{t('tagPickerTitle')}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Stack gap="4">
                  {categories.map((cat) => (
                    <Stack key={cat} gap="2">
                      <Text fontWeight="semibold">{cat}</Text>
                      {chipRows(
                        season.tags
                          .filter((tg) => (tg.category ?? 'Other') === cat)
                          .flatMap((tg): TagFilter[] => (tg.kind === 'level' ? LEVELS.map((level) => ({ tag: tg.id, level })) : [{ tag: tg.id }])),
                        season.tags,
                      ).map((row) => (
                      <Wrap key={filterKey(row[0])} gap="2">
                        {row.map((f) => {
                            const on = filters.some((x) => filterKey(x) === filterKey(f))
                            return (
                              <TagChip
                                key={filterKey(f)}
                                dot={!on}
                                palette={tagPalette(def(f.tag), f.level)}
                                label={chipText(f)}
                                onClick={() => toggleFilter(f)}
                                end={on ? <LuCheck /> : undefined}
                              >
                                {chipText(f)}
                              </TagChip>
                            )
                          })}
                      </Wrap>
                      ))}
                    </Stack>
                  ))}
                </Stack>
              </Dialog.Body>
              <Dialog.Footer>
                <Button onClick={() => setPicker(false)}>
                  <LuCheck /> {t('done')}
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </Stack>
  )
}

/** Pick list place badge + menu: move the team on the pick list or mark it do-not-pick. */
function PickMenu({ team, pick }: { team: number; pick: ReturnType<typeof usePicklist> }) {
  const { t } = useLang()
  const place = pick.place(team)
  const dnp = pick.isDnp(team)
  return (
    <Menu.Root lazyMount unmountOnExit>
      <Menu.Trigger asChild>
        <Button size="sm" variant="outline" colorPalette={dnp ? 'red' : undefined} aria-label={t('pickMenuFor', { team })}>
          <LuListOrdered /> {dnp ? t('dnp') : place ? `#${place}` : t('picklistTitle')}
        </Button>
      </Menu.Trigger>
      <Portal>
        <Menu.Positioner>
          <Menu.Content>
            <Menu.Item value="top" onSelect={() => pick.moveTo(team, 'top')}>
              <LuArrowUpToLine /> {t('pickToTop')}
            </Menu.Item>
            {pick.dividers.map((d) => (
              <Menu.Item key={d} value={`below-${d}`} onSelect={() => pick.moveTo(team, { below: d })}>
                <LuCornerDownRight /> {t('pickBelow', { name: d })}
              </Menu.Item>
            ))}
            <Menu.Item value="bottom" onSelect={() => pick.moveTo(team, 'bottom')}>
              <LuArrowDownToLine /> {t('pickToBottom')}
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item value="dnp" color={dnp ? undefined : 'fg.error'} onSelect={() => pick.toggleDnp(team)}>
              {dnp ? <LuUndo2 /> : <LuBan />} {dnp ? t('unmarkDnp') : t('markDnp')}
            </Menu.Item>
          </Menu.Content>
        </Menu.Positioner>
      </Portal>
    </Menu.Root>
  )
}
