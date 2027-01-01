// The Worker Cloudflare runs: the site as OpenNext builds it, plus the scheduled work
// that wrangler.jsonc names under "triggers". OpenNext's own worker has no scheduled handler.

import handler from './.open-next/worker.js'
import { runPatchReminder } from './src/lib/patch-reminder'

const worker = {
  fetch: handler.fetch,

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      runPatchReminder(env).then(({ status, body }) => {
        console.log('[scheduled] patch reminder', status, JSON.stringify(body))
      }),
    )
  },
}

export default worker
