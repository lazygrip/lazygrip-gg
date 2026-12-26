export type WowClass = {
  id: number
  name: string
  slug: string
  color: string
  specs: WowSpec[]
}

export type WowSpec = {
  id: number
  name: string
  role: 'tank' | 'healer' | 'dps'
  heroTalents: string[]
}

export type ContentType = 'raid' | 'mythic_plus' | 'pvp' | 'solo'

// Which client a sequence is for. Matches the check constraint in migration 050.
export type GameVersion = 'retail' | 'forever'
export type StepFunction = 'Sequential' | 'Priority' | 'Rev. Priority' | 'Random'

// Hierarchical decoded action tree -- mirrors the shape
// src/lib/workshop/emsDecoder.ts's normalizeGripActions() produces and
// src/components/sequence/ActionTree.tsx renders. Stored verbatim in the
// `actions` jsonb column added by migration 025, alongside the older flat
// `raw_steps` array. Nullable everywhere it appears: older rows saved before
// this column existed have no actions data, and every consumer falls back to
// rendering the flat SequenceStep[] for those rows. See migration 025 for why
// this exists -- raw_steps alone can't represent Loop/Repeat/If structure, so
// a sequence built from a repeating loop displayed with no indication it
// repeated at all.
export type ActionNode = {
  index: number
  // 'Step' is emsDecoder.ts's (native EMS/GRIP decode) name for a leaf
  // action node. 'Action'/'Repeat' are gseDecoder.ts's (legacy-program
  // conversion) names for the same role. Both are real and both appear in
  // live data depending on which decoder produced the tree -- see the
  // kind-naming note in src/components/sequence/ActionTree.tsx for the full
  // story of a bug this caused when only 'Action'/'Repeat' were listed here.
  kind: 'Loop' | 'Action' | 'Step' | 'Repeat' | 'If' | 'Pause' | 'Embed'
  depth: number
  label: string
  text?: string
  stepFunction?: string
  repeat?: number
  interval?: number
  variable?: string
  // Set on a block that its author switched off. The game skips it and everything inside it.
  disabled?: boolean
  // Which branch of its If block a child is in. Trees stored before 2026-12-26
  // can hold an If whose children do not say.
  branch?: 'then' | 'else'
  children?: ActionNode[]
}

// profiles.social_links (migration 030). All keys optional -- a creator may
// fill in none, one, or all of them. Unknown/extra keys are tolerated by the
// UI (just not rendered) rather than rejected, so a new platform can be
// added later without a migration touching stored rows.
export type SocialLinks = {
  discord?: string
  twitch?: string
  youtube?: string
  twitter?: string
  website?: string
}

export type Profile = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  battletag: string | null
  bio: string | null
  created_at: string
  // Set once the user completes the /welcome onboarding interstitial (custom
  // username + guidelines acknowledgment). Null until then. Added alongside
  // the has_completed_onboarding() DB function and the username-deadline policy.
  terms_accepted_at?: string | null
  // Added by migration 030 (creator profile redesign). banner_url mirrors
  // avatar_url's shape (a Supabase Storage public URL, nullable); social_links
  // defaults to '{}' at the DB level so it's always an object, never null, for
  // any row read after that migration. featured_sequence_id is a plain FK
  // with ON DELETE SET NULL -- "must be one of this profile's own published
  // sequences" is enforced in application code (profile Settings tab), not by
  // the database, since Postgres has no clean way to constrain a FK against a
  // sibling column's ownership.
  banner_url?: string | null
  social_links?: SocialLinks
  featured_sequence_id?: string | null
}

export type LinkedSequence = {
  id: string
  title: string
  slug: string
  content_type: ContentType
  class_name: string
  spec_name: string | null
  hero_talent: string | null
}

export type CollectionSequenceEntry = {
  name: string
  steps: SequenceStep[]
  // See ActionNode above. Optional -- collections published before migration
  // 025 (or any client that hasn't been updated to send it) simply omit this,
  // and the display falls back to `steps`.
  actions?: ActionNode[]
  stepFunction: string | null
  talent_string: string | null
}

