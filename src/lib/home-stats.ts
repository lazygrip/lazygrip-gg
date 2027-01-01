import { createPublicClient } from '@/lib/supabase/public'
import { buildBrowseQuery } from '@/lib/browse-query'
import { DEFAULT_GAME_VERSION } from '@/lib/wow-data'
import { patchFamily } from '@/lib/patches'
import type { BrowseSequence, GameVersion, Sequence } from '@/types'

export type HomeStats = {
  sequenceCount: number
  classCount: number
  memberCount: number
  viewCount: number
}

export type TopCreator = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  avatar_color: string | null
  sequenceCount: number
  totalViews: number
}

// Real numbers for the homepage stat block, not placeholder copy. Same cookie-free
// public client pattern as browse-server.ts, so this stays cacheable rather than
// opting the homepage into dynamic rendering. Returns null on any failure so the
// page can omit the stat block rather than render zeros or stale-looking numbers.
// A Postgres function that has not been created yet. PostgREST answers PGRST202
// for "could not find the function in the schema cache", which is exactly the
// state between this code deploying and @slowdog-dev applying migration 035 --
// migrations here are applied by hand, so that window is real and can be hours.
// Every RPC call below falls back to the old in-JS path on this code alone, so
// the homepage is correct in both orders. Any OTHER error is a real failure and
// is treated as one.
const FUNCTION_MISSING = 'PGRST202'

function isMissingFunction(error: { code?: string } | null): boolean {
  return error?.code === FUNCTION_MISSING
}

