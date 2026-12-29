import { describe, expect, it } from 'vitest'
import { decodeEMSExport } from '@/lib/workshop/emsDecoder'
import { buildGripFromModel } from '@/lib/workshop/gripBuilder'

const step = { type: 'action', macro: '/cast Mangle' }
const build = (actions: unknown[]) => buildGripFromModel({
  exportMeta: { wowPatch: '12.1.7' }, variables: [], standaloneMacros: [],
  sequences: [{ id: 's', name: 'T', classId: 11, specId: 104, defaultVersion: 'v', versions: [{ id: 'v', name: 'Default', stepFunction: 'Sequential', keyPress: '', keyRelease: '', actions }] }],
} as any)
const wire = (actions: unknown[]) => JSON.stringify(decodeEMSExport(build(actions).export))

describe('If blocks', () => {
  it('flags a fixed value or a variable so EMS does not read it as a macro condition', () => {
    for (const variable of ['= true', '', '= false', '~Burst~']) {
      expect(wire([{ type: 'if', variable, then: [step], else: [] }])).toContain('"varCond":true')
    }
  })
  it('leaves a macro condition alone', () => {
    expect(wire([{ type: 'if', variable: 'combat', then: [step], else: [] }])).not.toContain('varCond')
  })
})

describe('empty block warnings', () => {
  it('names blocks the way the builder labels them', () => {
    const { warnings } = build([
      step,
      { type: 'loop', children: [] },
      { type: 'if', then: [], else: [] },
      { type: 'loop', children: [step, { type: 'if', then: [], else: [] }] },
    ])
    expect(warnings.map(w => String(w).split(',')[0].split(' has nothing')[0])).toEqual(['Loop 1', 'If 1', 'If 1 in Loop 2'])
  })
})

describe('If conditions EMS cannot read', () => {
  const warned = (variable: string) => build([{ type: 'if', variable, then: [step], else: [] }])
    .warnings.some(w => String(w).includes("can't read the condition"))
  it('warns on the shapes that drop the block in game', () => {
    for (const bad of ['combat;', '[]', '[combat', 'combat]', '[combat] x', '[ ]']) expect(warned(bad), bad).toBe(true)
  })
  it('stays quiet on readable ones', () => {
    for (const ok of ['combat', 'mod:shift', '[combat]', '[combat][mod:alt] ', 'harm,nodead', '= true', '~Burst~', '']) expect(warned(ok), ok).toBe(false)
  })
})

describe('switched-off blocks', () => {
  const unfinished = [{ type: 'embed', sequence: '' }, { type: 'loop', children: [] }, { type: 'if', then: [], else: [] }, { type: 'if', variable: 'combat;', then: [step], else: [] }]
  it('get no warning, and nothing inside one does', () => {
    expect(build([step, ...unfinished]).warnings).toHaveLength(4)
    expect(build([step, ...unfinished.map(block => ({ ...block, disabled: true }))]).warnings).toEqual([])
    expect(build([step, { type: 'loop', disabled: true, children: [step, ...unfinished] }]).warnings).toEqual([])
    expect(build([step, { type: 'if', disabled: true, then: [step, ...unfinished], else: [{ type: 'loop', children: unfinished }] }]).warnings).toEqual([])
  })
  it('keep their number in the names of the blocks after them', () => {
    expect(build([step, { type: 'loop', disabled: true, children: [] }, { type: 'loop', children: [] }]).warnings[0]).toContain('Loop 2 has nothing')
  })
  it('say what GRIP-EMS does when nothing is left to play', () => {
    const off = { ...step, disabled: true }
    for (const actions of [[off], [{ type: 'loop', children: [off] }], [{ type: 'loop', disabled: true, children: [step] }], [off, { type: 'pause', clicks: 2, disabled: true }]]) {
      expect(build(actions).warnings).toEqual([expect.stringContaining('the key does nothing until you switch a block on')])
    }
    expect(build([off, step]).warnings).toEqual([])
  })

  const versions = (...lists: unknown[][]) => lists.map((actions, i) => ({ id: `v${i}`, name: `V${i + 1}`, stepFunction: 'Sequential', actions }))
  const warned = (...sequences: object[]) => buildGripFromModel({
    exportMeta: { wowPatch: '12.1.7' }, variables: [], standaloneMacros: [],
    sequences: sequences.map((one, i) => ({ id: `s${i}`, name: `S${i + 1}`, classId: 11, specId: 104, defaultVersion: 1, ...one })),
  } as any).warnings
  const off = { ...step, disabled: true }
  const LEFT_OUT = 'GRIP-EMS leaves a sequence out of a collection import when the version it would play has no steps'
  it('say that a collection import leaves the sequence out', () => {
    const [warning, ...more] = warned({ versions: versions([step]) }, { versions: versions([off]) })
    expect(more).toEqual([])
    expect(warning).toMatch(/^S2: Nothing here plays/)
    expect(warning).toContain(LEFT_OUT)
    expect(warning).not.toContain('still imports')
  })
  it('do not say that of a version that is not the one to play', () => {
    const two = { versions: versions([step], [off]) }
    for (const [warning, ...more] of [warned(two), warned(two, { versions: versions([step]) })]) {
      expect(more).toEqual([])
      expect(warning).toContain('V2: Nothing here plays')
      expect(warning).toContain('The key does nothing while this version plays.')
      expect(warning).not.toContain('import')
    }
  })
  it.each([
    ['the default', { defaultVersion: 2 }], ['a content type', { contextOverrides: { Raid: 2 } }],
    ['a spec', { specVersions: { 104: 2 } }], ['a level range', { levelVersions: [{ min: 1, max: 80, version: 2 }] }],
  ])('say it of a version that %s picks', (_name, picks) => {
    expect(warned({ versions: versions([step], [off]), ...picks }, { versions: versions([step]) })).toEqual([expect.stringContaining(LEFT_OUT)])
  })
})
