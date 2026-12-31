import { describe, expect, it } from 'vitest'
import { compiledStepLengths, overLimitMessage } from '@/lib/workshop/compiledLength'
import { checkIfCondition, typoSuggestions } from '@/lib/workshop/conditionCheck'
import { checkStep } from '@/lib/workshop/macroCheck'

const step = (id: string, macro: string) => ({ id, type: 'action', macro })
const block = (variable: string, then: any[], els: any[] = []) => ({ id: 'if', type: 'if', variable, then, else: els })
const len = (nodes: any[], id: string) => compiledStepLengths(nodes).get(id)?.length

describe('lengths with If conditions written in', () => {
  it('adds the condition to Then and its opposite to Else', () => {
    const nodes = [block('combat', [step('a', '/cast Mangle'), step('b', '/cast Thrash')], [step('c', '/cast Moonfire')])]
    expect(len(nodes, 'a')).toBe('/cast [combat] Mangle'.length)
    expect(len(nodes, 'c')).toBe('/cast [nocombat] Moonfire'.length)
  })
  it('joins a one step Then and Else into one line', () => {
    const nodes = [block('combat', [step('a', '/cast Mangle')], [step('b', '/cast Thrash')])]
    expect(compiledStepLengths(nodes).get('b')).toEqual({ length: '/cast [combat] Mangle; Thrash'.length, joined: true })
  })
  it('writes the condition into every clause and merges an existing bracket', () => {
    expect(len([block('combat', [step('a', '/cast [mod:alt] A; B')])], 'a')).toBe('/cast [combat,mod:alt] A; [combat] B'.length)
    expect(len([block('[combat]', [step('a', '/cast [combat] A')])], 'a')).toBe('/cast [combat] A'.length)
  })
  it('stacks nested blocks', () => {
    expect(len([block('combat', [block('harm', [step('a', '/cast A')])])], 'a')).toBe('/cast [combat,harm] A'.length)
  })
  it('adds nothing for a fixed value, a variable or a blank box', () => {
    for (const v of ['', '= true', '~Burst~']) expect(len([block(v, [step('a', '/cast A')])], 'a')).toBe(7)
  })
  it('counts one pass of a marked Random loop, whatever its repeat', () => {
    const joined = (more: object) => {
      const loop = { id: 'l', type: 'loop', stepFunction: 'Random', repeat: 3, children: [step('a', '/cast Mangle')], ...more }
      return compiledStepLengths([block('combat', [loop], [step('b', '/cast Thrash')])]).get('a')?.joined
    }
    expect(joined({ legacyOrder: true })).toBe(true)
    expect(joined({})).toBe(false)
    expect(joined({ legacyOrder: true, stepFunction: 'ReversePriority' })).toBe(false)
  })
  it('does not hang on a long run of brackets', () => {
    const condition = '[combat,harm]'.repeat(40) + '[@focus]'
    expect(len([block(condition, [], [step('a', '/cast A')])], 'a')).toBe(7)
  })
  it('says one thing when a step is too long', () => {
    expect(overLimitMessage(255, 0)).toBeNull()
    expect(overLimitMessage(240, 20)).toContain('both Key Press and Key Release')
    expect(overLimitMessage(240, 20)).not.toContain('cut off')
    expect(overLimitMessage(260, 0)).not.toContain('Key Press')
  })
})

describe('mistyped conditions', () => {
  it('suggests the word that was meant', () => {
    expect(typoSuggestions('combt')).toContain('combat')
    expect(typoSuggestions('comabt')).toEqual(['combat'])
    expect(typoSuggestions('nocombt')).toEqual(['nocombat'])
    expect(typoSuggestions('ncombat')).toEqual(['combat', 'nocombat'])
  })
  it('stays quiet on real words and known non-conditions', () => {
    for (const w of ['combat', 'nodead', 'mod', 'buff', 'talent', 'zzzzz']) expect(typoSuggestions(w), w).toEqual([])
  })
  it('warns under a step box, including the key after mod:', () => {
    expect(checkStep('/cast [combt] Mangle')[0]).toMatchObject({ rule: 'condition-typo', tier: 'warning' })
    expect(checkStep('/cast [mod:shfit] Mangle')[0].title).toContain('"shift"')
    expect(checkStep('/cast [mod:lalt] Mangle').some(f => f.rule === 'condition-typo')).toBe(false)
  })
  it('warns under the If box', () => {
    expect(checkIfCondition('combt')[0].text).toContain('"combat"')
    expect(checkIfCondition('combt')[0].tier).toBe('warning')
    for (const bad of ['buff', 'nodebuff', 'cooldown', 'talent:1/1']) expect(checkIfCondition(bad).map(n => n.tier), bad).toEqual(['warning'])
    expect(checkIfCondition('zzzzzz').map(n => n.tier)).toEqual(['note'])
    for (const ok of ['', '= true', '~Burst~', 'combat', '[combat,mod:shift][harm]', '@focus,nodead']) expect(checkIfCondition(ok), ok).toEqual([])
  })
})
