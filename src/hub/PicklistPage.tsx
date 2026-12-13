// Front-end: hub "Pick list" page. Weighted ranking of teams (weights from the season config,
// editable here), a manual order by drag or arrows, and picked / do-not-pick marks. Saved on the hub.
import { useEffect, useMemo, useState } from 'react'
import { Badge, Box, Button, Card, Field, HStack, IconButton, Menu, NumberInput, Portal, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { EmptyState, TitleBar } from '@team6083/ui'
import { LuArrowDown, LuArrowUp, LuEllipsis, LuGripVertical, LuListOrdered, LuRotateCcw } from 'react-icons/lu'
import { mergeOrder, moveTeam, rankTeams } from '../core/picklist'
import type { Season } from '../core/season'
import { statColumns, teamStats } from '../core/stats'
import { useLang } from '../i18n/LangContext'
import { loadPicklist, savePicklist, type StoredPicklist } from './storage'
import { useHubData } from './useHubData'

export function PicklistPage({ season }: { season: Season }) {
  const { t } = useLang()
  const { records, event, loading } = useHubData()
  const [state, setState] = useState<StoredPicklist>()
  const [dragging, setDragging] = useState<number>()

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
  const order = state ? mergeOrder(state.order, ranked.map((r) => r.team)) : []
  const names = new Map(event?.teams.map((tm) => [tm.number, tm.name]) ?? [])
  const labels = new Map<string, string>([
    ...statColumns(season).map((c): [string, string] => [c.key, c.label]),
    ...season.tags.map((tag): [string, string] => [`tag.${tag.id}`, tag.label]),
  ])

  if (loading || !state) return null

  const setOrder = (next: number[]) => update({ ...state, order: next })
  const toggle = (list: 'picked' | 'dnp', team: number) =>
    update({ ...state, [list]: state[list].includes(team) ? state[list].filter((x) => x !== team) : [...state[list], team] })

  return (
    <Stack gap="6">
      <TitleBar
        level={1}
        title={t('picklistTitle')}
        after={<Badge>{order.length}</Badge>}
        end={
          <Button size="sm" variant="outline" px={{ base: '0', sm: '3.5' }} aria-label={t('resetOrder')} onClick={() => setOrder([])}>
            <LuListOrdered />
            <Box as="span" hideBelow="sm">
              {t('resetOrder')}
            </Box>
          </Button>
        }
      />
      <Card.Root size="sm">
        <Card.Header>
          <TitleBar
            level={3}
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
        <Stack gap="1">
          <Text color="fg.muted" fontSize="sm">
            {t('dragHint')}
          </Text>
          {order.map((team, i) => {
            const picked = state.picked.includes(team)
            const dnp = state.dnp.includes(team)
            return (
              <HStack
                key={team}
                data-testid={`pick-${team}`}
                draggable
                onDragStart={() => setDragging(team)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dragging !== undefined && setOrder(moveTeam(order, dragging, i))}
                gap="2"
                px="2"
                py="1.5"
                borderWidth="1px"
                borderColor="border.muted"
                rounded="md"
                bg={dragging === team ? 'bg.muted' : undefined}
                opacity={picked ? 0.5 : 1}
              >
                <Box color="fg.muted" cursor="grab">
                  <LuGripVertical />
                </Box>
                <Text w="6" color="fg.muted" fontVariantNumeric="tabular-nums" textAlign="end">
                  {i + 1}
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
                {picked && <Badge>{t('picked')}</Badge>}
                {dnp && <Badge colorPalette="red">{t('dnp')}</Badge>}
                <Text fontVariantNumeric="tabular-nums" w="14" textAlign="end">
                  {scores.get(team)}
                </Text>
                <IconButton size="xs" variant="ghost" aria-label={`${t('moveUp')} ${team}`} disabled={i === 0} onClick={() => setOrder(moveTeam(order, team, i - 1))}>
                  <LuArrowUp />
                </IconButton>
                <IconButton
                  size="xs"
                  variant="ghost"
                  aria-label={`${t('moveDown')} ${team}`}
                  disabled={i === order.length - 1}
                  onClick={() => setOrder(moveTeam(order, team, i + 1))}
                >
                  <LuArrowDown />
                </IconButton>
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
                          {dnp ? t('unmarkDnp') : t('markDnp')}
                        </Menu.Item>
                      </Menu.Content>
                    </Menu.Positioner>
                  </Portal>
                </Menu.Root>
              </HStack>
            )
          })}
        </Stack>
      )}
    </Stack>
  )
}
