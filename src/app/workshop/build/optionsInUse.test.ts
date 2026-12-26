import { describe, expect, it } from 'vitest'
import { optionsInUse } from './optionsInUse'

describe('optionsInUse', () => {
  it('says nothing when nothing is set', () => {
    expect(optionsInUse({ keyPress: '  ', resetTimer: 0, repeatCount: 1, resetModifiers: null })).toBe('')
  })
  it('names everything that is set', () => {
    expect(optionsInUse({ keyPress: '/targetenemy', keyRelease: '/x', resetOnCombat: true, resetTimer: 3, repeatCount: 2, resetModifiers: { LeftButton: true } }))
      .toBe('Key Press, Key Release, reset on combat, idle time, repeat 2 times, modifier resets')
  })
})
