// Front-end: per-match bar chart for the Team page (whitepaper "Graphs" / "Validation" screens).
// One team: x = match number; more teams: x = their 1st, 2nd... match, bars side by side ("One")
// or one small chart per team ("Split"). Incap / no-show matches get a dashed outline; clicking a
// bar selects that match for "Go to match".
import { Chart, useChart } from '@chakra-ui/charts'
import { Box, Stack, Text } from '@chakra-ui/react'
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts'
import type { TeamMatch } from '../core/stats'

/** Series colours in order, like the whitepaper's red then blue. */
export const SERIES_COLORS = ['red.solid', 'blue.solid', 'green.solid', 'purple.solid']

export interface Series {
  team: number
  matches: TeamMatch[]
}

interface Props {
  metric: string
  series: Series[]
  split: boolean
  selected?: { team: number; match: number }
  onSelect: (sel: { team: number; match: number }) => void
  xLabel: string
}

type Row = Record<string, number | string | boolean>

function rowsFor(series: Series[], metric: string): Row[] {
  const single = series.length === 1
  const length = Math.max(0, ...series.map((s) => s.matches.length))
  return Array.from({ length }, (_, i) => {
    const row: Row = { x: single ? series[0].matches[i].match : i + 1 }
    for (const s of series) {
      const m = s.matches[i]
      if (!m) continue
      row[`t${s.team}`] = Math.round((m.metrics[metric] ?? 0) * 10) / 10
      row[`m${s.team}`] = m.match
      row[`flag${s.team}`] = m.noShow || (m.metrics['incap.sec'] ?? 0) > 0
    }
    return row
  })
}

function OneChart({ metric, series, colors, selected, onSelect, xLabel }: Omit<Props, 'split'> & { colors: string[] }) {
  const chart = useChart<Row>({
    data: rowsFor(series, metric),
    series: series.map((s, i) => ({ name: `t${s.team}`, label: String(s.team), color: colors[i] })),
  })
  return (
    <Chart.Root h="72" chart={chart} aria-label={`${metric} chart`}>
      <BarChart responsive data={chart.data} barGap={0} style={{ width: "100%", height: "100%" }}>
        <CartesianGrid stroke={chart.color('border.muted')} vertical={false} />
        <XAxis dataKey={chart.key('x')} tickLine={false} axisLine={false} label={{ value: xLabel, position: 'insideBottom', offset: -2 }} />
        <YAxis tickLine={false} axisLine={false} width={36} />
        <Tooltip cursor={{ fill: chart.color('bg.muted') }} content={<Chart.Tooltip />} />
        {chart.series.map((item) => {
          const team = Number(String(item.name).slice(1))
          return (
            <Bar key={item.name} dataKey={chart.key(item.name)} fill={chart.color(item.color)} isAnimationActive={false}>
              {chart.data.map((row, i) => {
                const match = row[`m${team}`] as number
                const isSel = selected?.team === team && selected.match === match
                return (
                  <Cell
                    key={i}
                    cursor="pointer"
                    onClick={() => onSelect({ team, match })}
                    stroke={isSel ? chart.color('fg') : row[`flag${team}`] ? chart.color('fg') : undefined}
                    strokeWidth={isSel || row[`flag${team}`] ? 2 : 0}
                    strokeDasharray={row[`flag${team}`] && !isSel ? '4 2' : undefined}
                  />
                )
              })}
            </Bar>
          )
        })}
      </BarChart>
    </Chart.Root>
  )
}

export function MatchBars(props: Props) {
  if (!props.split || props.series.length < 2) return <OneChart {...props} colors={SERIES_COLORS} />
  return (
    <Stack gap="4">
      {props.series.map((s, i) => (
        <Box key={s.team}>
          <Text fontWeight="medium">{s.team}</Text>
          <OneChart {...props} series={[s]} colors={[SERIES_COLORS[i]]} />
        </Box>
      ))}
    </Stack>
  )
}
