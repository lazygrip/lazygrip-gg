import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeCollectionEntries } from '@/lib/collection-entries'
import type { ActionNode, Sequence, SequenceStep, SequenceVersion } from '@/types'

// The server load for /sequences/[slug]/update. The page used to run these
// queries in an effect after mount (fetchSequence in the client page); page.tsx
// now runs them before render with the visitor's own session, so they see the
// same rows the browser client did.

// Editable per-entry state for a collection version, mirrors
// CollectionSequenceEntry plus the `checked` inclusion toggle /post's
// collection UI uses (see src/app/post/page.tsx's CollectionSequence).
// `name` doubles as both the decoded identifier and the editable tab label
// -- CollectionSequenceEntry has no separate field for the two, unlike
// /post's creation-time CollectionSequence, which needs to remember what
// the export originally called something distinctly from what the author
// renames it to.
export interface EditableCollectionEntry {
  name: string
  steps: SequenceStep[]
  actions: ActionNode[] | null
  stepFunction: string
  talent_string: string
  checked: boolean
}

export type UpdatePageData = {
  sequence: Sequence | null
  currentVersion: SequenceVersion | null
}

export async function fetchUpdatePage(supabase: SupabaseClient, slug: string): Promise<UpdatePageData> {
  const { data: seq, error: seqError } = await supabase
    .from('sequences')
    // !sequences_author_id_fkey: required as of migration 030 -- see
    // sequence-server.ts's fetchSequencePage for the full explanation.
    // The update page reads NOTHING off the embed -- every `author` reference
    // in it is sequences.author_id, the column, not the joined row (verified
    // by whole-file grep 2026-09-17). Kept as `(username)` rather than dropped
    // entirely so this query keeps the same shape as the other sequence
    // fetches; it was `(*)` before migration 034 made select=* on profiles a
    // permission error.
    .select('*, author:profiles!sequences_author_id_fkey(username)')
    .eq('slug', slug)
    .eq('status', 'published')
    .single()

  if (seqError) {
    // Previously swallowed: only `data` was destructured, so a real
    // Postgrest error (RLS denial, network hiccup, a bad query) rendered
    // as the exact same "Sequence not found" as a genuinely missing row,
    // with nothing in the log to tell them apart. Logging it doesn't
    // fix the underlying failure but at least makes the next one
    // diagnosable instead of a guess.
    console.error('fetchUpdatePage: sequences select failed', seqError)
  }

  if (!seq) return { sequence: null, currentVersion: null }

  // Collections never got a sequence_versions row before migration 028:
  // publish_draft_sequence() returned version_id: null for them by design
  // (see 016_publish_reslug.sql), so current_version_id is permanently
  // null on every collection published before an author uses this flow
  // for the first time. That means the ordinary "look up the version by
  // current_version_id" path below (`.eq('id', seq.current_version_id)`)
  // can't be reused here -- for a never-versioned collection that always
  // compiles to `id = null`, which SQL treats as always-false, so it
  // would silently return nothing exactly the way the original bug did.
  // Collections get their own lookup instead: by sequence_id, newest
  // first, so a collection that HAS since been versioned through this
  // same page finds its real history, and one that hasn't gets an honest
  // "no history yet" state rather than a false "not found".
  if (normalizeCollectionEntries(seq.collection_sequences).length > 0) {
    const { data: latestVersion, error: latestVersionError } = await supabase
      .from('sequence_versions')
      .select('*')
      .eq('sequence_id', seq.id)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (latestVersionError) {
      console.error('fetchUpdatePage: collection sequence_versions lookup failed', latestVersionError)
    }

    if (latestVersion) return { sequence: seq, currentVersion: latestVersion }

    // No version has ever been published for this collection -- this
    // publish will be the first row sequence_versions has ever seen for
    // it. See 028_collection_sequence_versioning.sql: that's the
    // documented, intentional lack of a backfill, not a data gap.
    // version_number: 0 is a synthetic stand-in (mirrors
    // deriveSelectedVersion's fallback in SequencePageClient.tsx) so
    // "current + 1" in updateFormDefaults still resolves to a sane v1.0 default.
    return {
      sequence: seq,
      currentVersion: {
        id: seq.id,
        sequence_id: seq.id,
        version_number: 0,
        version_label: seq.current_version_label ?? 'unversioned',
        grip_string: seq.grip_string ?? '',
        raw_steps: null,
        actions: null,
        collection_sequences: seq.collection_sequences,
        changelog: null,
        author_id: seq.author_id,
        hero_talent: seq.hero_talent,
        content_type: seq.content_type,
        step_function: seq.step_function,
        grip_version: seq.grip_version,
        talent_string: null,
        warcraftlogs_url: seq.warcraftlogs_url,
        performance_notes: seq.performance_notes,
        created_at: seq.created_at,
      },
    }
  }

  const { data: versionData, error: versionError } = await supabase
    .from('sequence_versions')
    .select('*')
    .eq('sequence_id', seq.id)
    .eq('id', seq.current_version_id)
    .single()

  if (versionError) {
    console.error('fetchUpdatePage: sequence_versions select failed', versionError)
  }

  return { sequence: seq, currentVersion: versionData ?? null }
}

export type UpdateFormDefaults = {
  isCollection: boolean
  collectionEntries: EditableCollectionEntry[] | null
  gripString: string
  versionLabel: string
  heroTalent: string
  contentType: string
  stepFunction: string
  gripVersion: string
  talentString: string
  warcraftlogsUrl: string
  performanceNotes: string
}

// The values the update form starts with, which the client page used to set one
// by one after its load finished. A field the load did not set stays ''.
export function updateFormDefaults({ sequence: seq, currentVersion: version }: UpdatePageData): UpdateFormDefaults {
  const entries = seq ? normalizeCollectionEntries(seq.collection_sequences) : []
  const isCollection = entries.length > 0
  const defaults: UpdateFormDefaults = {
    isCollection,
    collectionEntries: seq && isCollection
      ? entries.map(entry => ({
          name: entry.name,
          steps: entry.steps ?? [],
          actions: entry.actions ?? null,
          stepFunction: entry.stepFunction ?? seq.step_function,
          talent_string: entry.talent_string ?? '',
          checked: true,
        }))
      : null,
    gripString: seq && isCollection ? seq.grip_string ?? '' : '',
    versionLabel: '',
    heroTalent: '',
    contentType: '',
    stepFunction: '',
    gripVersion: '',
    talentString: '',
    warcraftlogsUrl: '',
    performanceNotes: '',
  }
  if (!seq || !version) return defaults

  return {
    ...defaults,
    versionLabel: `v${version.version_number + 1}.0`,
    heroTalent: version.hero_talent ?? '',
    contentType: version.content_type ?? seq.content_type,
    stepFunction: version.step_function ?? seq.step_function,
    gripVersion: version.grip_version ?? seq.grip_version ?? '',
    // A collection carries a talent string on each entry, so the form's own
    // field is only filled for a single sequence.
    talentString: isCollection ? '' : version.talent_string ?? '',
    warcraftlogsUrl: version.warcraftlogs_url ?? '',
    performanceNotes: version.performance_notes ?? '',
  }
}
