import { describe, expect, it } from 'vitest'
import { blockHasContent, fingerprint, hasTypedStep, leavesBuilder } from './unsaved'

const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false }
const here = 'https://lazygrip.net/workshop/build'
const link = (href: string, target = '') => ({ href, target, download: false })

describe('unsaved work', () => {
  it('ignores ids when comparing models', () => {
    expect(fingerprint({ id: 'a', n: [{ id: 'b', x: 1 }] })).toBe(fingerprint({ id: 'c', n: [{ id: 'd', x: 1 }] }))
    expect(fingerprint({ x: 1 })).not.toBe(fingerprint({ x: 2 }))
  })
  it('only asks about deleting a block with something in it', () => {
    expect(blockHasContent({ type: 'action', macro: '  ' })).toBe(false)
    expect(blockHasContent({ type: 'action', macro: '/cast Mangle' })).toBe(true)
    expect(blockHasContent({ type: 'pause' })).toBe(false)
    expect(blockHasContent({ type: 'if', variable: '', then: [], else: [] })).toBe(false)
    expect(blockHasContent({ type: 'loop', children: [{ type: 'action' }] })).toBe(true)
  })
  it('finds typed steps inside loops and ifs', () => {
    const typed = { type: 'action', macro: '/cast Mangle' }
    expect(hasTypedStep([{ type: 'loop', children: [typed] }])).toBe(true)
    expect(hasTypedStep([{ type: 'if', then: [], else: [{ type: 'loop', children: [typed] }] }])).toBe(true)
    expect(hasTypedStep([{ type: 'loop', children: [{ type: 'action', macro: '' }] }, { type: 'pause' }])).toBe(false)
  })
  it('asks only when a click would replace the builder', () => {
    expect(leavesBuilder(click, link('/guide'), here)).toBe(true)
    expect(leavesBuilder(click, link('/post?new=1&gv=retail'), here)).toBe(true)
    expect(leavesBuilder(click, link('/guide', '_blank'), here)).toBe(false)
    expect(leavesBuilder(click, link(`${here}#top`), here)).toBe(false)
    expect(leavesBuilder(click, link('mailto:admin@lazygrip.net'), here)).toBe(false)
    expect(leavesBuilder({ ...click, ctrlKey: true }, link('/guide'), here)).toBe(false)
  })
})
