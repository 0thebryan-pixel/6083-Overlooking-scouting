// Test types: the bindings the tests see (the Worker's Env plus the migration list) and the
// Worker module behind `exports` from cloudflare:workers.
import type { D1Migration } from 'cloudflare:test'
import type { Env as WorkerEnv } from '../src/api'

declare global {
  namespace Cloudflare {
    interface Env extends WorkerEnv {
      TEST_MIGRATIONS: D1Migration[]
    }
    interface GlobalProps {
      mainModule: typeof import('../src/index')
    }
  }
}
