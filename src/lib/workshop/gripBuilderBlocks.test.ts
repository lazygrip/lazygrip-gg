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
