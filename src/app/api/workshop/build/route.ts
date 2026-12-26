import { NextRequest, NextResponse } from 'next/server'
import { buildGripFromModel, enforceAuthorLock, decodeEMSExport } from '@/lib/workshop/index'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { createClient } from '@/lib/supabase/server'

// A typed author is never trusted (enforceAuthorLock removes it). The one name
// an unlocked sequence can carry is the signed-in user's own.
async function signedInName(): Promise<string> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return ''
    const { data } = await supabase.from('profiles').select('username').eq('id', user.id).single()
    return data?.username || ''
  } catch {
    return ''
  }
}

function normalizeActionKind(node: any): any {
  const normalized = {
    ...node,
    kind: node.kind === 'Step' ? 'Action' : node.kind,
  }
  if (Array.isArray(normalized.children)) {
    normalized.children = normalized.children.map(normalizeActionKind)
  }
  return normalized
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  if (!checkRateLimit(`workshop-build:${ip}`, { limit: 30, windowMs: 60_000 })) {
    return NextResponse.json({ error: 'Too many requests. Please slow down and try again shortly.' }, { status: 429 })
  }

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }) }

  try {
    enforceAuthorLock(body as any)
    const exportMeta = (body as any).exportMeta
    if (exportMeta?.signAsMe && !exportMeta.authorLocked) {
      const name = await signedInName()
      if (name) exportMeta.author = name
    }
    const result = buildGripFromModel(body as any)
    const decoded = decodeEMSExport(result.export)
    const data: any = { ...result, decoded }

    if (data?.decoded?.sequences) {
      data.decoded.sequences = data.decoded.sequences.map((seq: any) => ({
        ...seq,
        versions: Array.isArray(seq.versions) ? seq.versions.map((v: any) => ({
          ...v,
          actions: Array.isArray(v.actions) ? v.actions.map(normalizeActionKind) : v.actions,
        })) : seq.versions,
      }))
    }

    return NextResponse.json(data)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to build GRIP export.'
    return NextResponse.json({ error: message }, { status: 422 })
  }
}
