import { NextRequest, NextResponse } from 'next/server'
import { decodeExport } from '@/lib/workshop/exportDecode'
import { checkDecoded } from '@/lib/workshop/macroCheck'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

// The macro checker. It decodes what was pasted with the same decoder the Decode
// page uses, then runs the rules in src/data/macro-check-rules.json over it.
// Nothing is stored and no account is needed.
export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  if (!checkRateLimit(`workshop-check:${ip}`, { limit: 30, windowMs: 60_000 })) {
    return NextResponse.json({ error: 'Too many requests. Please slow down and try again shortly.' }, { status: 429 })
  }

  let body: { code?: string; flavour?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }) }

  const { code } = body
  if (!code || typeof code !== 'string') return NextResponse.json({ error: 'code is required.' }, { status: 400 })

  // Same as the decode route: trim only, so plain macro text keeps its line breaks.
  const cleaned = code.trim()

  let decoded
  try {
    decoded = decodeExport(cleaned)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to read that.'
    return NextResponse.json({ error: message }, { status: 422 })
  }

  const report = checkDecoded(decoded, body.flavour === 'forever' ? 'forever' : 'retail')
  const meta = (decoded.meta || {}) as Record<string, unknown>
  return NextResponse.json({ format: String(meta.format || ''), ...report })
}
