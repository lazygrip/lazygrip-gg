import { describe, expect, it } from 'vitest'
import { pictureSrc } from './picture-url'
import { shrunkSize } from './shrink-image'

const id = '6220e671-cded-4078-8880-b9e01d671732'
const base = 'https://example.supabase.co/storage/v1/object/public'

describe('pictureSrc', () => {
  it('moves a Supabase avatar onto /pic and keeps the version', () => {
    expect(pictureSrc(`${base}/avatars/${id}.png?t=1787147757170`)).toBe(`/pic/avatars/${id}.png?t=1787147757170`)
    expect(pictureSrc(`${base}/banners/${id}.PNG`)).toBe(`/pic/banners/${id}.PNG`)
  })
  it('leaves anything else alone', () => {
    expect(pictureSrc('https://cdn.discordapp.com/a.png')).toBe('https://cdn.discordapp.com/a.png')
  })
})

describe('shrunkSize', () => {
  it('keeps the short side of an avatar at 256 and never enlarges', () => {
    expect(shrunkSize(4000, 3000, 'avatar')).toEqual({ width: 341, height: 256 })
    expect(shrunkSize(100, 80, 'avatar')).toEqual({ width: 100, height: 80 })
    expect(shrunkSize(8000, 200, 'avatar')).toEqual({ width: 1024, height: 26 })
  })
  it('caps a banner at 1600 wide', () => {
    expect(shrunkSize(3200, 800, 'banner')).toEqual({ width: 1600, height: 400 })
  })
})
