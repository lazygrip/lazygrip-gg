// The patch check-in: a Discord nudge when current_patch in site_config has not been
// touched for two weeks. It cannot tell whether a patch shipped, it asks a person to look.
//
// Two callers share it: /api/cron/patch-reminder and the scheduled handler in
// custom-worker.js. The worker entry is bundled by wrangler and not by Next, so this
// file takes its settings as an argument and imports no "@/" path.

import { createClient } from '@supabase/supabase-js'

const STALE_REMINDER_DAYS = 14

export type PatchReminderEnv = Partial<Record<
  | 'NEXT_PUBLIC_SUPABASE_URL'
  | 'SUPABASE_SERVICE_ROLE_KEY'
  | 'DISCORD_PATCH_REMINDER_WEBHOOK_URL'
  | 'DISCORD_REPORT_WEBHOOK_URL',
  string
>>

export async function runPatchReminder(env: PatchReminderEnv): Promise<{ status: number; body: Record<string, unknown> }> {
  // The owner's private report channel stands in where no reminder channel is set.
  const webhookUrl = env.DISCORD_PATCH_REMINDER_WEBHOOK_URL || env.DISCORD_REPORT_WEBHOOK_URL
  if (!webhookUrl) {
    console.error('[patch-reminder] no Discord webhook is set')
    return { status: 500, body: { error: 'webhook not configured' } }
  }

  // Service role client: server-side only, never exposed to the browser.
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!)

  const { data: config, error } = await supabase
    .from('site_config')
    .select('current_patch, current_patch_updated_at')
    .single()

  if (error || !config) {
    console.error('[patch-reminder] failed to fetch site_config:', error)
    return { status: 500, body: { error: 'failed to fetch config' } }
  }

  // If it has never been set, that is worth a reminder too.
  const lastUpdated = config.current_patch_updated_at ? new Date(config.current_patch_updated_at) : null
  const daysSinceUpdate = lastUpdated
    ? Math.floor((Date.now() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24))
    : null

  if (daysSinceUpdate !== null && daysSinceUpdate < STALE_REMINDER_DAYS) {
    return { status: 200, body: { skipped: true, daysSinceUpdate } }
  }

  const message = config.current_patch
    ? `**Patch check-in:** \`current_patch\` is still set to \`${config.current_patch}\`, last confirmed ${daysSinceUpdate} days ago. Still accurate? If a new WoW patch has shipped, update it via \`set_current_patch()\`.`
    : `**Patch check-in:** \`current_patch\` has never been set. Run \`set_current_patch()\` with the current WoW patch version.`

  const discordRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: message }),
  })

  if (!discordRes.ok) {
    console.error('[patch-reminder] Discord webhook failed:', await discordRes.text())
    return { status: 502, body: { error: 'discord webhook failed' } }
  }

  return { status: 200, body: { reminded: true, daysSinceUpdate } }
}
