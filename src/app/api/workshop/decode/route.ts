import { NextRequest, NextResponse } from 'next/server'
import { decodeExport } from '@/lib/workshop/exportDecode'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

interface ToolboxActionNode {
  index: number
  kind: string
  depth: number
  label: string
  text?: string
  stepFunction?: string
  repeat?: number
  interval?: number | null
  variable?: string
  children?: ToolboxActionNode[]
}

function normalizeEmsActionKind(node: ToolboxActionNode): ToolboxActionNode {
  const normalized: ToolboxActionNode = {
    ...node,
    kind: node.kind === 'Step' ? 'Action' : node.kind,
  }
  if (Array.isArray(normalized.children)) {
    normalized.children = normalized.children.map(normalizeEmsActionKind)
  }
  return normalized
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req)
  if (!checkRateLimit(`workshop-decode:${ip}`, { limit: 30, windowMs: 60_000 })) {
    return NextResponse.json({ error: 'Too many requests. Please slow down and try again shortly.' }, { status: 429 })
  }

  let body: { code?: string }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }) }

  const { code } = body
  if (!code || typeof code !== 'string') return NextResponse.json({ error: 'code is required.' }, { status: 400 })

  // Trim only -- do not collapse internal whitespace here. Every real export
  // format's own decoder already strips whitespace itself before decoding
  // (they each re-clean on entry), so that was always redundant for them,
  // but it would silently destroy line breaks for the plain-macro-text
  // fallback below, which needs them to tell one step from the next.
  const cleaned = code.trim()

  // No prefix gate here -- decodeExport routes !EMS1!/!GRIP1!/!GSE3!/!FRG1!/
  // !GEMSCP1! to their real decoders and falls through to a bounded,
  // line-capped reading of bare macro text for anything else (see
  // exportDecode.ts), matching what the builder's import already accepts.
  // It throws its own clear error for empty, oversized, or otherwise
  // unreadable input, so there's nothing left to gate before calling it.
  let data: any
  try {
    data = decodeExport(cleaned)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to decode export.'
    return NextResponse.json({ error: message }, { status: 422 })
  }

  const isGSE = data?.meta?.format === 'GSE3'

  // CVar profile exports have no sequences array, shape differs (overrides list).
  if (data?.meta?.format === 'GEMSCP1') {
    return NextResponse.json(data)
  }

  const sequences = Array.isArray(data.sequences) ? data.sequences.map((seq: any) => ({
    name: seq.name,
    description: seq.description,
    class: seq.class,
    classId: seq.classId,
    spec: seq.spec,
    specId: seq.specId,
    defaultVersion: seq.defaultVersion,
    authorLocked: Boolean(seq.originalAuthor),
    lockedAuthor: seq.originalAuthor || '',
    // Per-sequence author: a collection can carry a different author per sequence.
    author: seq.metaData?.Author || seq.metaData?.author || seq.author || '',
    privacyMode: seq.privacyMode || 'public',
    helpUrl: seq.metaData?.HelpURL || seq.metaData?.helpUrl || '',
    platformId: seq.metaData?.PlatformID || seq.metaData?.platformId || '',
    checksum: seq.metaData?.Checksum || seq.metaData?.checksum || '',
    // Converted exports carry this as a flat key on the sequence, not under metaData.
    gseVersion: seq.metaData?.GSEVersion || seq.metaData?.gseVersion || seq.gseVersion || null,
    versions: Array.isArray(seq.versions) ? seq.versions.map((v: any) => {
      // A native version calls its tree `actions`. One read from GSE blocks, a
      // version 1 Forge export among them, calls it `blocks`.
      const rawActions = v.actions ?? v.blocks
      const actions = Array.isArray(rawActions)
        ? (isGSE ? rawActions : rawActions.map(normalizeEmsActionKind))
        : []
      return {
        index: v.index,
        name: v.name,
        stepFunction: v.stepFunction,
        keyPress: v.keyPress,
        keyRelease: v.keyRelease,
        actions,
        steps: v.steps,
      }
    }) : [],
    steps: seq.steps,
  })) : []

  return NextResponse.json({
    meta: isGSE ? { ...data.meta, format: 'GSE3' } : data.meta,
    sequences,
  })
}
