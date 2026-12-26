import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'

import SequencePageClient from '@/app/sequences/[slug]/SequencePageClient'
import UpdateSequenceClient from '@/app/sequences/[slug]/update/UpdateSequenceClient'

// A page shows the flat step list when a sequence has no tree. It lists and counts the
// steps that play. The pages are rendered to HTML here, with no request and no browser.
vi.mock('next/navigation', () => ({ useParams: () => ({ slug: 't' }), useRouter: () => ({}) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

const words = (page: ReactElement) => renderToStaticMarkup(page).replace(/<style>[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const steps = [
  { index: 1, text: 'say one', char_count: 7 },
  { index: 2, text: 'say off', char_count: 7, disabled: true },
  { index: 3, text: 'say two', char_count: 7 },
]
const many = Array.from({ length: 9 }, (_, i) => ({ index: i + 1, text: `say ${i}`, char_count: 5, disabled: i === 0 }))

describe('the page of a sequence without a tree', () => {
  const page = (row: Record<string, unknown>) => words(<SequencePageClient initial={{
    status: 'ok',
    data: {
      sequence: { id: 's', title: 'T', class_name: 'Druid', content_type: 'raid', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', ...row },
      versions: [], comments: [], linkedSequence: null, currentPatch: null,
    },
  } as any} />)

  it('lists and counts the steps that play', () => {
    const shown = page({ raw_steps: steps })
    expect(shown).toContain('Steps (2) 1 say one 7/255 2 say two 7/255')
    expect(shown).not.toContain('say off')
  })

  it('does so for a sequence of a collection', () => {
    const shown = page({ collection_sequences: [{ name: 'One', steps, stepFunction: 'Sequential', talent_string: null }] })
    expect(shown).toContain('2 steps 1 say one 7/255 2 say two 7/255')
    expect(shown).not.toContain('say off')
  })

  it('offers the rest of the list only when more than eight steps play', () => {
    expect(page({ raw_steps: many })).not.toContain('Show all')
    expect(page({ raw_steps: many.map(one => ({ ...one, disabled: false })) })).toContain('Show all 9 steps')
  })
})

describe('the update form of a collection', () => {
  it('counts the steps that play', () => {
    const shown = words(<UpdateSequenceClient
      initial={{ sequence: { id: 's', title: 'T' }, currentVersion: { version_number: 1, version_label: 'v1' } } as any}
      user={null}
      defaults={{
        versionLabel: 'v2', gripString: '', heroTalent: '', contentType: 'raid', stepFunction: 'Sequential', gripVersion: '',
        talentString: '', warcraftlogsUrl: '', performanceNotes: '', isCollection: true,
        collectionEntries: [{ name: 'One', steps, actions: null, stepFunction: 'Sequential', talent_string: '', checked: true }],
      }}
    />)
    expect(shown).toContain(' 2 steps Tab label')
  })
})

describe('the Decode page for a version without a tree', () => {
  it('lists and counts the steps that play', async () => {
    const result = {
      meta: { format: 'GRIP-EMS' },
      sequences: [{ name: 'T', class: '', spec: '', defaultVersion: 1, versions: [{ index: 1, name: 'V', stepFunction: '', keyPress: '', keyRelease: '', actions: [], steps }] }],
    }
    // As in actionTreeMarks.test.tsx: the state that starts as null, the outcome of the request, starts as this one.
    vi.resetModules()
    vi.doMock('react', async original => {
      const react = await original<typeof import('react')>()
      return { ...react, useState: (initial: unknown) => react.useState(initial === null ? { code: '', result, error: null } : initial) }
    })
    const { default: DecodePage } = await import('@/app/workshop/decode/page')
    const shown = words(<DecodePage />)
    vi.doUnmock('react')
    expect(shown).toContain('V 2 steps 1 say one 2 say two')
    expect(shown).not.toContain('say off')
  })
})
