import { NextRequest, NextResponse } from 'next/server'
import { catalogFlavourForPatch, searchSpells } from '@/lib/workshop/spellCatalog'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const query = searchParams.get('q') || ''
  const classId = Number(searchParams.get('classId')) || 0
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 12))

  if (query.length < 2) return NextResponse.json({ results: [] })

  try {
    const flavour = catalogFlavourForPatch(searchParams.get('patch'))
    const results = searchSpells({ query, classId, limit, flavour })
    return NextResponse.json({ results })
  } catch {
    return NextResponse.json({ results: [] })
  }
}