export type Sequence = {
  id: string
  author_id: string
  title: string
  slug: string
  description: string | null
  class_id: number
  class_name: string
  spec_id: number | null
  spec_name: string | null
  content_type: ContentType
  hero_talent: string | null
  patch_version: string | null
  game_version: GameVersion
  grip_version: string | null
  step_function: StepFunction
  step_count: number | null
  grip_string: string | null
  raw_steps: SequenceStep[] | null
  // See ActionNode above. Mirrors the CURRENT version's actions tree (kept in
  // sync by the write RPCs as of migration 025). Null for rows saved before
  // that migration until their author re-saves.
  actions: ActionNode[] | null
  keybind_info: KeybindInfo | null
  talent_string: string | null
  warcraftlogs_url: string | null
  performance_notes: string | null
  view_count: number
  save_count: number
  comment_count: number
  // 'private' added by migration 029: finished but deliberately kept off the
  // public site, distinct from 'draft' (still being worked on). The
  // sequences SELECT RLS policy already treats anything non-'published' as
  // author-only, so this needed no security change, only the new value.
  status: 'draft' | 'published' | 'archived' | 'private'
  is_featured: boolean
  set_id: string | null
  collection_sequences: CollectionSequenceEntry[] | null
  current_version_id: string | null
  current_version_label: string | null
  // Original author as declared at creation time (from the export blob or the
  // author-lock system). Not the same as the posting account -- see `author`
  // below. Immutable after creation; edit RPCs never touch this column.
  // Optional rather than required: not every Sequence-typed object in the
  // codebase is guaranteed to be constructed from a full Supabase row.
  original_author?: string | null
  created_at: string
  updated_at: string
  // Joined fields
  author?: Profile
  avg_score?: number
  rating_count?: number
  user_has_saved?: boolean
  user_rating?: number
  linked_sequence?: LinkedSequence | null
}

export type SequenceStep = {
  index: number
  text: string
  char_count: number
  label?: string
  // Set on a step that does not run, because the author switched it or a block
  // around it off. Lists stored before 2026-12-26 do not say.
  disabled?: boolean
}

export type KeybindInfo = {
  keyPress: string
  keyRelease: string
}

export type Rating = {
  id: string
  sequence_id: string
  user_id: string
  score: number
  created_at: string
}

export type Comment = {
  id: string
  sequence_id: string
  author_id: string
  parent_id: string | null
  body: string
  is_deleted: boolean
  // Added by migration 012, alongside comments.source's default of 'web'
  // and comments.discord_message_id -- present on every row since that
  // migration, this type just hadn't caught up until now (2026-08-11).
  source: 'web' | 'discord'
  discord_message_id: string | null
  created_at: string
  updated_at: string
  author?: Profile
  replies?: Comment[]
}

export type Save = {
  id: string
  sequence_id: string
  user_id: string
  created_at: string
}

export type SequenceVersion = {
  id: string
  sequence_id: string
  version_number: number
  version_label: string
  grip_string: string
  raw_steps: SequenceStep[] | null
  // See ActionNode above and Sequence.actions. This version's own tree,
  // independent of whichever version happens to be `current`.
  actions: ActionNode[] | null
  // Added by migration 028, alongside sequences.collection_sequences (see
  // CollectionSequenceEntry above). Null on every version row published
  // before that migration and on any non-collection version -- a version
  // is one or the other, never both, mirroring how sequences.raw_steps and
  // sequences.collection_sequences are mutually exclusive on the parent
  // row today.
  collection_sequences: CollectionSequenceEntry[] | null
  changelog: string | null
  author_id: string
  hero_talent: string | null
  content_type: string | null
  step_function: string | null
  grip_version: string | null
  talent_string: string | null
  warcraftlogs_url: string | null
  performance_notes: string | null
  created_at: string
}

// Filter/search types
export type SequenceFilters = {
  class_id?: number
  spec_id?: number
  spec_name?: string
  content_type?: ContentType
  grip_version?: string
  patch_version?: string
  // Matches the family of a patch (12.1 matches 12.1 and 12.1.5, not 12.0.7). Used by the
  // homepage leaderboard; the Browse filter keeps the exact patch the visitor picked.
  patch_family?: string
  game_version?: GameVersion
  search?: string
  sort?: 'recent' | 'top_rated' | 'most_viewed' | 'most_saved'
  page?: number
  limit?: number
}

// What the browse listing fetches per row: the fields SequenceCard and the homepage
// leaderboard actually read, and nothing else. BROWSE_CARD_COLUMNS in
// src/lib/browse-query.ts is the matching select list, and the two are held equal at
// compile time there in both directions. Issue #24: the listing used to select `*`,
// which carried grip_string, raw_steps, actions and collection_sequences for every
// card into the server render and into the serialized props in the page HTML.
export type BrowseSequence = Pick<
  Sequence,
  | 'id'
  | 'slug'
  | 'title'
  | 'description'
  | 'class_id'
  | 'class_name'
  | 'spec_name'
  | 'content_type'
  | 'patch_version'
  | 'game_version'
  | 'grip_version'
  | 'current_version_label'
  | 'view_count'
  | 'save_count'
  | 'comment_count'
  | 'avg_score'
  | 'rating_count'
  | 'created_at'
  | 'updated_at'
> & {
  author?: Pick<Profile, 'username' | 'display_name'>
}

export type PaginatedResponse<T> = {
  data: T[]
  count: number
  page: number
  totalPages: number
}
