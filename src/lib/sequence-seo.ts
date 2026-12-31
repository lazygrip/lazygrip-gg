// Search-facing wording for a sequence page: the <title>, the line under the
// heading. Pure functions with no Supabase, React or Next import, so the
// server metadata (page.tsx) and the client page (SequencePageClient.tsx)
// build the same words from the same fields.

export type SequenceSeoFields = {
  title: string
  class_name: string
  spec_name?: string | null
  patch_version?: string | null
  game_version?: string | null
}

// "Affliction Warlock", or "Warlock" when the sequence has no spec.
export function sequenceLead(seq: SequenceSeoFields): string {
  return seq.spec_name ? `${seq.spec_name} ${seq.class_name}` : seq.class_name
}

// WoW Forever wins over a patch number; null when there is neither.
export function sequenceVersionLabel(seq: SequenceSeoFields): string | null {
  if (seq.game_version === 'forever') return 'WoW Forever'
  return seq.patch_version || null
}

// Whether the title holds these words together, in any case. Only whole words and numbers
// count: Mage is not in Damage, and 12.1 is not in 12.1.7. A v before a patch is fine.
function titleHolds(title: string, words: string): boolean {
  const text = words.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  const [before, after] = /^\d/.test(words.trim())
    ? ['(?<!\\d|\\d\\.)', '(?!\\d|\\.\\d)']
    : ['(?<![\\p{L}\\p{N}])', '(?![\\p{L}\\p{N}])']
  return new RegExp(before + text + after, 'iu').test(title)
}

// "Affliction Warlock one-button macro, 12.1.5: mfdoom for keys". What the author's title
// already says is left out: "One-button macro, 12.1.5: mfdoom affliction warlock".
export function sequenceSeoTitle(seq: SequenceSeoFields): string {
  const title = seq.title.trim()
  const lead = sequenceLead(seq)
  const version = sequenceVersionLabel(seq)
  const leadPart = titleHolds(title, lead) ? 'One-button macro' : `${lead} one-button macro`
  const versionPart = version && !titleHolds(title, version) ? `, ${version}` : ''
  return `${leadPart}${versionPart}: ${title}`
}

// "Affliction Warlock one-button macro for Mythic+, 12.1.5. A GRIP-EMS sequence by mfdoom."
export function sequenceTagline(seq: SequenceSeoFields, contentLabel: string, authorName: string): string {
  const version = sequenceVersionLabel(seq)
  const versionPart = version ? `, ${version}` : ''
  const byline = authorName ? `A GRIP-EMS sequence by ${authorName}.` : 'A GRIP-EMS sequence.'
  return `${sequenceLead(seq)} one-button macro for ${contentLabel}${versionPart}. ${byline}`
}