export async function fetchHomeStats(): Promise<HomeStats | null> {
  try {
    const supabase = createPublicClient()

    // Audit F7.5. The old path below fetched view_count for EVERY published
    // sequence and class_name for EVERY published sequence with no .limit(),
    // then summed and de-duped in JS. PostgREST truncates past its row cap and
    // returns NO error, so those two numbers would quietly stop being right
    // with nothing to notice it by -- while sequenceCount, which comes from
    // { count: 'exact' }, stayed correct. One query, two numbers, disagreeing.
    const { data: agg, error: aggError } = await supabase.rpc('home_stats')
    if (!aggError) {
      const row = Array.isArray(agg) ? agg[0] : agg
      if (row) {
        return {
          sequenceCount: Number(row.sequence_count ?? 0),
          classCount: Number(row.class_count ?? 0),
          memberCount: Number(row.member_count ?? 0),
          viewCount: Number(row.view_count ?? 0),
        }
      }
    } else if (!isMissingFunction(aggError)) {
      return null
    }

    // Fallback only. Retained verbatim so the page keeps working before 035 is
    // applied; it carries the truncation defect the RPC exists to remove, which
    // is acceptable for a window measured in hours and not acceptable as the
    // permanent path.
    const [sequences, classes, members] = await Promise.all([
      supabase
        .from('sequences')
        .select('view_count', { count: 'exact' })
        .eq('status', 'published'),
      supabase
        .from('sequences')
        .select('class_name')
        .eq('status', 'published'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
    ])

    if (sequences.error || classes.error || members.error) return null

    const classCount = new Set((classes.data ?? []).map(row => row.class_name)).size
    const viewCount = (sequences.data ?? []).reduce((sum, row) => sum + (row.view_count ?? 0), 0)

    return {
      sequenceCount: sequences.count ?? 0,
      classCount,
      memberCount: members.count ?? 0,
      viewCount,
    }
  } catch {
    return null
  }
}

// How many of the six leaderboard rows one creator can hold. Without a cap, whoever has
// the most sequences on the current patch can fill the whole list on volume alone.
export const TOP_SEQUENCES_PER_AUTHOR = 2

// How many candidate rows are pulled before the cap is applied, so the cap has enough
// other creators to draw from.
const TOP_SEQUENCES_CANDIDATES = 40

type HasAuthor = { author?: { username?: string | null } | null }

/**
 * Takes the first `limit` rows of an already ranked list while letting any one author hold
 * at most `perAuthor` of them. If that leaves the list short (fewer creators than
 * limit / perAuthor), the best remaining rows are added after the capped ones in ranked
 * order, so the leaderboard is never left with empty slots just to satisfy the cap and a
 * row that went over the cap never sits above one that did not.
 */
export function capPerAuthor<T extends object>(ranked: T[], limit: number, perAuthor: number): T[] {
  const kept: T[] = []
  const overflow: T[] = []
  const counts = new Map<string, number>()
  ranked.forEach((row, index) => {
    const key = (row as HasAuthor).author?.username ?? `row-${index}`
    const n = counts.get(key) ?? 0
    if (n < perAuthor) {
      counts.set(key, n + 1)
      kept.push(row)
    } else {
      overflow.push(row)
    }
  })
  return [...kept, ...overflow].slice(0, limit)
}

// Powers the homepage "Top Sequences" leaderboard, built on the same query the browse page
// uses (buildBrowseQuery), so "most viewed" means one thing on both. Three rules decide who
// appears, and the section heading states the first two so a visitor can see them:
//
//  1. Patch family. Only sequences tagged with the current patch's family count (12.1 and
//     12.1.5 together when the current patch is 12.1.7), so a point release does not wipe
//     every working sequence off the board and a sequence is not ranked on views it earned
//     a whole season ago. The family comes from site_config.current_patch.
//  2. A per-author cap (TOP_SEQUENCES_PER_AUTHOR), so volume cannot fill the board.
//  3. Ranked by view_count, which is a lifetime total. That favors older sequences within
//     the family. A fairer measure is views over a recent window, which needs a read path
//     onto sequence_view_daily that does not exist yet (its RLS only lets an author read
//     their own rows), so it is not done here.
//
// Falls back to an unscoped most-viewed list when no patch is configured or nothing is
// tagged in the family yet, so the section never goes empty. Returns an empty list on
// failure: the section just omits itself, same fallback shape as fetchHomeStats.
export async function fetchTrendingSequences(
  limit = 6
): Promise<{ family: string | null; sequences: BrowseSequence[] }> {
  try {
    const supabase = createPublicClient()
    const { data: config } = await supabase.from('site_config').select('current_patch').eq('id', true).single()
    const family = patchFamily(config?.current_patch ?? null)

    const fetchRanked = async (scopeToFamily: boolean) => {
      const filters = scopeToFamily && family
        ? { sort: 'most_viewed' as const, limit: TOP_SEQUENCES_CANDIDATES, patch_family: family }
        : { sort: 'most_viewed' as const, limit: TOP_SEQUENCES_CANDIDATES }
      const { data, error } = await buildBrowseQuery(supabase, filters)
      return error ? null : data ?? []
    }

    if (family) {
      const scoped = await fetchRanked(true)
      if (scoped === null) return { family: null, sequences: [] }
      if (scoped.length > 0) {
        return { family, sequences: capPerAuthor(scoped, limit, TOP_SEQUENCES_PER_AUTHOR) }
      }
    }
    // No patch configured, or the day a new season is set and nothing is tagged with it yet.
    const unscoped = await fetchRanked(false)
    return { family: null, sequences: capPerAuthor(unscoped ?? [], limit, TOP_SEQUENCES_PER_AUTHOR) }
  } catch {
    return { family: null, sequences: [] }
  }
}

// Powers the homepage "Top Creators" leaderboard and the /creators directory page
// (which calls this with a much higher limit and no slice, effectively "everyone").
// Ranked by summed view_count across a creator's published sequences -- same metric
// "Top sequences" already ranks by, so the two leaderboards on the homepage tell one
// consistent story instead of two different definitions of "top."
//
// Aggregated in JS off a single fetch of (author_id, view_count) rather than a SQL
// GROUP BY, matching fetchHomeStats' existing pattern above for the same reason: this
// runs through the public/cacheable client and Supabase's JS query builder has no
// clean way to express "sum grouped by author, joined to profiles, ordered by the
// sum" in one call. At this site's scale that's one lightweight query plus one
// profiles lookup, not a real cost.
//
// Creators with zero published sequences never appear -- there's nothing to group,
// since the source query itself is scoped to status='published'. That's correct: a
// private or draft-only account has nothing to rank on a public leaderboard.
export async function fetchTopCreators(limit = 15): Promise<TopCreator[]> {
  try {
    const supabase = createPublicClient()

    // Audit F7.5, the third of the three. `limit` bounded the RANKED OUTPUT and
    // not the source query, so /creators passing 500 did not bound the fetch at
    // all -- it pulled (author_id, view_count) for every published sequence and
    // grouped in JS, with the same silent truncation as fetchHomeStats.
    const { data: rankedRows, error: rankError } = await supabase.rpc('top_creators', {
      p_limit: limit,
    })
    if (!rankError) {
      return ((rankedRows ?? []) as Array<{
        id: string
        username: string | null
        display_name: string | null
        avatar_url: string | null
        avatar_color: string | null
        sequence_count: number | string
        total_views: number | string
      }>)
        .filter(row => typeof row.username === 'string' && row.username.length > 0)
        .map(row => ({
          id: row.id,
          username: row.username as string,
          display_name: row.display_name ?? null,
          avatar_url: row.avatar_url ?? null,
          avatar_color: row.avatar_color ?? null,
          // count() and sum() come back as bigint, which supabase-js hands over
          // as a STRING once it exceeds what JSON can carry safely -- and as a
          // number below that. Number() on both is the only shape that is right
          // in both cases; `row.total_views as number` would compile and then
          // sort lexicographically once the site gets popular enough for it to
          // matter, which is the worst possible moment to find out.
          sequenceCount: Number(row.sequence_count ?? 0),
          totalViews: Number(row.total_views ?? 0),
        }))
    }
    if (!isMissingFunction(rankError)) return []

    // Fallback only, until 035 is applied. See fetchHomeStats.
    const { data: sequences, error: seqError } = await supabase
      .from('sequences')
      .select('author_id, view_count')
      .eq('status', 'published')
    if (seqError || !sequences) return []

    const byAuthor = new Map<string, { sequenceCount: number; totalViews: number }>()
    for (const row of sequences) {
      if (!row.author_id) continue
      const entry = byAuthor.get(row.author_id) ?? { sequenceCount: 0, totalViews: 0 }
      entry.sequenceCount += 1
      entry.totalViews += row.view_count ?? 0
      byAuthor.set(row.author_id, entry)
    }

    const ranked = Array.from(byAuthor.entries())
      .sort((a, b) => b[1].totalViews - a[1].totalViews)
      .slice(0, limit)
    if (ranked.length === 0) return []

    const { data: profiles, error: profError } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, avatar_color')
      .in('id', ranked.map(([authorId]) => authorId))
    if (profError || !profiles) return []

    // .in() doesn't preserve order, so the final ordering comes from `ranked`
    // (already sorted by views), not from whatever order profiles came back in.
    const profileById = new Map(profiles.map(p => [p.id, p]))
    return ranked
      .map(([authorId, stats]) => {
        const profile = profileById.get(authorId)
        if (!profile || !profile.username) return null
        return {
          id: authorId,
          username: profile.username,
          display_name: profile.display_name ?? null,
          avatar_url: profile.avatar_url ?? null,
          avatar_color: profile.avatar_color ?? null,
          sequenceCount: stats.sequenceCount,
          totalViews: stats.totalViews,
        }
      })
      .filter((c): c is TopCreator => c !== null)
  } catch {
    return []
  }
}

// How many cards one creator can hold in each homepage ticker row.
export const TICKER_PER_AUTHOR = 3

// How many rows a ticker reads before the cap is applied. It has to be well past one creator's
// bulk upload of a few dozen, or everyone else never makes it into the candidates.
const TICKER_CANDIDATES = 500

// Fewest cards in one pass of a ticker. The loop shows a blank stretch when a pass is narrower
// than the screen, which a capped row with only a few creators would be.
export const TICKER_MIN_CARDS = 12

/**
 * Keeps newest-first rows to `perAuthor` per creator, then trims to `limit`. Unlike capPerAuthor
 * there is no backfill, so a short row stays short rather than filling back up with one person.
 * When only one creator has anything to show, the cap does not apply.
 */
export function capTicker<T extends { author_id?: string | null }>(rows: T[], limit: number, perAuthor = TICKER_PER_AUTHOR): T[] {
  if (new Set(rows.map(row => row.author_id)).size <= 1) return rows.slice(0, limit)
  const counts = new Map<string | null | undefined, number>()
  return rows
    .filter(row => {
      const n = counts.get(row.author_id) ?? 0
      counts.set(row.author_id, n + 1)
      return n < perAuthor
    })
    .slice(0, limit)
}

/** Repeats a ticker's cards, whole passes only, until there are at least `min` of them. */
export function repeatToFill<T>(items: T[], min = TICKER_MIN_CARDS): T[] {
  if (items.length === 0) return []
  const out = [...items]
  while (out.length < min) out.push(...items)
  return out
}

// Powers the homepage activity ticker — most recently posted sequences, newest first, capped per
// creator (see capTicker).
// excludePatch lets the "previous patches" row skip whatever the "current patch" row is
// already showing, so the two tickers never duplicate the same sequence.
export async function fetchRecentSequences(
  limit = 10,
  excludePatch?: string | null,
  gameVersion: GameVersion = DEFAULT_GAME_VERSION,
): Promise<Sequence[]> {
  try {
    const supabase = createPublicClient()
    let query = supabase
      .from('sequences')
      .select('id, title, slug, class_id, class_name, created_at, author_id')
      .eq('status', 'published')
      // One client per row. Without this, a Forever sequence posted through the form (which carries
      // the current retail patch by default) would show up in the retail rows.
      .eq('game_version', gameVersion)
      .order('created_at', { ascending: false })
      .limit(TICKER_CANDIDATES)
    if (excludePatch) query = query.neq('patch_version', excludePatch)
    const { data, error } = await query
    if (error) return []
    return capTicker((data ?? []) as Sequence[], limit)
  } catch {
    return []
  }
}

// A retail patch number written in a title, e.g. "12.2" or "12.0.7". A leading letter or digit rules
// it out, so a sequence's own version ("V12.1") is not read as a patch.
const TITLE_PATCH = /(?<![\w.])1\d\.\d{1,2}(?:\.\d{1,2})?(?!\d)/g

/**
 * False when a title contradicts the row's patch, whatever the sequence is tagged: it says PTR, or it
 * names patches and none of them is in the row's patch family. Authors pick the tag by hand, and a
 * "12.2 PTR" build tagged 12.1.7 showed up under Current Patch 12.1.7.
 */
export function titleFitsPatch(title: string, patch: string): boolean {
  if (/\bPTR\b/i.test(title)) return false
  const named = title.match(TITLE_PATCH) ?? []
  return named.length === 0 || named.some(version => patchFamily(version) === patchFamily(patch))
}

// Powers the homepage "current patch" ticker row — reads the live current_patch out of
// site_config (same source of truth the browse page and sequence-detail staleness check
// use) rather than hardcoding a patch string, so this never drifts when an admin bumps it.
// Returns the patch string alongside the sequences so the row label can say what patch it
// actually means instead of a vague "Current". isCurrent says whether that patch is the stored
// current patch, so the label never calls an older patch "Current" while a newer one is set.
//
// The row only switches to the current patch once TICKER_MIN_CURRENT sequences carry it. The day
// a new patch is set (12.1.7 on 2026-12-01) one or two early re-tags would otherwise replace a
// full row of working sequences with a nearly empty one, so until enough authors have re-tagged
// the row keeps showing the newest patch that has a full row. Authors choose a sequence's patch,
// so a re-tag is the only thing that moves a sequence onto the current patch's row.
export const TICKER_MIN_CURRENT = 6

export async function fetchCurrentPatchTicker(
  limit = 10,
): Promise<{ patch: string | null; sequences: Sequence[]; isCurrent: boolean }> {
  try {
    const supabase = createPublicClient()
    const { data: config } = await supabase.from('site_config').select('current_patch').eq('id', true).single()
    const patch = config?.current_patch ?? null
    if (!patch) return { patch: null, sequences: [], isCurrent: false }

    const fetchForPatch = (p: string) =>
      supabase
        .from('sequences')
        // !sequences_author_id_fkey: see browse-query.ts's buildBrowseQuery for why this
        // hint is required as of migration 030 (two FKs now exist between sequences and
        // profiles, so an unqualified embed is ambiguous to PostgREST).
        .select('id, title, slug, class_id, class_name, view_count, created_at, author_id, author:profiles!sequences_author_id_fkey(username, display_name)')
        .eq('status', 'published')
        .eq('patch_version', p)
        .eq('game_version', DEFAULT_GAME_VERSION)
        .order('created_at', { ascending: false })
        .limit(TICKER_CANDIDATES)

    const onPatch = (rows: unknown, p: string) =>
      ((rows ?? []) as Sequence[]).filter(row => titleFitsPatch(row.title, p))

    const { data, error } = await fetchForPatch(patch)
    if (error) return { patch, sequences: [], isCurrent: true }
    // The threshold below counts tagged sequences before the cap. The cap only trims what is shown.
    const currentRows = onPatch(data, patch)
    if (currentRows.length >= Math.min(TICKER_MIN_CURRENT, limit)) {
      return { patch, sequences: capTicker(currentRows, limit), isCurrent: true }
    }

    // Too few sequences are tagged with the current patch yet (the day a new patch is set,
    // say), so show the newest patch that does have published sequences, labelled with that
    // patch instead of a nearly empty row captioned with a patch hardly anyone has posted on.
    const { data: patchRows } = await supabase
      .from('sequences')
      .select('patch_version')
      .eq('status', 'published')
      .not('patch_version', 'is', null)
    const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
    const newest = Array.from(new Set((patchRows ?? []).map(r => r.patch_version as string)))
      .filter(v => v && v !== patch)
      .sort((a, b) => collator.compare(b, a))[0]
    // With nowhere better to fall back to, a short current-patch row still beats an empty one.
    if (!newest) return { patch, sequences: capTicker(currentRows, limit), isCurrent: true }
    const fallback = await fetchForPatch(newest)
    if (fallback.error) return { patch, sequences: capTicker(currentRows, limit), isCurrent: true }
    return { patch: newest, sequences: capTicker(onPatch(fallback.data, newest), limit), isCurrent: false }
  } catch {
    return { patch: null, sequences: [], isCurrent: false }
  }
}
