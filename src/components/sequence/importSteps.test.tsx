import { expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import SequencePageClient from '@/app/sequences/[slug]/SequencePageClient'

// The page of a sequence with an import string, rendered to HTML with no request and no browser.
vi.mock('next/navigation', () => ({ useParams: () => ({ slug: 't' }), useRouter: () => ({}) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

it('tells how to import once, in three steps', () => {
  const html = renderToStaticMarkup(<SequencePageClient initial={{
    status: 'ok',
    data: {
      sequence: { id: 's', title: 'T', class_name: 'Druid', content_type: 'raid', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' },
      versions: [{ id: 'v', version_number: 1, version_label: 'v1', is_current: true, grip_string: '!GRIP1!abc', created_at: '2026-12-01T00:00:00Z' }],
      comments: [], linkedSequence: null, currentPatch: null,
    },
  } as any} />)
  const count = (part: string) => html.split(part).length - 1
  expect(html).toContain('!GRIP1!abc')
  expect(count('>/gems import</code>')).toBe(1)
  expect(count('aria-label="Copy /gems import"')).toBe(1)
  expect(count('Import in three steps')).toBe(1)
})
