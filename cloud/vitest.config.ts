// Test config: runs the Worker tests inside Cloudflare's real runtime (workerd, via Miniflare)
// with a fresh local D1 database per test file, built from migrations/.
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./migrations')
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: { bindings: { TEST_MIGRATIONS: migrations, TEAM_KEY: 'team-secret', VIEW_KEY: 'view-secret', TBA_KEY: 'tba-secret' } },
      }),
    ],
    test: { setupFiles: ['./test/apply-migrations.ts'] },
  }
})
