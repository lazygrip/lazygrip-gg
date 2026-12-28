import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// authorLock.ts refuses to load without its signing secret, and authorOf imports
// the route after this line. This is a test value, not the site's secret.
vi.stubEnv('LAZYGRIP_AUTHOR_LOCK_SECRET', 'test-secret-for-build-route')

let username = ''
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: username ? { id: 'u1' } : null } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { username } }) }) }) }),
  }),
}))

async function authorOf(exportMeta: Record<string, unknown>) {
  const { POST } = await import('./route')
  const { decodeEMSExport } = await import('@/lib/workshop/index')
  const model = {
    exportMeta: { collectionName: '', description: '', wowPatch: '12.1.7', talentString: '', ...exportMeta },
    variables: [], standaloneMacros: [],
    sequences: [{ id: 's1', name: 'T', classId: 11, specId: 104, defaultVersion: 'v1', versions: [{ id: 'v1', name: 'Default', stepFunction: 'Sequential', keyPress: '', keyRelease: '', actions: [{ id: 'n1', type: 'action', kind: 'Action', macro: '/cast Mangle' }] }] }],
  }
  const res = await POST(new NextRequest('http://localhost/api/workshop/build', { method: 'POST', body: JSON.stringify(model) }))
  const body = await res.json()
  return JSON.stringify(decodeEMSExport(body.export)).match(/"author":"([^"]*)"/)?.[1] ?? ''
}

describe('builder export author', () => {
  beforeEach(() => { username = 'Slowdog' })

  it('is the signed-in name on a sequence started in the builder', async () => {
    expect(await authorOf({ signAsMe: true })).toBe('Slowdog')
  })
  it('ignores a typed name', async () => {
    expect(await authorOf({ signAsMe: true, author: 'Someone Else' })).toBe('Slowdog')
  })
  it('is left blank on an import with no author', async () => {
    expect(await authorOf({ author: 'Someone Else' })).toBe('')
  })
  it('is blank when signed out', async () => {
    username = ''
    expect(await authorOf({ signAsMe: true, author: 'Someone Else' })).toBe('')
  })
})
