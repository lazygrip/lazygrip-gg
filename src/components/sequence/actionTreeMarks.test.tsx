import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { encodeEMSExport } from '@/lib/workshop/emsEncoder'
import { decodeExport } from '@/lib/workshop/exportDecode'
import type { ActionNode } from '@/types'
import ActionTree, { countActionSteps, stepNumbersFor } from './ActionTree'

// These render the component to HTML with react-dom/server, which needs no browser.
// The trees come from strings built here with the site's own encoder, and go through
// the real decoders, so a mark that a decoder does not set is a failure here too.

type Raw = Record<string, unknown>
const treeOf = (format: 'native' | 'GSE', actions: Raw[]): ActionNode[] => {
  const code = format === 'native'
    ? encodeEMSExport({ format: 'GRIP-EMS', version: 5, name: 'T', sequence: { versions: [{ actions }] } }, '!GRIP1!')
    : encodeEMSExport({ Sequences: { T: { MetaData: { Name: 'T' }, Versions: { 1: { Actions: actions } } } } }, '!GSE3!')
  const version = (decodeExport(code).sequences[0].versions as any[])[0]
  return version.actions ?? version.blocks
}

const FORMATS = {
  native: {
    step: (macro: string, more: Raw = {}): Raw => ({ type: 'action', macro, ...more }),
    loop: (children: Raw[], more: Raw = {}): Raw => ({ type: 'loop', stepFunction: 'Sequential', repeat: 1, children, ...more }),
    when: (yes: Raw[], no: Raw[], more: Raw = {}): Raw => ({ type: 'if', variable: 'Ready', children: [yes, no], ...more }),
    off: { disabled: true },
  },
  GSE: {
    step: (macro: string, more: Raw = {}): Raw => ({ Type: 'Action', type: 'macro', macro, ...more }),
    loop: (children: Raw[], more: Raw = {}): Raw => ({ Type: 'Loop', StepFunction: 'Sequential', Repeat: 1, ...Object.fromEntries(children.map((c, i) => [i + 1, c])), ...more }),
    when: (yes: Raw[], no: Raw[], more: Raw = {}): Raw => ({ Type: 'If', Variable: 'Ready', 1: yes, 2: no, ...more }),
    off: { Disabled: true },
  },
}

const html = (nodes: ActionNode[]) => renderToStaticMarkup(<ActionTree nodes={nodes} />)
// The words a visitor sees, in order.
const words = (nodes: ActionNode[]) => html(nodes).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const count = (text: string, part: string) => text.split(part).length - 1

describe.each(['native', 'GSE'] as const)('the action tree of a %s export', format => {
  const { step, loop, when, off } = FORMATS[format]

  it('shows a switched-off step as off, by a word and by its look, and gives it no number', () => {
    const nodes = treeOf(format, [step('/say a'), step('/say b', off), step('/say c')])
    expect(words(nodes)).toBe('1 /say a – Off /say b 2 /say c')
    expect(count(html(nodes), 'opacity:0.6')).toBe(1)
    expect(count(html(nodes), 'border-bottom:0.5px dashed')).toBe(1)
    expect(countActionSteps(nodes)).toBe(2)
    expect(stepNumbersFor(nodes)).toEqual([1, 2, 2])
  })

  it('shows a switched-off loop as off with everything inside it', () => {
    const nodes = treeOf(format, [loop([step('/say a')], off), step('/say b')])
    expect(words(nodes)).toBe('Loop Off Sequential – /say a 1 /say b')
    expect(countActionSteps(nodes)).toBe(1)
  })

  it('names each block that is off inside another one, and fades only the outer one', () => {
    const nodes = treeOf(format, [loop([step('/say a', off), step('/say b')], off)])
    expect(words(nodes)).toBe('Loop Off Sequential – Off /say a – /say b')
    expect(count(html(nodes), 'opacity:0.6')).toBe(1)
    expect(countActionSteps(nodes)).toBe(0)
  })

  it('shows the two branches of an If block apart, each with its name', () => {
    const nodes = treeOf(format, [when([step('/say a'), step('/say b')], [step('/say c')]), step('/say d')])
    expect(words(nodes)).toBe('If Ready Then 1 /say a 2 /say b Else 3 /say c 4 /say d')
  })

  it('shows the branch that is empty when only one holds a block', () => {
    expect(words(treeOf(format, [when([step('/say a')], []), step('/say z')]))).toBe('If Ready Then 1 /say a Else Empty branch 2 /say z')
    expect(words(treeOf(format, [when([], [step('/say c')]), step('/say z')]))).toBe('If Ready Then Empty branch Else 1 /say c 2 /say z')
  })

  it('shows both branches as empty when neither holds a block', () => {
    expect(words(treeOf(format, [when([], []), step('/say z')]))).toBe('If Ready Then Empty branch Else Empty branch 1 /say z')
  })

  it('shows a switched-off If block as off, with both branches', () => {
    const nodes = treeOf(format, [when([step('/say a')], [step('/say b')], off), step('/say c')])
    expect(words(nodes)).toBe('If Off Ready Then – /say a Else – /say b 1 /say c')
  })

  it('shows a switched-off step in a branch', () => {
    const nodes = treeOf(format, [when([step('/say a', off)], [step('/say b')])])
    expect(words(nodes)).toBe('If Ready Then – Off /say a Else 1 /say b')
  })
})

describe('other trees', () => {
  it('shows a switched-off pause as off', () => {
    expect(words(treeOf('native', [{ type: 'pause', clicks: 2, disabled: true }, { type: 'action', macro: '/say a' }])))
      .toBe('– Off Pause · 2 clicks 1 /say a')
  })

  // A published sequence keeps the tree it was stored with, and an older one has no marks.
  it('does not guess the branch of a stored If block without marks', () => {
    const stored: ActionNode[] = [{
      index: 1, kind: 'If', depth: 0, label: 'If', variable: 'Ready',
      children: [{ index: 1, kind: 'Step', depth: 1, label: 'Step', text: '/say a' }, { index: 1, kind: 'Step', depth: 1, label: 'Step', text: '/say b' }],
    }]
    expect(words(stored)).toBe('If Ready 1 /say a 2 /say b')
  })
})

describe('the Decode page', () => {
  it('counts the steps that run, not the blocks at the top', async () => {
    const { step, loop, off } = FORMATS.native
    const actions = treeOf('native', [loop([step('/say a'), step('/say b'), step('/say d')]), step('/say c', off)])
    const result = {
      meta: { format: 'GRIP-EMS' },
      sequences: [{ name: 'T', class: '', spec: '', defaultVersion: 1, versions: [{ index: 1, name: 'V', stepFunction: '', keyPress: '', keyRelease: '', actions, steps: [] }] }],
    }
    // The page gets its result from a request. Here its first state that starts as null, the outcome, starts as this one.
    vi.resetModules()
    vi.doMock('react', async original => {
      const react = await original<typeof import('react')>()
      return { ...react, useState: (initial: unknown) => react.useState(initial === null ? { code: '', result, error: null } : initial) }
    })
    const { default: DecodePage } = await import('@/app/workshop/decode/page')
    const page = renderToStaticMarkup(<DecodePage />).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    vi.doUnmock('react')
    expect(page).toContain('V 3 steps Loop')
    expect(page).toContain('– Off /say c')
  })
})
