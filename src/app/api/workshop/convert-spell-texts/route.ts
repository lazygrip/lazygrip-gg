import { NextRequest, NextResponse } from 'next/server'
import {
  catalogFlavourForPatch,
  formatMacroToBareSpellIds,
  translateSpellTokensCarryingIds,
} from '@/lib/workshop/spellCatalog'

export async function POST(req: NextRequest) {
  let body: { direction?: string; texts?: unknown[]; wowPatch?: unknown; spellIds?: unknown; classId?: unknown }
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }) }

  const { direction, texts, wowPatch, spellIds, classId } = body

  if (direction !== 'toids' && direction !== 'tonames') {
    return NextResponse.json({ error: 'direction must be toids or tonames.' }, { status: 400 })
  }

  if (!Array.isArray(texts)) {
    return NextResponse.json({ error: 'texts must be an array.' }, { status: 400 })
  }

  if (texts.length > 200) {
    return NextResponse.json({ error: 'texts array is too large (max 200 entries).' }, { status: 400 })
  }

  try {
    const flavour = catalogFlavourForPatch(wowPatch)
    const carried = Array.isArray(spellIds) ? spellIds : []
    const converted = texts.map((text, index) => {
      const str = String(text ?? '')
      const ids = carried[index]
      if (direction === 'toids') return { text: formatMacroToBareSpellIds(str, flavour, ids, Number(classId) || 0), spellIds: undefined }
      // Put the carried ids back first, so names already shown keep theirs.
      return translateSpellTokensCarryingIds(ids ? formatMacroToBareSpellIds(str, flavour, ids) : str, flavour)
    })
    return NextResponse.json({
      texts: converted.map(item => item.text),
      spellIds: converted.map(item => item.spellIds ?? null),
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to convert spell text.'
    return NextResponse.json({ error: message }, { status: 422 })
  }
}
