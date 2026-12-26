import { NextRequest, NextResponse } from 'next/server'
import { checkStep } from '@/lib/workshop/macroCheck'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

// The macro checker for the Workshop builder: the step boxes of one version in, a
// list of findings for each out. One request covers every box. Nothing is stored.
const MAX_STEPS = 500
const MAX_TOTAL_CHARS = 100_000

export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  if (!checkRateLimit(`workshop-check-steps:${ip}`, { limit: 90, windowMs: 60_000 })) {
    return NextResponse.json({ error: 'Too many requests. Please slow down and try again shortly.' }, { status: 429 })
  }

  let body: { steps?: unknown; classId?: unknown; wowPatch?: unknown; keyPress?: unknown; keyRelease?: unknown } | null
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }) }

  const steps = body?.steps
  if (!Array.isArray(steps) || !steps.every((s): s is string => typeof s === 'string')) {
    return NextResponse.json({ error: 'steps must be a list of text.' }, { status: 400 })
  }
  const keyPress = typeof body?.keyPress === 'string' ? body.keyPress : ''
  const keyRelease = typeof body?.keyRelease === 'string' ? body.keyRelease : ''
  const total = steps.reduce((sum, s) => sum + s.length, keyPress.length + keyRelease.length)
  if (steps.length > MAX_STEPS || total > MAX_TOTAL_CHARS) {
    return NextResponse.json({ error: 'That is too much to check at once.' }, { status: 413 })
  }

  const context = { classId: body?.classId, wowPatch: body?.wowPatch, keyPress, keyRelease }
  return NextResponse.json({ results: steps.map(step => checkStep(step, context)) })
}
