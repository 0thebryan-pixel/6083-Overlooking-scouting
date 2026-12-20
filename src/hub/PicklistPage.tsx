// Front-end: hub "Pick list" page. Weighted ranking of teams (weights from the season config,
// editable here), a manual order by drag or arrows, named divider rows for tiers ("2nd pick"),
// a do-not-pick list with Send back, and Lock order before alliance selection. In Alliance
// selection mode each team gets a checkbox (picked teams turn red and struck through) and a Change
// column showing how far it moved since the lock. Saved on the hub.
import { HubSkeleton, useTiltReorder, vtName } from '../shared/motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Box, Button, Card, Checkbox, Collapsible, Field, HStack, IconButton, Input, Menu, NumberInput, Portal, SegmentGroup, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { EmptyState, TitleBar } from '@team6083/ui'
import { LuArrowDown, LuArrowUp, LuChevronDown, LuChevronRight, LuEllipsis, LuGripVertical, LuListOrdered, LuLock, LuLockOpen, LuPlus, LuRotateCcw, LuUndo2, LuX } from 'react-icons/lu'
import { changeSinceLock, mergeWithDividers, moveItem, rankTeams, type PickRow } from '../core/picklist'
import type { Season } from '../core/season'
import { statColumns, teamStats } from '../core/stats'
import { useLang } from '../i18n/LangContext'
import { loadPicklist, savePicklist, type StoredPicklist } from './storage'
import { useHubData } from './useHubData'

