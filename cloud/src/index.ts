// Back-end (Cloudflare Worker) entry point. Cloudflare only allows handlers as exports of the
// main module, so all API code and its helpers live in api.ts and this file just exports it.
import { handler } from './api'

export type { Env } from './api'
export default handler
