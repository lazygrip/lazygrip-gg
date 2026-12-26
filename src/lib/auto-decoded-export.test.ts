import { describe, expect, it } from 'vitest'
import { isAutoDecodedExport } from './auto-decoded-export'

describe('isAutoDecodedExport', () => {
  it.each(['!GRIP1!abc', '!EMS1!abc', '!FRG1!abc', '!frg1!abc'])('decodes %s on its own', code => {
    expect(isAutoDecodedExport(code)).toBe(true)
  })

  it.each(['', '/cast Mangle', '!GSE3!abc', '!GEMSCP1!abc', 'text !FRG1!abc'])('leaves "%s" alone', code => {
    expect(isAutoDecodedExport(code)).toBe(false)
  })
})
