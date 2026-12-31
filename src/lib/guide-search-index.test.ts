import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// The index is generated from the built site, so a release that changes the page alone leaves the
// search of the guide on the release before it.
it('the search index names the newest release that the WoW: Forever guide names', () => {
  const page = readFileSync('src/app/guide/wow-forever/page.tsx', 'utf8')
  const index = readFileSync('src/lib/guide-search-index.ts', 'utf8')
  const newest = /newest release \(v\S+ as of [A-Z][a-z]+ \d+\)/
  const named = page.match(newest)?.[0]
  expect(named, 'The sentence "newest release (vX as of Month D)" is gone from src/app/guide/wow-forever/page.tsx, so change the pattern in this test with it.').toBeDefined()
  expect(index.match(newest)?.[0], 'src/lib/guide-search-index.ts is older than src/app/guide/wow-forever/page.tsx, so make it again as its first lines say.').toBe(named)
})
