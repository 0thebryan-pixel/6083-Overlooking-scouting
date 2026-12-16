// Manual check (not part of the normal run): plays demos with many fixed data sets.
import { describe, expect, it } from 'vitest'
import { waitFor } from '@testing-library/react'
import 'fake-indexeddb/auto'
import { renderWithUi } from '../test-utils'
import { DemoPlayer } from './DemoPlayer'
import { DEMOS } from './demos'
import type { DemoEngine } from './engine'

const SEEDS = Number(process.env.SEEDS ?? 0)
const ONLY = process.env.DEMO
// Run with: SEEDS=8 npx vitest run src/guide/seeds.manual.test.tsx
describe.skipIf(!SEEDS)('demos with many seeds', () => {
  for (const demo of DEMOS.filter((d) => !ONLY || d.id === ONLY))
    for (let seed = 1; seed <= SEEDS; seed++)
      it(`${demo.id} seed ${seed * 7919}`, async () => {
        let engine: DemoEngine | undefined
        const { unmount } = renderWithUi(<DemoPlayer demo={demo} instant seed={seed * 7919} onClose={() => {}} onEngine={(e) => (engine = e)} />)
        await waitFor(() => expect(engine?.state.finished || (engine?.state.failures.length ?? 0) > 0).toBe(true), { timeout: 120_000, interval: 100 })
        const failures = engine!.state.failures
        unmount()
        expect(failures).toEqual([])
      }, 150_000)
})
