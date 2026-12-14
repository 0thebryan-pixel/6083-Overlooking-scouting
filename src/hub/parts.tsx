// Front-end: hub building blocks modelled on the 2026 Citrus Circuits whitepaper screens, built
// on Chakra primitives with theme tokens so dark mode and EN/繁中 keep working:
// grey pill section headers, rank + Avg/Mdn/Max/Min/SD datapoint tables, coloured tag chips
// (level 1-4 = red / yellow / green / purple), and team-number links.
import type { ReactNode } from 'react'
import { Box, Heading, HStack, Link, Table, Text } from '@chakra-ui/react'
import type { TagDef } from '../core/season'
import type { Summary3 } from '../core/stats'
import { teamHref } from '../useHashRoute'

/** Big centred title on a grey pill, like "Misc. Data" / "Totals Data". */
export function SectionHeader({ children }: { children: ReactNode }) {
  return (
    <Box bg="bg.muted" rounded="full" py="2" px="4" textAlign="center">
      <Heading as="h2" size="xl" fontWeight="bold">
        {children}
      </Heading>
    </Box>
  )
}

/** Level colours from the whitepaper: 1 red, 2 yellow, 3 green, 4 purple. */
export const LEVEL_PALETTE: Record<number, string> = { 1: 'red', 2: 'orange', 3: 'yellow', 4: 'green' }

/**
 * Splits tag chips into rows so each row has one colour family: one row per level tag (levels
 * 1-4 in order), then the yes/no tags with one row per colour (highlighted tags apart from plain).
 */
export function chipRows<T extends { tag: string; level?: number }>(items: T[], tags: TagDef[]): T[][] {
  const order = new Map(tags.map((tg, i) => [tg.id, i]))
  const kindOf = (c: T) => tags.find((tg) => tg.id === c.tag)
  const sorted = [...items].sort((a, b) => (order.get(a.tag) ?? 99) - (order.get(b.tag) ?? 99) || (a.level ?? 0) - (b.level ?? 0))
  const rows = new Map<string, T[]>()
  for (const c of sorted) {
    const def = kindOf(c)
    const key = c.level !== undefined || def?.kind === 'level' ? `level:${c.tag}` : `bool:${tagPalette(def)}`
    rows.set(key, [...(rows.get(key) ?? []), c])
  }
  return [...rows.values()]
}

export function tagPalette(def: TagDef | undefined, level?: number): string {
  if (level !== undefined) return LEVEL_PALETTE[level] ?? 'gray'
  return def?.highlight ? 'blue' : 'orange'
}

/** Rounded chip with a coloured fill and border, e.g. "Agility: 7". */
export function TagChip({
  palette,
  children,
  onClick,
  dot,
  end,
  label,
}: {
  palette: string
  children: ReactNode
  onClick?: () => void
  /** Small dot before the text (filter chips) instead of a filled chip. */
  dot?: boolean
  end?: ReactNode
  label?: string
}) {
  return (
    <HStack
      as={onClick ? 'button' : 'span'}
      aria-label={label}
      onClick={onClick}
      colorPalette={palette}
      gap="2"
      px="3"
      py="1"
      rounded="full"
      borderWidth="1px"
      borderColor={dot ? 'transparent' : 'colorPalette.muted'}
      bg="colorPalette.subtle"
      color="colorPalette.fg"
      fontSize="sm"
      fontVariantNumeric="tabular-nums"
      cursor={onClick ? 'pointer' : undefined}
      whiteSpace="nowrap"
      transition="background 0.15s"
      _hover={onClick ? { bg: 'colorPalette.muted' } : undefined}
    >
      <Box w="2" h="2" rounded="full" bg="colorPalette.solid" flexShrink="0" opacity={dot ? 1 : 0.8} />
      {children}
      {end}
    </HStack>
  )
}

export function TeamLink({ team, children }: { team: number; children?: ReactNode }) {
  return (
    <Link href={teamHref(team)} fontVariantNumeric="tabular-nums" fontWeight="medium">
      {children ?? team}
    </Link>
  )
}

export interface DatapointRow {
  key: string
  label: string
  rank?: number
  summary: Summary3
  unit?: string
}

/** Rank | Datapoint | Avg Mdn Max Min SD; clicking a row selects it (opens its chart). */
export function DatapointTable({
  rows,
  selected,
  onSelect,
  labels,
}: {
  rows: DatapointRow[]
  selected?: string
  onSelect?: (key: string) => void
  labels: { datapoint: string; avg: string; median: string; max: string; min: string; sd: string }
}) {
  const cols: (keyof Summary3)[] = ['avg', 'median', 'max', 'min', 'sd']
  return (
    <Table.Root size="sm" interactive={!!onSelect}>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader w="10" />
          <Table.ColumnHeader>{labels.datapoint}</Table.ColumnHeader>
          {cols.map((c) => (
            <Table.ColumnHeader key={c} textAlign="end">
              {labels[c]}
            </Table.ColumnHeader>
          ))}
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {rows.map((r) => (
          <Table.Row
            key={r.key}
            aria-label={r.label}
            aria-selected={selected === r.key}
            bg={selected === r.key ? 'colorPalette.subtle' : undefined}
            colorPalette="brand"
            cursor={onSelect ? 'pointer' : undefined}
            onClick={() => onSelect?.(r.key)}
          >
            <Table.Cell color="fg.muted" fontVariantNumeric="tabular-nums">
              {r.rank ?? ''}
            </Table.Cell>
            <Table.Cell fontWeight="medium">{r.label}</Table.Cell>
            {cols.map((c) => (
              <Table.Cell key={c} textAlign="end" fontVariantNumeric="tabular-nums">
                {r.summary[c]}
                {r.unit ?? ''}
              </Table.Cell>
            ))}
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  )
}

/** Label / value rows under a section header ("Matches Played 10"), with an optional rank. */
export function FactRows({ rows }: { rows: { label: string; value: ReactNode; rank?: number }[] }) {
  return (
    <Table.Root size="sm">
      <Table.Body>
        {rows.map((r) => (
          <Table.Row key={r.label}>
            <Table.Cell w="10" color="fg.muted" fontVariantNumeric="tabular-nums">
              {r.rank ?? ''}
            </Table.Cell>
            <Table.Cell fontWeight="medium">{r.label}</Table.Cell>
            <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">
              <Text as="span">{r.value}</Text>
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  )
}