export function PicklistPage({ season }: { season: Season }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [state, setState] = useState<StoredPicklist>()
  const [mode, setMode] = useState<'rank' | 'select'>('rank')
  const [dividerName, setDividerName] = useState('')
  const [dnpOpen, setDnpOpen] = useState(false)

  useEffect(() => {
    void loadPicklist().then((p) => setState(p ?? { weights: { ...season.pickWeights }, order: [], picked: [], dnp: [] }))
  }, [season])

  const update = (next: StoredPicklist) => {
    setState(next)
    void savePicklist(next)
  }

  const stats = useMemo(() => (records ? teamStats(records, season) : []), [records, season])
  const ranked = useMemo(() => (state ? rankTeams(stats, state.weights) : []), [stats, state])
  const scores = new Map(ranked.map((r) => [r.team, r.score]))
  const rows = state ? mergeWithDividers(state.order, ranked.map((r) => r.team)) : []
  const order = rows.filter((r): r is number => typeof r === 'number')
  const names = new Map(event?.teams.map((tm) => [tm.number, tm.name]) ?? [])
  const labels = new Map<string, string>([
    ...statColumns(season).map((c): [string, string] => [c.key, c.label]),
    ...season.tags.map((tag): [string, string] => [`tag.${tag.id}`, tag.label]),
  ])

  // Drag to reorder (mouse or touch) with tilt; moveRef is filled in below, after the early return.
  const moveRef = useRef<(item: PickRow, i: number) => void>(() => {})
  const reorder = useTiltReorder<PickRow>((item, i) => moveRef.current(item, i))

  if (loading || !state) return <HubSkeleton />

  const setOrder = (next: PickRow[]) => update({ ...state, order: next })
  const visible = rows.filter((r) => typeof r === 'string' || !state.dnp.includes(r))
  const dnpTeams = order.filter((tm) => state.dnp.includes(tm))
  const change = state.locked ? changeSinceLock(order.filter((tm) => !state.dnp.includes(tm)), state.locked.filter((tm) => !state.dnp.includes(tm))) : new Map<number, number>()
  /** Moves a row to where the visible row at index i sits (hidden DNP rows keep their place). */
  const moveTo = (item: PickRow, i: number) => {
    const target = visible[Math.max(0, Math.min(i, visible.length - 1))]
    setOrder(moveItem(rows, item, rows.indexOf(target)))
  }
  moveRef.current = moveTo
  const addDivider = () => {
    const name = dividerName.trim()
    if (!name || rows.includes(name)) return
    // New dividers go to the top, where they're easy to see and drag down.
    setOrder([name, ...rows])
    setDividerName('')
  }
  const selecting = mode === 'select'
  const toggle = (list: 'picked' | 'dnp', team: number) =>
    update({ ...state, [list]: state[list].includes(team) ? state[list].filter((x) => x !== team) : [...state[list], team] })

  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('picklistTitle')}
        after={<Badge>{order.length}</Badge>}
        end={
          <HStack gap="2">
            <Button size="sm" variant="outline" px={{ base: '0', sm: '3.5' }} aria-label={t('resetOrder')} onClick={() => setOrder(rows.filter((r) => typeof r === 'string'))}>
              <LuListOrdered />
              <Box as="span" hideBelow="sm">
                {t('resetOrder')}
              </Box>
            </Button>
            <Button
              size="sm"
              variant={state.locked ? 'solid' : 'outline'}
              aria-label={state.locked ? t('unlockOrder') : t('lockOrder')}
              onClick={() => update({ ...state, locked: state.locked ? undefined : order })}
            >
              {state.locked ? <LuLock /> : <LuLockOpen />}
              <Box as="span" hideBelow="sm">
                {state.locked ? t('unlockOrder') : t('lockOrder')}
              </Box>
            </Button>
          </HStack>
        }
      />
      <Card.Root size="sm">
        <Card.Header>
          <TitleBar
            level={2}
            size="md"
            title={t('weights')}
            end={
              <IconButton size="xs" variant="ghost" aria-label={t('resetWeights')} onClick={() => update({ ...state, weights: { ...season.pickWeights } })}>
                <LuRotateCcw />
              </IconButton>
            }
          />
        </Card.Header>
        <Card.Body>
          <SimpleGrid columns={{ base: 2, md: 3 }} gap="3">
            {Object.keys(season.pickWeights).map((key) => (
              <Field.Root key={key}>
                <Field.Label>{labels.get(key) ?? key}</Field.Label>
                <NumberInput.Root
                  size="sm"
                  step={0.5}
                  value={String(state.weights[key] ?? 0)}
                  onValueChange={(e) =>
                    !Number.isNaN(e.valueAsNumber) && update({ ...state, weights: { ...state.weights, [key]: e.valueAsNumber } })
                  }
                >
                  <NumberInput.Control />
                  <NumberInput.Input />
                </NumberInput.Root>
              </Field.Root>
            ))}
          </SimpleGrid>
        </Card.Body>
      </Card.Root>
      {order.length === 0 ? (
        <EmptyState icon={<LuListOrdered />} title={t('noData')} description={t('noDataHint')} />
      ) : (
        <Stack gap="2">
          <HStack justify="space-between" wrap="wrap" gap="3">
            <SegmentGroup.Root value={mode} onValueChange={(e) => setMode(e.value as 'rank' | 'select')} size="sm">
              <SegmentGroup.Indicator />
              <SegmentGroup.Items items={[{ value: 'rank', label: t('rankMode') }, { value: 'select', label: t('allianceSelection') }]} />
            </SegmentGroup.Root>
            {!selecting && (
              <HStack gap="2">
                <Input size="sm" w="40" aria-label={t('dividerName')} placeholder={t('dividerName')} value={dividerName} onChange={(e) => setDividerName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addDivider()} />
                <Button size="sm" variant="outline" aria-label={t('addDivider')} onClick={addDivider} disabled={!dividerName.trim()}>
                  <LuPlus /> {t('addDivider')}
                </Button>
              </HStack>
            )}
          </HStack>
          <Text color="fg.muted" fontSize="sm">
            {selecting ? (state.locked ? t('selectionHint') : t('selectionNoLock')) : t('dragHint')}
          </Text>
          {selecting && (
            <HStack px="2" gap="2" fontSize="xs" color="fg.muted" fontWeight="semibold">
              <Box w="5" />
              <Text w="6" textAlign="end">#</Text>
              <Text flex="1">{t('team')}</Text>
              <Text w="14" textAlign="end">{t('changeCol')}</Text>
              <Text w="14" textAlign="end">{t('pickScore')}</Text>
            </HStack>
          )}
          <Stack gap="2" ref={reorder.listRef}>
          {(() => {
            let n = 0
            return visible.map((row, i) => {
              const drag = { ...reorder.rowProps(i), style: { viewTransitionName: vtName('pick', row) } }
              const grip = reorder.handleProps(row, i)
              if (typeof row === 'string')
                return (
                  <HStack key={`d-${row}`} data-testid={`divider-${row}`} {...drag} gap="2" px="2" py="1.5" bg="bg.emphasized" rounded="md" mt="2">
                    {!selecting && (
                      <Box color="fg.muted" p="1" m="-1" {...grip} aria-hidden>
                        <LuGripVertical />
                      </Box>
                    )}
                    <Text flex="1" fontWeight="bold" textAlign="center">
                      {row}
                    </Text>
                    {!selecting && (
                      <>
                        <IconButton size="xs" variant="ghost" aria-label={`${t('moveUp')} ${row}`} disabled={i === 0} onClick={() => moveTo(row, i - 1)}>
                          <LuArrowUp />
                        </IconButton>
                        <IconButton size="xs" variant="ghost" aria-label={`${t('moveDown')} ${row}`} disabled={i === visible.length - 1} onClick={() => moveTo(row, i + 1)}>
                          <LuArrowDown />
                        </IconButton>
                        <IconButton size="xs" variant="ghost" aria-label={`${t('remove')} ${row}`} onClick={() => setOrder(rows.filter((r) => r !== row))}>
                          <LuX />
                        </IconButton>
                      </>
                    )}
                  </HStack>
                )
              const team = row
              n += 1
              const picked = state.picked.includes(team)
              const moved = change.get(team) ?? 0
              return (
                <HStack
                  key={team}
                  data-testid={`pick-${team}`}
                  {...drag}
                  gap="2"
                  px="2"
                  py="1.5"
                  borderWidth="1px"
                  borderColor={selecting && picked ? 'red.solid' : 'border.muted'}
                  rounded="md"
                  bg={selecting && picked ? 'red.subtle' : 'bg'}
                  opacity={!selecting && picked ? 0.5 : 1}
                >
                  {selecting ? (
                    <Checkbox.Root checked={picked} onCheckedChange={() => toggle('picked', team)} colorPalette="red" aria-label={`${t('picked')} ${team}`}>
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                    </Checkbox.Root>
                  ) : (
                    <Box color="fg.muted" p="1" m="-1" {...grip} aria-hidden>
                      <LuGripVertical />
                    </Box>
                  )}
                  <Text w="6" color="fg.muted" fontVariantNumeric="tabular-nums" textAlign="end">
                    {n}
                  </Text>
                  <Stack gap="0" flex="1" minW="0">
                    <Text fontWeight="medium" fontVariantNumeric="tabular-nums" textDecoration={picked ? 'line-through' : undefined}>
                      {team}
                    </Text>
                    {names.get(team) ? (
                      <Text color="fg.muted" fontSize="xs" truncate>
                        {names.get(team)}
                      </Text>
                    ) : null}
                  </Stack>
                  {!selecting && picked && <Badge>{t('picked')}</Badge>}
                  {selecting && (
                    <Text w="14" textAlign="end" fontVariantNumeric="tabular-nums" color={moved > 0 ? 'green.fg' : moved < 0 ? 'red.fg' : 'fg.muted'}>
                      {moved > 0 ? `+${moved}` : moved < 0 ? moved : '–'}
                    </Text>
                  )}
                  <Text fontVariantNumeric="tabular-nums" w="14" textAlign="end">
                    {scores.get(team)}
                  </Text>
                  {!selecting && (
                    <>
                      <IconButton size="xs" variant="ghost" aria-label={`${t('moveUp')} ${team}`} disabled={i === 0} onClick={() => moveTo(team, i - 1)}>
                        <LuArrowUp />
                      </IconButton>
                      <IconButton size="xs" variant="ghost" aria-label={`${t('moveDown')} ${team}`} disabled={i === visible.length - 1} onClick={() => moveTo(team, i + 1)}>
                        <LuArrowDown />
                      </IconButton>
                    </>
                  )}
                  <Menu.Root>
                    <Menu.Trigger asChild>
                      <IconButton size="xs" variant="ghost" aria-label={`⋯ ${team}`}>
                        <LuEllipsis />
                      </IconButton>
                    </Menu.Trigger>
                    <Portal>
                      <Menu.Positioner>
                        <Menu.Content>
                          <Menu.Item value="picked" onSelect={() => toggle('picked', team)}>
                            {picked ? t('unmarkPicked') : t('markPicked')}
                          </Menu.Item>
                          <Menu.Item value="dnp" color="fg.error" onSelect={() => toggle('dnp', team)}>
                            {t('markDnp')}
                          </Menu.Item>
                        </Menu.Content>
                      </Menu.Positioner>
                    </Portal>
                  </Menu.Root>
                </HStack>
              )
            })
          })()}
          </Stack>
          <Collapsible.Root open={dnpOpen} onOpenChange={(e) => setDnpOpen(e.open)} mt="4">
            <Collapsible.Trigger asChild>
              <Button variant="subtle" colorPalette="red" w="full" justifyContent="space-between">
                <HStack gap="2">
                  {dnpOpen ? <LuChevronDown /> : <LuChevronRight />}
                  {t('dnpList')}
                </HStack>
                <Badge colorPalette="red" variant="solid">
                  {dnpTeams.length}
                </Badge>
              </Button>
            </Collapsible.Trigger>
            <Collapsible.Content>
              <Stack gap="1" pt="2">
                {dnpTeams.length === 0 && (
                  <Text color="fg.muted" fontSize="sm" px="2">
                    {t('dnpEmpty')}
                  </Text>
                )}
                {dnpTeams.map((team) => (
                  <HStack key={team} gap="2" px="2" py="1.5" borderWidth="1px" borderColor="border.muted" rounded="md">
                    <Text flex="1" fontWeight="medium" fontVariantNumeric="tabular-nums">
                      {team}
                      {names.get(team) ? (
                        <Text as="span" color="fg.muted" fontSize="xs" ms="2">
                          {names.get(team)}
                        </Text>
                      ) : null}
                    </Text>
                    <Button size="xs" variant="outline" aria-label={`${t('sendBack')} ${team}`} onClick={() => toggle('dnp', team)}>
                      <LuUndo2 /> {t('sendBack')}
                    </Button>
                  </HStack>
                ))}
              </Stack>
            </Collapsible.Content>
          </Collapsible.Root>
        </Stack>
      )}
    </Stack>
  )
}
