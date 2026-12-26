'use client'
import { useEffect, useEffectEvent, useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Copy, Check, Bookmark, ExternalLink, ChevronDown, ChevronUp, Pencil, Trash2, CornerDownRight, Link2, Link2Off, Wrench } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import GameVersionControl from '@/components/sequence/GameVersionControl'
import { Sequence, Comment, SequenceVersion, LinkedSequence, CollectionSequenceEntry } from '@/types'
import { getClassColor, CONTENT_TYPES, getGameVersionLabel } from '@/lib/wow-data'
import { formatDistanceToNow } from 'date-fns'
import { describeSequenceAge } from '@/lib/sequence-dates'
import { sequenceTagline } from '@/lib/sequence-seo'
import RenderedContent from '@/components/editor/RenderedContent'
import { sanitizeWarcraftLogsUrl } from '@/lib/url-safety'
import { normalizeCollectionEntries } from '@/lib/collection-entries'
import { playedSteps } from '@/lib/sequence-steps'
import type { SequencePageResult } from '@/lib/sequence-server'
import { useUsernameGate } from '@/lib/useUsernameGate'
import { trackEvent } from '@/lib/analytics'
import PostingEligibilityChecklist from '@/components/PostingEligibilityChecklist'
import DiscordLinkPrompt from '@/components/sequence/DiscordLinkPrompt'
import ActionTreeView, { countActionSteps } from '@/components/sequence/ActionTree'
import CopyButton, { copyToClipboard } from '@/components/ui/CopyButton'

const SITE_OWNER_ID = 'c2374192-e541-4636-9baf-84fc192cff52'

// Every comment insert on this page goes through POST /api/comments rather
// than through supabase.from('comments').insert directly. The write itself is
// unchanged -- the route uses the caller's own session client, so the same RLS
// policy still decides it -- but a server-side insert is the only place the
// Discord comment relay can be fired from without trusting the browser to
// make a second call it could simply skip. Design doc section 13.2.
//
// Returns the inserted row in the same shape the old .select('*, author:
// profiles(*)') produced, so the optimistic state updates below are unchanged.
// Returns null on failure, having already logged it, because all three call
// sites treated an insert error the same way: log and leave the UI alone.
async function insertComment(args: {
  sequenceId: string
  body: string
  parentId?: string
}): Promise<Comment | null> {
  try {
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sequenceId: args.sequenceId,
        body: args.body,
        ...(args.parentId ? { parentId: args.parentId } : {}),
      }),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok || !json?.ok) {
      console.error('Comment insert error:', json?.error ?? res.status)
      return null
    }
    // Only fires once the insert actually landed (json.ok, past the res.ok
    // check above) -- a validation failure or a network error never reaches
    // this line, so this event means a real comment exists, not an attempt.
    trackEvent('comment_posted', { is_reply: !!args.parentId })
    return json.comment as Comment
  } catch (err) {
    console.error('Comment insert error:', err)
    return null
  }
}

function nestComments(flat: Comment[]): Comment[] {
  const map = new Map<string, Comment>()
  const roots: Comment[] = []
  flat.forEach(c => map.set(c.id, { ...c, replies: [] }))
  map.forEach(c => {
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.replies!.push(c)
    } else {
      roots.push(c)
    }
  })
  return roots
}

function deriveSelectedVersion(seq: Sequence, versionData: SequenceVersion[]): SequenceVersion {
  if (versionData.length > 0) {
    return versionData.find(v => v.id === seq.current_version_id) ?? versionData[0]
  }
  return {
    id: seq.id,
    sequence_id: seq.id,
    version_number: 1,
    version_label: 'v1.0',
    grip_string: seq.grip_string ?? '',
    raw_steps: seq.raw_steps ?? null,
    actions: seq.actions ?? null,
    // Same reasoning as raw_steps/actions just above: no real version row
    // exists yet, so the synthetic stand-in mirrors whatever the live
    // sequences row currently holds. See CollectionSequenceEntry and
    // migration 028 -- collections published before that migration have no
    // sequence_versions row at all, so this is the only place their bundle
    // content is available from until an author publishes a real version.
    collection_sequences: seq.collection_sequences ?? null,
    changelog: null,
    author_id: seq.author_id,
    hero_talent: seq.hero_talent ?? null,
    content_type: seq.content_type ?? null,
    step_function: seq.step_function ?? null,
    grip_version: seq.grip_version ?? null,
    talent_string: seq.talent_string ?? null,
    warcraftlogs_url: seq.warcraftlogs_url ?? null,
    performance_notes: seq.performance_notes ?? null,
    created_at: seq.created_at,
  }
}

export default function SequencePageClient({ initial }: { initial?: SequencePageResult }) {
  const seeded = initial && initial.status === 'ok' ? initial.data : null
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  const [sequence, setSequence] = useState<Sequence | null>(seeded?.sequence ?? null)
  const [versions, setVersions] = useState<SequenceVersion[]>(seeded?.versions ?? [])
  const [selectedVersion, setSelectedVersion] = useState<SequenceVersion | null>(
    seeded ? deriveSelectedVersion(seeded.sequence, seeded.versions) : null)
  const [comments, setComments] = useState<Comment[]>(seeded ? nestComments(seeded.comments) : [])
  const [loading, setLoading] = useState(!initial || initial.status === 'unavailable')
  const [copied, setCopied] = useState(false)
  const [showAllSteps, setShowAllSteps] = useState(false)
  const [activeCollectionTab, setActiveCollectionTab] = useState(0)
  const [userRating, setUserRating] = useState<number | null>(null)
  const [hoveredRating, setHoveredRating] = useState<number | null>(null)
  const [pendingTags, setPendingTags] = useState<string[]>([])
  const [tagNote, setTagNote] = useState('')
  const [selectedScore, setSelectedScore] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [tagsSubmitted, setTagsSubmitted] = useState(false)
  const [tagBreakdown, setTagBreakdown] = useState<{ tag: string; count: number }[]>([])
  const [commentText, setCommentText] = useState('')
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [user, setUser] = useState<any>(null)
  const [saved, setSaved] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [versionToDelete, setVersionToDelete] = useState<string | null>(null)
  const [deletingVersion, setDeletingVersion] = useState(false)
  // Username gate: shows the modal when a comment/reply/rating is attempted
  // without a custom username set. Dismissing the modal ("Not now") leaves
  // whatever was typed in place -- commentText/replyText/selectedScore are
  // untouched -- so nothing typed is lost, only the submit is blocked.
  const [showUsernameModal, setShowUsernameModal] = useState(false)
  // Which action was blocked and should be retried once the checklist
  // reports every condition satisfied. 'reply' carries its own parentId
  // separately (replyingTo, already tracked elsewhere) rather than needing
  // a second field here, since only one reply box can be open at a time.
  const [pendingGatedAction, setPendingGatedAction] = useState<'comment' | 'reply' | 'rating' | null>(null)
  const { checkGate } = useUsernameGate()

  // ST/MT linking state
  const [linkedSequence, setLinkedSequence] = useState<LinkedSequence | null>(seeded?.linkedSequence ?? null)
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [linkSlug, setLinkSlug] = useState('')
  const [linkLoading, setLinkLoading] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [unlinkLoading, setUnlinkLoading] = useState(false)

  // Site-wide current patch, for the staleness indicator (MFDOOM feature request)
  const [currentPatch, setCurrentPatch] = useState<string | null>(seeded?.currentPatch ?? null)

  const supabaseRef = useRef(createClient())
  const supabase = supabaseRef.current
  // Guards the hash-scroll effect below to firing once. Comments re-render
  // on every post/edit/delete (setComments), and without this the effect
  // would re-run and yank the page back to the linked comment every time,
  // which is not what "arrived via a link" means after the first arrival.
  // Tracks the hash string itself, not just a boolean -- SequencePageClient
  // is keyed by slug (page.tsx: key={params.slug}) so it fully remounts
  // between different sequences, but two different comment links pointing
  // at the *same* sequence in one session would share this ref if it were
  // just a boolean, silently blocking the second click's scroll.
  const scrolledToHashRef = useRef<string | null>(null)

  // One timestamp per mount, for the staleness banner further down.
  //
  // That line read `Date.now()` in the render body until 2026-09-17, which makes
  // the render non-idempotent: two renders of the same sequence can disagree, and
  // across a midnight boundary they would. The banner is informational and does not
  // tick, so the right shape is one reading taken when the component mounts. A lazy
  // useState initializer is what "once per mount" is spelled as.
  const [renderedAt] = useState(() => Date.now())

  // The four loaders below sit ABOVE the effects that call them, which is not a
  // style choice. A function declaration is hoisted, so an effect declared earlier
  // can call one and it works, but the effect binds the name before the declaration
  // -- which is what react-hooks/immutability reports as "accessed before it is
  // declared". Declaring first removes the report and the class of bug behind it.
  // Bodies are unchanged; the effects below are where they always were, so hook
  // order is untouched.
  //
  // supabase-js query builders are lazy thenables: the request is only issued when the builder
  // is awaited or .then()-ed. A bare `supabase.rpc(...)` statement builds the request and drops
  // it on the floor, which is why view counting silently stopped. Measured 2026-07-29 on
  // production and on a local production build: zero /rest/v1/rpc/increment_view_count requests
  // on a seeded page load, and view_count did not move across a full load. Calling the RPC
  // directly returned 204 and incremented, so only the client call site was at fault. Keep the
  // await, or this stops counting again with no visible symptom.
  async function countSeededView(sequenceId: string) {
    const { error } = await supabase.rpc('increment_view_count', { seq_id: sequenceId })
    if (error) console.error('Failed to increment view count:', error)
  }

  async function fetchCurrentPatch() {
    const { data, error } = await supabase
      .from('site_config')
      .select('current_patch')
      .single()
    if (error) {
      console.error('Failed to fetch current_patch:', error)
      return
    }
    setCurrentPatch(data?.current_patch ?? null)
  }

  async function fetchSequence(opts: { silent?: boolean; countView?: boolean } = {}) {
    if (!opts.silent) setLoading(true)
    const { data: seq } = await supabase
      .from('sequences')
      // !sequences_author_id_fkey: required as of migration 030 -- see
      // sequence-server.ts's fetchSequencePage for the full explanation of
      // why an unqualified profiles(...) embed off sequences now fails.
      //
      // `author:profiles!sequences_author_id_fkey(*)` until 2026-09-18. This
      // embed and the comments one below SURVIVED migration 034's narrowing
      // pass: 034's header cites this file at :308 and :319, neither of which
      // held a select by the time it merged, so the two live ones were never
      // touched. 034 is unapplied as of 2026-09-18 and MUST NOT be applied
      // against the code as it stood -- `select=*` expands to every column at
      // parse time and needs SELECT on every one of them, so under 034's
      // column-scoped grant both embeds return `permission denied for table
      // profiles`. fetchSequence runs from a useEffect keyed on [slug] with no
      // auth guard, i.e. for every signed-out visitor, and on a cache-seeded
      // load it is the BACKGROUND reconcile -- the server content renders and
      // comments and versions just never appear.
      //
      // The column list is measured from this file's consumers, not copied from
      // 034's header. `username` is read at :1059-1069. `display_name` is read
      // by NOTHING here, and is kept anyway because this row overwrites
      // `seeded.sequence`, which sequence-server.ts:46 fetches WITH
      // display_name because sequences/[slug]/page.tsx:148 builds the JSON-LD
      // author name from it. Dropping it would make the reconcile quietly
      // narrower than the seed it replaces -- a field present on a warm load
      // and absent after reconcile is the failure mode nothing here would
      // report. Both columns are in 034's anon grant.
      // src/lib/profiles-embed-grants.test.ts asserts this for the whole tree
      // rather than by line number, which is what let the two survive.
      .select('*, author:profiles!sequences_author_id_fkey(username, display_name)')
      .eq('slug', slug)
      .eq('status', 'published')
      .single()

    if (seq) {
      setSequence(seq)
      if (opts.countView !== false) await supabase.rpc('increment_view_count', { seq_id: seq.id })

      const { data: cmts } = await supabase
        .from('comments')
        // `author:profiles(*)` until 2026-09-18, the second embed 034's pass
        // missed -- see the explanation on the sequences select above.
        // Unqualified on purpose: comments has a single FK to profiles, so
        // there is no ambiguity to hint past.
        //
        // username only, and it is the whole list the consumers read: the
        // avatar initial at :2069, the profile link and label at :2074-2083,
        // and the reply placeholder at :2197. This also makes the fetched rows
        // shape-identical to the optimistic ones, which come back from
        // api/comments/route.ts's `author:profiles(username)` -- the two were
        // out of step from 2026-09-17 until this edit.
        .select('*, author:profiles(username)')
        .eq('sequence_id', seq.id)
        .eq('is_deleted', false)
        .order('created_at', { ascending: true })

      setComments(nestComments(cmts || []))

      const { data: versionData } = await supabase
        .from('sequence_versions')
        .select('*')
        .eq('sequence_id', seq.id)
        .order('version_number', { ascending: false })

      setVersions(versionData ?? [])
      setSelectedVersion(deriveSelectedVersion(seq, versionData ?? []))

      if (seq.set_id) {
        const { data: linked } = await supabase
          .from('sequences')
          .select('id, title, slug, content_type, class_name, spec_name, hero_talent')
          .eq('set_id', seq.set_id)
          .eq('status', 'published')
          .neq('id', seq.id)
          .limit(1)
          .single()

        if (linked) setLinkedSequence(linked)
      }
    }
    setLoading(false)
  }

  async function fetchTagBreakdown(sequenceId: string) {
    const { data, error } = await supabase
      .from('ratings')
      .select('reason_tags')
      .eq('sequence_id', sequenceId)
      .not('reason_tags', 'is', null)
    if (error) { console.error('Tag breakdown fetch error:', error); return }
    const tally = new Map<string, number>()
    ;(data || []).forEach(row => {
      (row.reason_tags || []).forEach((tag: string) => {
        tally.set(tag, (tally.get(tag) ?? 0) + 1)
      })
    })
    setTagBreakdown(
      Array.from(tally.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
    )
  }

  // An Effect Event, so the effect below still runs once per slug. seeded is a new
  // object whenever the server re-renders this page, and as a dependency it would
  // fetch and count the view again.
  const loadPage = useEffectEvent(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    if (seeded) {
      countSeededView(seeded.sequence.id)
      // The page may have been served from cache. Reconcile in the background: no
      // skeleton, no second view count, just fresh comments, versions and rating.
      fetchSequence({ silent: true, countView: false })
    } else {
      fetchSequence()
    }
    fetchCurrentPatch()
  })
  useEffect(() => {
    loadPage()
  }, [slug])

  const loadTagBreakdown = useEffectEvent((sequenceId: string) => fetchTagBreakdown(sequenceId))
  useEffect(() => {
    if (sequence && user && user.id === sequence.author_id) {
      loadTagBreakdown(sequence.id)
    }
  }, [sequence, user])

  // Scroll-to-comment for links like /sequences/[slug]#comment-<id>, e.g.
  // from the "comments by this creator" list on a public profile page.
  //
  // SECOND REWORK 2026-08-11 after the retry-loop version still didn't
  // scroll on a real click-through. Root cause this time, confirmed against
  // Next.js's own docs (github.com/vercel/next.js#44295 is the same class
  // of bug reported against Link's hash handling): Next's <Link> intercepts
  // hash navigation and runs its own one-shot scroll-to-hash pass right
  // after the route change, walking the DOM for a matching, visible,
  // scrollable element. If that element isn't there yet -- which it never
  // is here, since comments load client-side after the route change, not
  // before -- Next's built-in pass finds nothing and does not retry. My own
  // effect was meant to be the retry, but it depended on window.location.hash,
  // and hash reliability on a Link-driven soft navigation (vs. a hard
  // reload) is exactly the inconsistency reported in that same Next.js
  // issue. Reading the hash once on mount isn't safe to assume here.
  //
  // Fix: read the hash from both window.location.hash AND, as a fallback,
  // parse it out of document.location.href directly (some soft-navigation
  // paths update the visible URL bar without location.hash reflecting it
  // synchronously on first read). Also fixed the retry loop leaking
  // multiple concurrent timeout chains across re-renders by tracking the
  // active timeout id and clearing it on cleanup/hash-change, and added
  // console logging so a future failure is diagnosable instead of silent.
  useEffect(() => {
    const rawHash = window.location.hash || (() => {
      const i = window.location.href.indexOf('#')
      return i === -1 ? '' : window.location.href.slice(i)
    })()

    if (!rawHash.startsWith('#comment-')) return
    if (scrolledToHashRef.current === rawHash) return

    console.log(`[scroll-to-comment] Targeting ${rawHash}, comments loaded: ${comments.length}`)

    let attempts = 0
    let timeoutId: ReturnType<typeof setTimeout> | null = null
    const maxAttempts = 30 // ~3s at 100ms

    const tryScroll = () => {
      const el = document.getElementById(rawHash.slice(1))
      if (el) {
        scrolledToHashRef.current = rawHash
        console.log(`[scroll-to-comment] Found ${rawHash} after ${attempts} attempts, scrolling`)
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        const prevOutline = el.style.outline
        const prevTransition = el.style.transition
        el.style.transition = 'outline-color 0.3s ease'
        el.style.outline = '2px solid var(--accent)'
        el.style.borderRadius = 'var(--radius-md)'
        setTimeout(() => {
          el.style.outline = prevOutline
          el.style.transition = prevTransition
        }, 2200)
        return
      }
      attempts++
      if (attempts < maxAttempts) {
        timeoutId = setTimeout(tryScroll, 100)
      } else {
        console.warn(`[scroll-to-comment] Gave up looking for ${rawHash} after ${maxAttempts} attempts -- element never appeared in the DOM`)
      }
    }
    tryScroll()

    // Cleanup cancels this run's pending retry if the effect re-fires
    // (comments changed again) before it either found the element or gave
    // up -- this is the fix for the leaked-concurrent-loops bug in the
    // previous version, where every re-run started a fresh timeout chain
    // with nothing stopping the previous one.
    return () => {
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [comments])

  async function copyGripString() {
    if (!selectedVersion?.grip_string) return
    // Same copy route as the button inside the string box, which also falls back
    // when the browser refuses the clipboard API. A refusal never counts as a copy.
    if (!(await copyToClipboard(selectedVersion.grip_string))) return
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    await recordGripCopy()
  }

  // The counting half of a copy, shared by the header button and the button inside
  // the string box so a copy from either place is counted once.
  async function recordGripCopy() {
    // This is the site's real activation moment -- a visitor got far enough
    // to actually take a sequence's import string, not just view the page.
    // Fires only after writeText resolves, so a clipboard permission failure
    // never counts as a copy.
    //
    // The database counter. increment_copy_count has existed since migration 024
    // and is throttled per IP, but nothing in src ever called it, so copy_count
    // sat at 0 on every sequence while views climbed (measured 2026-10-21: 0
    // copies, 43,195 views, 0 rows in copy_count_throttle). The await matters for
    // the same reason it does on countSeededView above: a bare supabase.rpc()
    // builds the request and never sends it.
    if (sequence) {
      const { error: copyCountError } = await supabase.rpc('increment_copy_count', { seq_id: sequence.id })
      if (copyCountError) console.error('Failed to increment copy count:', copyCountError)
      trackEvent('grip_import_copied', {
        class_name: sequence.class_name,
        content_type: sequence.content_type,
      })
    }
  }

  function selectScore(score: number) {
    // Local only — nothing hits the database until confirmRating runs.
    // A rating was previously saved the instant a star was clicked, which
    // meant navigating away before the tag picker appeared still left a
    // real rating on the sequence. That's fixed by not writing anything
    // here at all.
    setSelectedScore(score)
    setPendingTags([])
    setTagNote('')
    setTagsSubmitted(false)
  }

  async function confirmRating(skipGate = false) {
    if (!user || !sequence || selectedScore === null) return

    // skipGate=true is passed only from the checklist's onEligible callback,
    // which fires after get_posting_eligibility() has just confirmed every
    // condition passes -- re-running checkGate here would be a redundant
    // round trip against a state we already know is true, not a safety
    // check being skipped. The RLS policy on the ratings insert is still
    // the real enforcement either way, gate or no gate.
    if (!skipGate) {
      const gate = await checkGate(user.id)
      if (!gate.ok) {
        setPendingGatedAction('rating')
        setShowUsernameModal(true)
        return
      }
    }

    setConfirming(true)

    const { error: ratingError } = await supabase.from('ratings').upsert({
      sequence_id: sequence.id,
      user_id: user.id,
      score: selectedScore,
      reason_tags: pendingTags.length > 0 ? pendingTags : null,
    }, { onConflict: 'sequence_id,user_id' })

    if (ratingError) {
      console.error('Rating insert error:', ratingError)
      setConfirming(false)
      return
    }

    if (tagNote.trim()) {
      // A rating note IS an ordinary comments row, which makes it a third
      // relay source and the easiest of the three to overlook.
      const data = await insertComment({
        sequenceId: sequence.id,
        body: tagNote.trim(),
      })
      if (data) setComments(c => nestComments([...flattenComments(c), data]))
    }

    setUserRating(selectedScore)
    setTagsSubmitted(pendingTags.length > 0 || !!tagNote.trim())
    setSelectedScore(null)
    setConfirming(false)
  }

  async function submitComment(skipGate = false) {
    if (!user || !sequence || !commentText.trim()) return

    // skipGate=true is passed only from the checklist's onEligible callback,
    // see confirmRating's comment above for why this is safe to skip rather
    // than a real safety bypass.
    if (!skipGate) {
      const gate = await checkGate(user.id)
      if (!gate.ok) {
        setPendingGatedAction('comment')
        setShowUsernameModal(true)
        return
      }
    }

    const data = await insertComment({
      sequenceId: sequence.id,
      body: commentText.trim(),
    })
    if (data) setComments(c => nestComments([...flattenComments(c), data]))
    setCommentText('')
  }

  async function submitReply(parentId: string, skipGate = false) {
    if (!user || !sequence || !replyText.trim()) return

    // skipGate=true is passed only from the checklist's onEligible callback,
    // see confirmRating's comment above for why this is safe to skip rather
    // than a real safety bypass.
    if (!skipGate) {
      const gate = await checkGate(user.id)
      if (!gate.ok) {
        setPendingGatedAction('reply')
        setShowUsernameModal(true)
        return
      }
    }

    // parent_id is stored and shown as a nested reply on the site. The relay
    // carries it but the bot deliberately ignores it: Discord thread replies
    // are flat, and design doc 7.4 says flatten rather than reconstruct.
    const data = await insertComment({
      sequenceId: sequence.id,
      body: replyText.trim(),
      parentId,
    })
    if (!data) return
    setComments(c => nestComments([...flattenComments(c), data]))
    setReplyText('')
    setReplyingTo(null)
  }

  async function deleteComment(commentId: string) {
    // Routed through a server API instead of a direct client-side update so the
    // cached sequence page can be revalidated after the write. A browser write
    // has no server moment to hang revalidatePath off, so the raw HTML kept
    // serving a comment its author had already removed for up to an hour.
    //
    // The authorization is unchanged: api/comments/delete soft-deletes through
    // the SESSION client, so migration 002's `using (auth.uid() = author_id)`
    // decides it exactly as it decided this write. Nothing here became more
    // permissive by moving server-side.
    //
    // The optimistic update below stays exactly as it was, and it is why this
    // move is safe: the person who deleted the comment still sees it disappear
    // at once rather than waiting on a round trip, and everyone else now gets a
    // correct cached page instead of waiting for their own client reconcile.
    try {
      const res = await fetch('/api/comments/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentId }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        console.error('Comment delete error:', data.error)
        return
      }
    } catch (error) {
      console.error('Comment delete error:', error)
      return
    }
    setComments(c => {
      const flat = flattenComments(c).map(comment =>
        comment.id !== commentId ? comment : { ...comment, is_deleted: true, body: '[deleted]' }
      )
      return nestComments(flat.filter(x => !x.is_deleted))
    })
  }

  async function submitEdit(commentId: string) {
    if (!user || !editText.trim()) return
    setEditSaving(true)
    setEditError(null)

    // Same fetch-a-server-route shape as deleteComment, for the same reason:
    // api/comments/edit is the only place revalidatePath can be hung off
    // this write, so the edit is invisible to crawlers/no-JS clients for up
    // to an hour without it, same as an undeleted comment used to be.
    try {
      const res = await fetch('/api/comments/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentId, body: editText.trim() }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        // Surfaced inline rather than logged-only: unlike delete, which the
        // optimistic UI already commits to before the request even starts,
        // edit keeps the textarea open and needs to tell the person their
        // change did not save, especially the 409 case (a Discord-sourced
        // comment can't be edited here) which is a real, expected outcome,
        // not a fault.
        setEditError(data.error || 'Could not save edit. Please try again.')
        setEditSaving(false)
        return
      }
      setComments(c => {
        const flat = flattenComments(c).map(comment =>
          comment.id !== commentId ? comment : { ...comment, body: data.comment.body }
        )
        return nestComments(flat)
      })
      setEditingId(null)
      setEditText('')
    } catch (error) {
      console.error('Comment edit error:', error)
      setEditError('Could not save edit. Please try again.')
    }
    setEditSaving(false)
  }

  async function toggleSave() {
    if (!user || !sequence) return
    if (saved) {
      await supabase.from('saves').delete()
        .eq('sequence_id', sequence.id).eq('user_id', user.id)
    } else {
      const { error } = await supabase.from('saves').insert({ sequence_id: sequence.id, user_id: user.id })
      // Tracked only on the save direction, not unsave -- a Key event should
      // read as "gained interest," and only fires when the insert actually
      // went through (no error), matching the copy/comment events' bar for
      // counting a real success rather than an attempt.
      if (!error) {
        trackEvent('sequence_saved', {
          class_name: sequence.class_name,
          content_type: sequence.content_type,
        })
      }
    }
    setSaved(s => !s)
  }

  async function handleDelete() {
    if (!user || !sequence) return
    setDeleting(true)
    // Routed through a server API instead of a direct client-side delete so
    // sequences_remaining can be counted server-side before the row is gone,
    // and so Sataana's gripbot gets told about the deletion (for Forgemaster
    // revocation when this was someone's last published sequence).
    try {
      const res = await fetch('/api/sequences/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequence_id: sequence.id }),
      })
      const data = await res.json()
      if (res.ok && data.ok) {
        router.push('/browse')
      } else {
        console.error('Delete failed:', data.error)
        setDeleting(false)
        setShowDeleteConfirm(false)
      }
    } catch (error) {
      console.error('Delete failed:', error)
      setDeleting(false)
      setShowDeleteConfirm(false)
    }
  }

  async function handleDeleteVersion(versionId: string) {
    if (!user || !sequence) return
    setDeletingVersion(true)
    const { error } = await supabase.rpc('delete_sequence_version', {
      p_version_id: versionId,
      p_sequence_id: sequence.id,
      p_author_id: user.id,
    })
    if (error) {
      console.error('Version delete failed:', error)
      setDeletingVersion(false)
      setVersionToDelete(null)
      return
    }
    setVersions(vs => vs.filter(v => v.id !== versionId))
    if (selectedVersion?.id === versionId) {
      const remaining = versions.filter(v => v.id !== versionId)
      setSelectedVersion(remaining[0] ?? null)
    }
    setDeletingVersion(false)
    setVersionToDelete(null)
  }

  async function handleLink() {
    if (!sequence || !linkSlug.trim()) return
    setLinkLoading(true)
    setLinkError(null)

    const targetSlug = linkSlug.trim().toLowerCase().replace(/^.*\/sequences\//, '').replace(/\/$/, '')

    const { data: target, error: lookupError } = await supabase
      .from('sequences')
      .select('id, title, slug, content_type, class_name, spec_name, hero_talent, set_id')
      .eq('slug', targetSlug)
      .eq('status', 'published')
      .single()

    if (lookupError || !target) {
      setLinkError('Sequence not found. Check the URL and try again.')
      setLinkLoading(false)
      return
    }

    if (target.id === sequence.id) {
      setLinkError('A sequence cannot be linked to itself.')
      setLinkLoading(false)
      return
    }

    const setId = sequence.set_id ?? target.set_id ?? crypto.randomUUID()

    const { error: updateError } = await supabase
      .from('sequences')
      .update({ set_id: setId })
      .in('id', [sequence.id, target.id])

    if (updateError) {
      setLinkError('Failed to link sequences. Please try again.')
      setLinkLoading(false)
      return
    }

    setSequence(s => s ? { ...s, set_id: setId } : s)
    setLinkedSequence(target)
    setLinkSlug('')
    setShowLinkInput(false)
    setLinkLoading(false)
  }

  async function handleUnlink() {
    if (!sequence?.set_id) return
    setUnlinkLoading(true)

    const setId = sequence.set_id

    const { error: clearSelf } = await supabase
      .from('sequences')
      .update({ set_id: null })
      .eq('id', sequence.id)

    if (clearSelf) {
      console.error('Unlink failed:', clearSelf)
      setUnlinkLoading(false)
      return
    }

    const { data: remaining } = await supabase
      .from('sequences')
      .select('id')
      .eq('set_id', setId)

    if (remaining && remaining.length === 1) {
      await supabase
        .from('sequences')
        .update({ set_id: null })
        .eq('id', remaining[0].id)
    }

    setSequence(s => s ? { ...s, set_id: null } : s)
    setLinkedSequence(null)
    setUnlinkLoading(false)
  }

  const isAuthor = user && sequence && user.id === sequence.author_id
  const isOwner = user?.id === SITE_OWNER_ID
  const canManageLinks = isAuthor || isOwner
  const totalComments = flattenComments(comments).length
  const isCurrentVersion = selectedVersion?.id === sequence?.current_version_id
  const warcraftLogsHref = sanitizeWarcraftLogsUrl(selectedVersion?.warcraftlogs_url)

  if (loading) return (
    <div style={{ maxWidth: 900, margin: '40px auto', padding: '0 24px' }}>
      <div style={{ height: 300, background: 'var(--bg-primary)', borderRadius: 'var(--radius-lg)', border: '0.5px solid var(--border)' }} />
    </div>
  )

  if (!sequence) return (
    <div style={{ maxWidth: 900, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-secondary)' }}>Sequence not found.</p>
    </div>
  )

  const classColor = getClassColor(sequence.class_id)
  const contentLabel = CONTENT_TYPES.find(c => c.value === sequence.content_type)?.label ?? sequence.content_type

  // Staleness: patch mismatch (or no patch_version recorded) AND not updated in 60+ days.
  // Same rule as SequenceCard.tsx — both conditions required, purely informational.
  const STALE_DAYS_THRESHOLD = 60
  const daysSinceUpdate = Math.floor((renderedAt - new Date(sequence.updated_at).getTime()) / (1000 * 60 * 60 * 24))
  // Shared with the browse cards and profile lists (src/lib/sequence-dates.ts), so the
  // posted date and the update date read the same way on every page. The newest version
  // row only counts once a second version exists; a lone v1 row can carry a backfill
  // timestamp that is not a real revision.
  const sequenceAge = describeSequenceAge(
    sequence.created_at,
    sequence.updated_at,
    new Date(renderedAt),
    versions.length > 1 ? versions[0]?.created_at : null,
  )
  // currentPatch is the retail patch; a sequence for another client is never compared against it.
  const isRetail = (sequence.game_version ?? 'retail') === 'retail'
  const patchMismatch = isRetail && !!currentPatch && (sequence.patch_version == null || sequence.patch_version !== currentPatch)
  const isStale = patchMismatch && daysSinceUpdate > STALE_DAYS_THRESHOLD

  // Version-aware as of migration 028: a collection version now carries its
  // own collection_sequences, so switching version tabs must show THAT
  // version's bundle, not always whatever's live on the parent row. Falls
  // back to the parent row for the common case (no version history, or the
  // selected version predates 028 and has nothing of its own).
  const collectionEntries: CollectionSequenceEntry[] = normalizeCollectionEntries(
    selectedVersion?.collection_sequences ?? sequence.collection_sequences ?? []
  )
  const isCollection = collectionEntries.length > 0
  const activeEntry = collectionEntries[activeCollectionTab] ?? null

  // Bug fix (2026-09-01): this used to read sequence.raw_steps unconditionally,
  // ignoring whichever version tab was selected. Clicking an older version
  // correctly swapped the GRIP string, changelog, and badges (all of which
  // read `selectedVersion` directly) but the step list underneath stayed
  // frozen on the sequence row's data -- which migration 025's backfill
  // confirmed was, for every published row, whatever the CURRENT version
  // held. A reader clicking an older version tab was shown the current
  // version's steps with no indication anything was wrong. Confirmed against
  // a real 8-version published sequence where step counts genuinely differ
  // per version (4 to 10 steps).
  //
  // actionsSteps carries the hierarchical Loop/If/Action tree (see
  // ActionNode in src/types/index.ts) when the selected version has it;
  // falls back to the flat array for versions saved before migration 025.
  //
  // Both flat lists here, this one and activeSteps for a collection, stand for what
  // the sequence plays, so a step that is stored as switched off is not in them.
  const steps = playedSteps(selectedVersion?.raw_steps || sequence.raw_steps || [])
  const activeSteps = playedSteps(activeEntry?.steps ?? [])
  const actionsTree = selectedVersion?.actions ?? sequence.actions ?? null
  const visibleSteps = showAllSteps ? steps : steps.slice(0, 8)
  // Whether there's a real, non-empty actions tree to render through
  // ActionTreeView. Deliberately NOT just `Boolean(actionsTree)` -- actions
  // can be a real, persisted, but EMPTY array (normalizeGripActions()
  // returns [] for an empty/all-filtered input, and that's what gets stored,
  // not null), and `!actionsTree` is false for `[]`. Using this single
  // derived flag everywhere the tree-vs-flat-list choice is made keeps the
  // two render branches genuine complements of each other; the earlier
  // version of this fix checked `actionsTree && ...` on one branch and
  // `!actionsTree` on the other, which both evaluate false for `[]` --
  // neither branch would render, silently hiding the step list even with
  // real raw_steps data underneath. Caught in self-audit, not a real report.
  const hasActionsTree = Boolean(actionsTree && actionsTree.length > 0)
  const stepCountForBadge = hasActionsTree ? countActionSteps(actionsTree!) : steps.length

  return (
    <div className="seq-page" style={{ maxWidth: 900, margin: '0 auto', padding: '28px 24px' }}>
      <style>{`
        /* Phone layout. This page was 660px wide on a 390px screen: a fixed 300px sidebar sat
           beside the macro, which squeezed the sequence into a narrow column and pushed the
           sidebar off the right edge. Below 860px everything stacks. The import card comes first
           (it is the thing people came for), then the sidebar (rating, details, talent build),
           then the step list and comments. */
        @media (max-width: 860px) {
          .seq-page { padding: 16px 12px 32px !important; overflow-wrap: anywhere; }
          .seq-grid { grid-template-columns: minmax(0, 1fr) !important; }
          .seq-left { display: contents !important; }
          .seq-left > * { order: 3; min-width: 0; }
          .seq-left > .seq-import { order: 1; }
          .seq-side { order: 2; min-width: 0; }
          .seq-head-card { padding: 16px !important; }
          .seq-head-row { gap: 10px !important; }
          .seq-rating { padding: 0 !important; }
          .seq-meta-row { flex-direction: column; align-items: stretch !important; gap: 12px; }
          .seq-actions { flex-wrap: wrap; }
          .seq-actions > * { flex: 1 1 auto; justify-content: center; min-height: 40px; }
        }
      `}</style>

      {/* Version delete confirm modal */}
      {versionToDelete && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: '28px',
            maxWidth: 400,
            width: '100%',
            margin: '0 24px',
          }}>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 10, color: 'var(--text-primary)' }}>
              Delete this version?
            </h2>
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.6 }}>
              This will permanently remove this version from the history. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setVersionToDelete(null)}
                disabled={deletingVersion}
                style={{
                  padding: '7px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '0.5px solid var(--border-strong)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: 'var(--text-sm)',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteVersion(versionToDelete)}
                disabled={deletingVersion}
                style={{
                  padding: '7px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: 'none',
                  background: '#c0392b',
                  color: 'white',
                  cursor: deletingVersion ? 'not-allowed' : 'pointer',
                  fontSize: 'var(--text-sm)', fontWeight: 500,
                  fontFamily: 'var(--font-sans)',
                  opacity: deletingVersion ? 0.7 : 1,
                }}
              >
                {deletingVersion ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sequence delete confirm modal */}
      {showDeleteConfirm && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: '28px',
            maxWidth: 400,
            width: '100%',
            margin: '0 24px',
          }}>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, marginBottom: 10, color: 'var(--text-primary)' }}>
              Delete this sequence?
            </h2>
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.6 }}>
              This will permanently delete <strong style={{ color: 'var(--text-primary)' }}>{sequence.title}</strong> and all its ratings and comments. This cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                style={{
                  padding: '7px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '0.5px solid var(--border-strong)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: 'var(--text-sm)',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                style={{
                  padding: '7px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: 'none',
                  background: '#c0392b',
                  color: 'white',
                  cursor: deleting ? 'not-allowed' : 'pointer',
                  fontSize: 'var(--text-sm)', fontWeight: 500,
                  fontFamily: 'var(--font-sans)',
                  opacity: deleting ? 0.7 : 1,
                }}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Username required modal: shown when comment/reply/rating is attempted
          without a custom username set. Whatever was typed (commentText,
          replyText) or selected (selectedScore) stays untouched if dismissed,
          so nothing is lost -- just re-run the same action after setting one. */}
      {showUsernameModal && user && (
        <PostingEligibilityChecklist
          userId={user.id}
          onEligible={() => {
            setShowUsernameModal(false)
            // Finish whatever the person was doing instead of leaving them
            // to notice the panel closed and click submit a second time.
            // skipGate=true because the checklist itself just confirmed
            // every condition passes -- re-running checkGate would be a
            // redundant round trip against a state already known true.
            if (pendingGatedAction === 'comment') submitComment(true)
            else if (pendingGatedAction === 'reply' && replyingTo) submitReply(replyingTo, true)
            else if (pendingGatedAction === 'rating') confirmRating(true)
            setPendingGatedAction(null)
          }}
          onClose={() => { setShowUsernameModal(false); setPendingGatedAction(null) }}
        />
      )}

      {/* Header card */}
      <div className="seq-head-card" style={{
        background: isStale ? 'rgba(224,160,32,0.08)' : 'var(--bg-primary)',
        border: '0.5px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '24px',
        marginBottom: 16,
        borderTop: `3px solid ${classColor}`,
      }}>
        <div className="seq-head-row" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <h1 style={{
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: '-0.02em',
                margin: 0,
                color: 'var(--text-primary)',
              }}>
                {sequence.title}
              </h1>
              {selectedVersion && versions.length > 0 && (
                <span style={{
                  background: 'var(--accent)',
                  color: 'white',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 'var(--radius-sm)',
                  fontFamily: 'var(--font-sans)',
                  letterSpacing: '0.03em',
                  flexShrink: 0,
                }}>
                  {selectedVersion.version_label}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              <Badge color={classColor}>{sequence.class_name}</Badge>
              {sequence.spec_name && <Badge color="#5a8dee">{sequence.spec_name}</Badge>}
              <Badge color="#1D9E75">{contentLabel}</Badge>
              {!isRetail && <Badge color="#c8963c">{getGameVersionLabel(sequence.game_version)}</Badge>}
              {selectedVersion?.hero_talent && <Badge color="#a330c9">{selectedVersion.hero_talent}</Badge>}
              {selectedVersion?.grip_version && <Badge color="#888">GRIP {selectedVersion.grip_version}</Badge>}
              {selectedVersion?.step_function && <Badge color="#888">{selectedVersion.step_function}</Badge>}
              {/* Was sequence.step_count -- a single count stored on the parent
                  row, same version-blindness bug as the step list itself (see
                  the `steps` derivation above). Derived from the selected
                  version's own data instead, so it changes correctly when the
                  version tab changes. actionsTree, when present, is the
                  accurate count (a Loop counts as N steps for N repeats via
                  countActionSteps rather than 1 flat pass); steps.length is
                  the fallback for versions without an actions tree. */}
              {stepCountForBadge > 0 && <Badge color="#888">{stepCountForBadge} steps</Badge>}
              {isStale && <Badge color="#e0a020">Needs revalidation</Badge>}
            </div>

            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
              {sequenceTagline(sequence, contentLabel, sequence.author?.username ?? '')}
            </p>

            {sequence.description && (
              <div style={{ marginTop: 16 }}>
                <RenderedContent html={sequence.description} />
              </div>
            )}
          </div>

          {/* Rating display */}
          <div className="seq-rating" style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
            padding: '0 16px',
          }}>
            <span style={{ fontSize: 36, fontWeight: 600, color: 'var(--accent)', lineHeight: 1 }}>
              {sequence.avg_score ?? '—'}
            </span>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              {sequence.rating_count ?? 0} ratings
            </span>
          </div>
        </div>

        {/* Author + actions row */}
        <div className="seq-meta-row" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 20,
          paddingTop: 16,
          borderTop: '0.5px solid var(--border)',
        }}>
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            Posted by{' '}
            {sequence.author?.username ? (
              <a
                href={`/user/${sequence.author.username}`}
                style={{ color: 'var(--text-primary)', fontWeight: 600, textDecoration: 'none' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-primary)')}
              >
                {sequence.author.username}
              </a>
            ) : (
              <strong style={{ color: 'var(--text-primary)' }}>{sequence.author?.username}</strong>
            )}
            {' · '}<span suppressHydrationWarning title={sequenceAge.title}>{sequenceAge.text}</span>
            {sequence.patch_version && ` · Patch ${sequence.patch_version}`}
            {isStale && (
              <>
                <br />
                <span style={{ fontSize: 'var(--text-xs)', color: '#a06c00' }}>
                  Built for {sequence.patch_version ?? 'an unrecorded patch'} — current patch is {currentPatch}. Last updated {daysSinceUpdate} days ago.
                </span>
              </>
            )}
            {sequence.original_author && sequence.original_author.trim() && (
              <>
                <br />
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                  Originally created by <strong style={{ color: 'var(--text-secondary)' }}>{sequence.original_author}</strong>
                </span>
              </>
            )}
          </div>

          <div className="seq-actions" style={{ display: 'flex', gap: 8 }}>
            {isAuthor && (
              <>
                <button
                  onClick={() => router.push(`/post?edit=${sequence.id}&mode=edit`)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '7px 12px', borderRadius: 'var(--radius-md)',
                    border: '0.5px solid var(--border-strong)',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-sans)',
                  }}
                >
                  <Pencil size={14} />
                  Edit
                </button>
                {/* Publishing a new version used to only work for single
                    sequences: publish_draft_sequence() never created a
                    sequence_versions row for a collection (it returned
                    version_id: null by design -- see 016_publish_reslug.sql),
                    so current_version_id stayed null forever on every
                    collection post, and the /update page's fetchSequence()
                    looked up a version by that id and, finding none, fell
                    through to a generic "Sequence not found" message. This
                    button was hidden here for collections as the interim fix.
                    Migration 028 closed the underlying gap -- collections can
                    now publish a real version through the same page, which
                    looks up its history by sequence_id instead of by
                    current_version_id -- so the button is unconditional
                    again. */}
                <button
                  onClick={() => router.push(`/sequences/${sequence.slug}/update`)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '7px 12px', borderRadius: 'var(--radius-md)',
                    border: '0.5px solid var(--accent)',
                    background: 'transparent',
                    color: 'var(--accent)',
                    cursor: 'pointer', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-sans)',
                  }}
                >
                  ↑ Update
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '7px 12px', borderRadius: 'var(--radius-md)',
                    border: '0.5px solid rgba(192,57,43,0.4)',
                    background: 'rgba(192,57,43,0.08)',
                    color: '#c0392b',
                    cursor: 'pointer', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-sans)',
                  }}
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </>
            )}

            {user && (
              <button onClick={toggleSave} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '7px 12px', borderRadius: 'var(--radius-md)',
                border: '0.5px solid var(--border-strong)',
                background: saved ? 'var(--accent-subtle)' : 'var(--bg-primary)',
                color: saved ? 'var(--accent-text)' : 'var(--text-secondary)',
                cursor: 'pointer', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-sans)',
              }}>
                <Bookmark size={14} />
                {saved ? 'Saved' : 'Save'}
              </button>
            )}
            {warcraftLogsHref && (
              <a href={warcraftLogsHref} target="_blank" rel="noopener noreferrer" style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '7px 12px', borderRadius: 'var(--radius-md)',
                border: '0.5px solid var(--border-strong)',
                background: 'var(--bg-primary)',
                color: 'var(--text-secondary)',
                textDecoration: 'none', fontSize: 'var(--text-sm)',
              }}>
                <ExternalLink size={14} />
                Warcraft Logs
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Only the author sees this, and only when their account has no Discord
          connected. The component decides the second half for itself against
          the caller's own session; isAuthor is the half this page knows. */}
      {isAuthor && <DiscordLinkPrompt />}

      {isAuthor && sequence && (
        <GameVersionControl
          sequenceId={sequence.id}
          value={sequence.game_version ?? 'retail'}
          onChanged={next => setSequence(s => (s ? { ...s, game_version: next } : s))}
        />
      )}

      <div className="seq-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16, alignItems: 'flex-start' }}>

        {/* Left column */}
        <div className="seq-left" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* GRIP string import */}
          {selectedVersion && (
            <div className="seq-import" style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '18px',
            }}>
              {versions.length > 1 && (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)' }}>
                      Version:
                    </span>
                    {versions.map(v => (
                      <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <button
                          onClick={() => setSelectedVersion(v)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: 'var(--radius-sm)',
                            border: selectedVersion.id === v.id
                              ? '0.5px solid var(--accent)'
                              : '0.5px solid var(--border-strong)',
                            background: selectedVersion.id === v.id
                              ? 'var(--accent)' : 'var(--bg-secondary)',
                            color: selectedVersion.id === v.id ? 'white' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: 'var(--text-xs)',
                            fontWeight: selectedVersion.id === v.id ? 600 : 400,
                            fontFamily: 'var(--font-sans)',
                          }}
                        >
                          {v.version_label}
                          {v.id === sequence.current_version_id && (
                            <span style={{ marginLeft: 4, opacity: 0.75, fontSize: 'var(--text-xs)' }}>current</span>
                          )}
                        </button>
                        {isAuthor && v.id !== sequence.current_version_id && (
                          <button
                            onClick={() => setVersionToDelete(v.id)}
                            title="Delete this version"
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: 'var(--text-muted)',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '2px 4px',
                              borderRadius: 4,
                            }}
                            onMouseEnter={e => (e.currentTarget.style.color = '#c0392b')}
                            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {!isCurrentVersion && (
                    <div style={{
                      marginTop: 8,
                      fontSize: 'var(--text-xs)',
                      color: '#d97706',
                      fontFamily: 'var(--font-sans)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                    }}>
                      ⚠ Older version. Switch to {versions.find(v => v.id === sequence.current_version_id)?.version_label ?? 'the current version'} for the latest.
                    </div>
                  )}
                  {selectedVersion.changelog && (
                    <div style={{
                      marginTop: 10,
                      padding: '8px 10px',
                      background: 'var(--bg-tertiary)',
                      border: '0.5px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--text-secondary)',
                      fontFamily: 'var(--font-sans)',
                      lineHeight: 1.5,
                    }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>What changed: </span>
                      {selectedVersion.changelog}
                    </div>
                  )}
                </div>
              )}

              <div style={{
                display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', marginBottom: 12,
              }}>
                <h2 style={{ fontSize: 'var(--text-sm)', fontWeight: 500 }}>GRIP import string</h2>
                <button onClick={() => {
                  const str = selectedVersion?.grip_string
                  if (!str) return
                  sessionStorage.setItem('workshop_build_import', str)
                  // A full page load, which is what the builder was written for: it picks up the
                  // stashed import when the page loads. A client-side push would be a behaviour
                  // change, not a lint fix.
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the builder expects a full page load
                  window.location.assign('/workshop/build')
                }} style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '6px 12px', borderRadius: 'var(--radius-md)',
                  border: '0.5px solid var(--accent)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--accent)',
                  cursor: 'pointer', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)',
                  marginRight: 6,
                }}>
                  <Wrench size={13} /> Open in Builder
                </button>
                <button onClick={copyGripString} style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '6px 12px', borderRadius: 'var(--radius-md)',
                  border: '0.5px solid var(--border-strong)',
                  background: copied ? 'var(--accent-subtle)' : 'var(--bg-secondary)',
                  color: copied ? 'var(--accent-text)' : 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)',
                }}>
                  {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy string</>}
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <div className="grip-string" style={{ maxHeight: 120, overflow: 'hidden', paddingRight: 48 }}>
                  {selectedVersion.grip_string}
                </div>
                <CopyButton
                  text={selectedVersion.grip_string}
                  label="Copy GRIP import string"
                  style={{ position: 'absolute', top: 8, right: 8 }}
                  onCopied={() => { setCopied(true); setTimeout(() => setCopied(false), 2000); void recordGripCopy() }}
                />
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 8 }}>
                In-game: type <span style={{ whiteSpace: 'nowrap' }}><code style={{ fontFamily: 'var(--font-mono)' }}>/gems import</code><CopyButton text="/gems import" label="Copy /gems import" size={11} style={{ width: 18, height: 18, marginLeft: 3, verticalAlign: 'middle', background: 'transparent', border: 'none' }} /></span> and paste this string
              </p>
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginTop: 16, marginBottom: 8 }}>Import in three steps</h3>
              <ol style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>
                <li>Install GRIP-EMS. The <Link href="/guide/installation">installation guide</Link> has the download links.</li>
                <li>Copy the GRIP import string on this page.</li>
                <li>In game, type <span style={{ whiteSpace: 'nowrap' }}><code style={{ fontFamily: 'var(--font-mono)' }}>/gems import</code><CopyButton text="/gems import" label="Copy /gems import" size={11} style={{ width: 18, height: 18, marginLeft: 3, verticalAlign: 'middle', background: 'transparent', border: 'none' }} /></span> and paste it.</li>
              </ol>
            </div>
          )}

          {/* Collection tab display */}
          {isCollection && activeEntry && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '18px',
            }}>
              <div style={{
                display: 'flex', gap: 4, marginBottom: 16,
                borderBottom: '0.5px solid var(--border)',
                paddingBottom: 12,
              }}>
                {collectionEntries.map((entry, i) => (
                  <button
                    key={i}
                    onClick={() => { setActiveCollectionTab(i); setShowAllSteps(false) }}
                    style={{
                      padding: '5px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: activeCollectionTab === i
                        ? '0.5px solid var(--accent)'
                        : '0.5px solid var(--border-strong)',
                      background: activeCollectionTab === i ? 'var(--accent)' : 'var(--bg-secondary)',
                      color: activeCollectionTab === i ? 'white' : 'var(--text-secondary)',
                      cursor: 'pointer', fontSize: 'var(--text-xs)', fontWeight: activeCollectionTab === i ? 600 : 400,
                      fontFamily: 'var(--font-sans)',
                    }}
                  >
                    {entry.name}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                {activeEntry.stepFunction && (
                  <Badge color="#888">{activeEntry.stepFunction}</Badge>
                )}
                {/* Was always activeEntry.steps.length. When this entry has a
                    real, non-empty actions tree, count real steps through
                    loop repeats instead of the flat pass-through count -- see
                    countActionSteps in ActionTree.tsx. Checks .length > 0,
                    not just truthiness: activeEntry.actions can be a real,
                    persisted, but empty array, and the render ternary below
                    already treats that as "no tree" and falls back to
                    activeSteps -- this badge needs to agree with that
                    or it shows "0 steps" next to a list that's actually
                    rendering N real steps from the flat fallback. */}
                <Badge color="#888">
                  {activeEntry.actions && activeEntry.actions.length > 0
                    ? countActionSteps(activeEntry.actions)
                    : activeSteps.length} steps
                </Badge>
              </div>

              {activeEntry.talent_string && (
                <div style={{
                  position: 'relative',
                  marginBottom: 14,
                  padding: '8px',
                  background: 'var(--bg-tertiary)',
                  borderRadius: 'var(--radius-sm)',
                  border: '0.5px solid var(--border)',
                }}>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 4 }}>Talent build</p>
                  <div style={{
                    fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)',
                    wordBreak: 'break-all', color: 'var(--text-secondary)', paddingRight: 40,
                  }}>
                    {activeEntry.talent_string}
                  </div>
                  <CopyButton text={activeEntry.talent_string} label="Copy talent build" style={{ position: 'absolute', top: 6, right: 6 }} />
                </div>
              )}

              {/* Same fix as the single-sequence display below: render the
                  Loop/If-aware tree when this collection entry has one
                  (populated for entries published or edited after migration
                  025), fall back to the flat list otherwise. This is exactly
                  the path Beard3d's report was about -- collection entries
                  carried preMarkers/postMarkers text like
                  "(/Loop-Sequential-Start)" that this flat renderer never
                  read, so a repeating loop displayed as one unlabeled pass
                  through its steps. */}
              {activeEntry.actions && activeEntry.actions.length > 0 ? (
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>
                  <ActionTreeView nodes={activeEntry.actions} />
                </div>
              ) : (
                <>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>
                    {(showAllSteps ? activeSteps : activeSteps.slice(0, 8)).map((step: any, i: number) => (
                      <div key={i} style={{
                        display: 'flex', gap: 10, padding: '6px 0',
                        borderBottom: '0.5px solid var(--border)',
                      }}>
                        <span style={{ color: 'var(--text-muted)', minWidth: 24, textAlign: 'right' }}>
                          {i + 1}
                        </span>
                        <div style={{ flex: 1 }}>
                          {(typeof step === 'string' ? step : step.text || '').split('\n').map((line: string, j: number) => (
                            <div key={j} style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                              <StepLine text={line} />
                            </div>
                          ))}
                        </div>
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', alignSelf: 'flex-start', paddingTop: 2 }}>
                          {typeof step === 'object' && step.char_count ? `${step.char_count}/255` : ''}
                        </span>
                        <CopyButton text={typeof step === 'string' ? step : step.text || ''} label={`Copy step ${i + 1}`} size={12} style={{ alignSelf: 'flex-start' }} />
                      </div>
                    ))}
                  </div>
                  {activeSteps.length > 8 && (
                    <button onClick={() => setShowAllSteps(s => !s)} style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      marginTop: 12, background: 'none', border: 'none',
                      cursor: 'pointer', fontSize: 'var(--text-xs)', color: 'var(--accent)',
                      fontFamily: 'var(--font-sans)',
                    }}>
                      {showAllSteps
                        ? <><ChevronUp size={13} /> Show fewer steps</>
                        : <><ChevronDown size={13} /> Show all {activeSteps.length} steps</>
                      }
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Single sequence steps display. See hasActionsTree above for why
              this uses that flag on both branches rather than checking
              actionsTree truthiness on one and !actionsTree on the other. */}
          {!isCollection && hasActionsTree && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '18px',
            }}>
              <h2 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 12 }}>
                Steps ({stepCountForBadge})
              </h2>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>
                <ActionTreeView nodes={actionsTree!} />
              </div>
            </div>
          )}

          {!isCollection && !hasActionsTree && steps.length > 0 && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '18px',
            }}>
              <h2 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 12 }}>
                Steps ({steps.length})
              </h2>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>
                {visibleSteps.map((step: any, i: number) => (
                  <div key={i} style={{
                    display: 'flex',
                    gap: 10,
                    padding: '6px 0',
                    borderBottom: '0.5px solid var(--border)',
                  }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 24, textAlign: 'right' }}>
                      {i + 1}
                    </span>
                    <div style={{ flex: 1 }}>
                      {(typeof step === 'string' ? step : step.text || '').split('\n').map((line: string, j: number) => (
                        <div key={j} style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                          <StepLine text={line} />
                        </div>
                      ))}
                    </div>
                    <span style={{
                      fontSize: 'var(--text-xs)',
                      color: 'var(--text-muted)',
                      alignSelf: 'flex-start',
                      paddingTop: 2,
                    }}>
                      {typeof step === 'object' && step.char_count ? `${step.char_count}/255` : ''}
                    </span>
                    <CopyButton text={typeof step === 'string' ? step : step.text || ''} label={`Copy step ${i + 1}`} size={12} style={{ alignSelf: 'flex-start' }} />
                  </div>
                ))}
              </div>
              {steps.length > 8 && (
                <button onClick={() => setShowAllSteps(s => !s)} style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  marginTop: 12, background: 'none', border: 'none',
                  cursor: 'pointer', fontSize: 'var(--text-xs)', color: 'var(--accent)',
                  fontFamily: 'var(--font-sans)',
                }}>
                  {showAllSteps
                    ? <><ChevronUp size={13} /> Show fewer steps</>
                    : <><ChevronDown size={13} /> Show all {steps.length} steps</>
                  }
                </button>
              )}
            </div>
          )}

          {/* Comments */}
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: '18px',
          }}>
            <h2 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 16 }}>
              Comments ({totalComments})
            </h2>

            {user ? (
              <div style={{ marginBottom: 20 }}>
                <textarea
                  value={commentText}
                  onChange={e => setCommentText(e.target.value)}
                  placeholder="Share your experience, ask a question, or suggest improvements..."
                  rows={3}
                  style={{
                    width: '100%', padding: '10px 12px',
                    border: '0.5px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                    background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                    resize: 'vertical', fontFamily: 'var(--font-sans)',
                    marginBottom: 8,
                  }}
                />
                <button onClick={() => submitComment()} disabled={!commentText.trim()} style={{
                  padding: '7px 16px', background: 'var(--accent)', color: 'white',
                  border: 'none', borderRadius: 'var(--radius-md)',
                  cursor: 'pointer', fontSize: 'var(--text-sm)', fontWeight: 500,
                  fontFamily: 'var(--font-sans)',
                }}>
                  Post comment
                </button>
              </div>
            ) : (
              <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', marginBottom: 16 }}>
                <a href="/auth/login" style={{ color: 'var(--accent)' }}>Sign in</a> to leave a comment.
              </p>
            )}

            {comments.length === 0 ? (
              <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-muted)' }}>No comments yet. Be the first!</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {comments.map(comment => (
                  <CommentThread
                    key={comment.id}
                    comment={comment}
                    user={user}
                    isOwner={isOwner}
                    replyingTo={replyingTo}
                    replyText={replyText}
                    onReplyClick={(id) => {
                      setReplyingTo(replyingTo === id ? null : id)
                      setReplyText('')
                    }}
                    onReplyTextChange={setReplyText}
                    onReplySubmit={submitReply}
                    onDelete={deleteComment}
                    editingId={editingId}
                    editText={editText}
                    editSaving={editSaving}
                    editError={editError}
                    onEditClick={(id, currentBody) => {
                      setEditingId(editingId === id ? null : id)
                      setEditText(currentBody)
                      setEditError(null)
                    }}
                    onEditTextChange={setEditText}
                    onEditSubmit={submitEdit}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="seq-side" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Rate this sequence */}
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px',
          }}>
            <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 10 }}>Rate this sequence</h3>
            {user ? (
              <div>
                <div style={{ display: 'flex', gap: 3, marginBottom: 8 }}>
                  {[1,2,3,4,5,6,7,8,9,10].map(n => (
                    <button
                      key={n}
                      onClick={() => selectScore(n)}
                      onMouseEnter={() => setHoveredRating(n)}
                      onMouseLeave={() => setHoveredRating(null)}
                      style={{
                        width: 22, height: 22, borderRadius: 4,
                        border: 'none', cursor: 'pointer',
                        background: n <= (hoveredRating ?? selectedScore ?? userRating ?? 0)
                          ? 'var(--accent)' : 'var(--bg-tertiary)',
                        color: n <= (hoveredRating ?? selectedScore ?? userRating ?? 0) ? 'white' : 'var(--text-muted)',
                        fontSize: 'var(--text-xs)', fontWeight: 500,
                        fontFamily: 'var(--font-sans)',
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {userRating && selectedScore === null && (
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--accent)' }}>
                    You rated this {userRating}/10
                  </p>
                )}
                {selectedScore !== null && (
                  <div style={{ marginTop: 10, paddingTop: 10, borderTop: '0.5px solid var(--border)' }}>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginBottom: 6 }}>
                      Nothing is saved yet — pick a score of {selectedScore}/10, add detail if you like, then confirm.
                    </p>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 6 }}>
                      {selectedScore <= 5 ? 'What went wrong? (optional)' : 'What worked well? (optional)'}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      {(selectedScore <= 5
                        ? ["Doesn't work as described", 'Misses key abilities', 'Weak AoE', 'Weak DPS', 'Confusing setup', 'Talent mismatch']
                        : ['Rotation nailed it', 'Strong AoE', 'Strong DPS', 'Easy to set up', 'Reliable in combat', 'Great for learning the spec', 'Smooth in Mythic+']
                      ).map(tag => (
                        <button
                          key={tag}
                          onClick={() => setPendingTags(t => t.includes(tag) ? t.filter(x => x !== tag) : [...t, tag])}
                          style={{
                            padding: '4px 8px', borderRadius: 'var(--radius-sm)',
                            border: '0.5px solid var(--border)', cursor: 'pointer',
                            fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)',
                            background: pendingTags.includes(tag) ? 'var(--accent)' : 'var(--bg-secondary)',
                            color: pendingTags.includes(tag) ? 'white' : 'var(--text-secondary)',
                          }}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={tagNote}
                      onChange={e => setTagNote(e.target.value)}
                      placeholder="Add a comment (optional, posts publicly)"
                      rows={2}
                      style={{
                        width: '100%', padding: '6px 8px', marginBottom: 8,
                        border: '0.5px solid var(--border)',
                        borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)',
                        background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                        resize: 'vertical', fontFamily: 'var(--font-sans)',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => confirmRating()}
                        disabled={confirming}
                        style={{
                          padding: '5px 12px', background: 'var(--accent)', color: 'white',
                          border: 'none', borderRadius: 'var(--radius-md)', cursor: confirming ? 'not-allowed' : 'pointer',
                          fontSize: 'var(--text-xs)', fontWeight: 500, fontFamily: 'var(--font-sans)',
                          opacity: confirming ? 0.7 : 1,
                        }}
                      >
                        {confirming ? 'Saving...' : `Confirm ${selectedScore}/10 rating`}
                      </button>
                      <button
                        onClick={() => { setSelectedScore(null); setPendingTags([]); setTagNote('') }}
                        disabled={confirming}
                        style={{
                          padding: '5px 12px', background: 'none', color: 'var(--text-muted)',
                          border: 'none', cursor: 'pointer', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 6 }}>
                      Tags are private to the sequence author. Comments are public.
                    </p>
                  </div>
                )}
                {tagsSubmitted && selectedScore === null && (
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--accent)', marginTop: 8 }}>
                    Thanks for the detail.
                  </p>
                )}
              </div>
            ) : (
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                <a href="/auth/login" style={{ color: 'var(--accent)' }}>Sign in</a> to rate
              </p>
            )}
          </div>

          {/* Rating breakdown - author only */}
          {isAuthor && tagBreakdown.length > 0 && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px',
            }}>
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 10 }}>
                Why people are rating this
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {tagBreakdown.map(({ tag, count }) => (
                  <div key={tag} style={{
                    display: 'flex', justifyContent: 'space-between',
                    fontSize: 'var(--text-xs)', color: 'var(--text-secondary)',
                  }}>
                    <span>{tag}</span>
                    <span style={{ color: 'var(--text-muted)' }}>×{count}</span>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 10 }}>
                Only visible to you as the sequence author.
              </p>
            </div>
          )}

          {/* Metadata */}
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px',
          }}>
            <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 10 }}>Details</h3>
            <table style={{ width: '100%', fontSize: 'var(--text-xs)' }}>
              <tbody>
                {[
                  ['Class', sequence.class_name],
                  ['Spec', sequence.spec_name],
                  ['Hero talent', selectedVersion?.hero_talent],
                  ['Content', CONTENT_TYPES.find(c => c.value === (selectedVersion?.content_type ?? sequence.content_type))?.label],
                  ['Step function', selectedVersion?.step_function],
                  // Was sequence.step_count -- same version-blindness bug as
                  // the badge above (see stepCountForBadge), fixed the same
                  // way: this sidebar table already reads selectedVersion for
                  // every other row here, this one just hadn't been.
                  ['Steps', stepCountForBadge || null],
                  ['GRIP version', selectedVersion?.grip_version],
                  ['Game', isRetail ? null : getGameVersionLabel(sequence.game_version)],
                  ['Patch', sequence.patch_version],
                  ['Views', sequence.view_count?.toLocaleString()],
                  ['Comments', sequence.comment_count?.toLocaleString()],
                ].filter(([, v]) => v).map(([label, value]) => (
                  <tr key={label as string}>
                    <td style={{ color: 'var(--text-muted)', padding: '4px 0', verticalAlign: 'top' }}>{label}</td>
                    <td style={{ color: 'var(--text-secondary)', padding: '4px 0', textAlign: 'right' }}>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ST / MT linked variant */}
          {!isCollection && (linkedSequence || canManageLinks) && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px',
            }}>
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 10 }}>
                ST / MT variant
              </h3>

              {linkedSequence ? (
                <div>
                  <a
                    href={`/sequences/${linkedSequence.slug}`}
                    style={{
                      display: 'block',
                      padding: '10px 12px',
                      background: 'var(--bg-secondary)',
                      border: '0.5px solid var(--border-strong)',
                      borderRadius: 'var(--radius-md)',
                      textDecoration: 'none',
                      marginBottom: canManageLinks ? 10 : 0,
                    }}
                  >
                    <div style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4 }}>
                      {linkedSequence.title}
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: 'var(--text-xs)', padding: '1px 5px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--accent-subtle)',
                        color: 'var(--accent-text)',
                      }}>
                        {CONTENT_TYPES.find(c => c.value === linkedSequence.content_type)?.label ?? linkedSequence.content_type}
                      </span>
                      {linkedSequence.hero_talent && (
                        <span style={{
                          fontSize: 'var(--text-xs)', padding: '1px 5px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'rgba(163,48,201,0.1)',
                          color: '#a330c9',
                        }}>
                          {linkedSequence.hero_talent}
                        </span>
                      )}
                    </div>
                  </a>

                  {canManageLinks && (
                    <button
                      onClick={handleUnlink}
                      disabled={unlinkLoading}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 5,
                        width: '100%', padding: '6px 10px',
                        borderRadius: 'var(--radius-md)',
                        border: '0.5px solid var(--border-strong)',
                        background: 'none',
                        color: 'var(--text-muted)',
                        cursor: unlinkLoading ? 'not-allowed' : 'pointer',
                        fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)',
                        opacity: unlinkLoading ? 0.6 : 1,
                      }}
                    >
                      <Link2Off size={11} />
                      {unlinkLoading ? 'Unlinking...' : 'Remove link'}
                    </button>
                  )}
                </div>
              ) : canManageLinks ? (
                <div>
                  {!showLinkInput ? (
                    <button
                      onClick={() => { setShowLinkInput(true); setLinkError(null) }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 5,
                        width: '100%', padding: '7px 10px',
                        borderRadius: 'var(--radius-md)',
                        border: '0.5px solid var(--border-strong)',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer', fontSize: 'var(--text-xs)',
                        fontFamily: 'var(--font-sans)',
                      }}
                    >
                      <Link2 size={12} />
                      Link ST / MT variant
                    </button>
                  ) : (
                    <div>
                      <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 6, lineHeight: 1.5 }}>
                        Open the other sequence on lazygrip.net, copy its URL, and paste it below. You can paste the full URL or just the last part after <span style={{ fontFamily: 'var(--font-mono)' }}>/sequences/</span>.
                      </p>
                      <input
                        type="text"
                        value={linkSlug}
                        onChange={e => setLinkSlug(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleLink() }}
                        placeholder="lazygrip.net/sequences/your-sequence"
                        autoFocus
                        style={{
                          width: '100%', padding: '7px 10px',
                          border: `0.5px solid ${linkError ? '#c0392b' : 'var(--border-strong)'}`,
                          borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)',
                          background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                          fontFamily: 'var(--font-mono)',
                          marginBottom: 6,
                          boxSizing: 'border-box',
                        }}
                      />
                      {linkError && (
                        <p style={{ fontSize: 'var(--text-xs)', color: '#c0392b', marginBottom: 6 }}>{linkError}</p>
                      )}
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={handleLink}
                          disabled={!linkSlug.trim() || linkLoading}
                          style={{
                            flex: 1, padding: '6px 10px',
                            borderRadius: 'var(--radius-md)',
                            border: 'none',
                            background: 'var(--accent)',
                            color: 'white',
                            cursor: (!linkSlug.trim() || linkLoading) ? 'not-allowed' : 'pointer',
                            fontSize: 'var(--text-xs)', fontWeight: 500,
                            fontFamily: 'var(--font-sans)',
                            opacity: (!linkSlug.trim() || linkLoading) ? 0.6 : 1,
                          }}
                        >
                          {linkLoading ? 'Linking...' : 'Link'}
                        </button>
                        <button
                          onClick={() => { setShowLinkInput(false); setLinkSlug(''); setLinkError(null) }}
                          disabled={linkLoading}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 'var(--radius-md)',
                            border: '0.5px solid var(--border-strong)',
                            background: 'none',
                            color: 'var(--text-muted)',
                            cursor: 'pointer', fontSize: 'var(--text-xs)',
                            fontFamily: 'var(--font-sans)',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* Talent string */}
          {!isCollection && selectedVersion?.talent_string && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px',
            }}>
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 8 }}>Talent build</h3>
              <div style={{ position: 'relative' }}>
                <div style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  background: 'var(--bg-tertiary)',
                  padding: '8px',
                  paddingRight: 44,
                  borderRadius: 'var(--radius-sm)',
                  wordBreak: 'break-all',
                  color: 'var(--text-secondary)',
                }}>
                  {selectedVersion.talent_string}
                </div>
                <CopyButton text={selectedVersion.talent_string} label="Copy talent build" style={{ position: 'absolute', top: 6, right: 6 }} />
              </div>
            </div>
          )}

          {/* Performance notes */}
          {selectedVersion?.performance_notes && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px',
            }}>
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 8 }}>Performance notes</h3>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {selectedVersion.performance_notes}
              </p>
            </div>
          )}

          {/* Warcraft Logs */}
          {warcraftLogsHref && (
            <div style={{
              background: 'var(--bg-primary)',
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px',
            }}>
              <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 8 }}>Warcraft Logs</h3>
              <a
                href={warcraftLogsHref}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 'var(--text-xs)', color: 'var(--accent)', wordBreak: 'break-all' }}
              >
                View log report
              </a>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

interface CommentThreadProps {
  comment: Comment
  user: any
  isOwner: boolean
  replyingTo: string | null
  replyText: string
  onReplyClick: (id: string) => void
  onReplyTextChange: (text: string) => void
  onReplySubmit: (parentId: string) => void
  onDelete: (id: string) => void
  editingId: string | null
  editText: string
  editSaving: boolean
  editError: string | null
  onEditClick: (id: string, currentBody: string) => void
  onEditTextChange: (text: string) => void
  onEditSubmit: (id: string) => void
  depth?: number
}

function CommentThread({
  comment, user, isOwner, replyingTo, replyText,
  onReplyClick, onReplyTextChange, onReplySubmit, onDelete,
  editingId, editText, editSaving, editError,
  onEditClick, onEditTextChange, onEditSubmit, depth = 0,
}: CommentThreadProps) {
  const isReplying = replyingTo === comment.id
  const isEditing = editingId === comment.id
  const canDelete = user && (user.id === comment.author_id || isOwner)
  // Author-only, deliberately narrower than canDelete: a sequence owner may
  // remove someone else's comment from their own sequence, but rewriting
  // someone else's words is a different and much more sensitive action, so
  // isOwner does not grant it the way it grants delete.
  //
  // source === 'web' hides the button on Discord-relayed comments rather
  // than showing it and letting api/comments/edit's 409 explain why after
  // the fact -- the route enforces this regardless, this is purely so the
  // person doesn't hit a confusing rejection on a comment they could never
  // have edited here in the first place.
  const canEdit = user && user.id === comment.author_id && comment.source === 'web'

  return (
    <div id={`comment-${comment.id}`} style={{ marginLeft: depth > 0 ? 20 : 0 }}>
      <div style={{ display: 'flex', gap: 10 }}>
        {depth > 0 && (
          <div style={{ paddingTop: 6, color: 'var(--text-muted)', flexShrink: 0 }}>
            <CornerDownRight size={13} />
          </div>
        )}
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'var(--accent-subtle)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--accent-text)',
          flexShrink: 0,
        }}>
          {(comment.author?.username ?? '?')[0].toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', marginBottom: 4 }}>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--text-primary)' }}>
              {comment.author?.username ? (
                <a
                  href={`/user/${comment.author.username}`}
                  style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 500 }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-primary)')}
                >
                  {comment.author.username}
                </a>
              ) : comment.author?.username}
            </span>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }} suppressHydrationWarning>
              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 4, alignItems: 'center' }}>
              {user && (
                <button
                  onClick={() => onReplyClick(comment.id)}
                  style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', fontSize: 'var(--text-xs)',
                    color: isReplying ? 'var(--accent)' : 'var(--text-muted)',
                    fontFamily: 'var(--font-sans)',
                    padding: '2px 4px', borderRadius: 4,
                  }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                  onMouseLeave={e => (e.currentTarget.style.color = isReplying ? 'var(--accent)' : 'var(--text-muted)')}
                >
                  {isReplying ? 'Cancel' : 'Reply'}
                </button>
              )}
              {canEdit && !isEditing && (
                <button
                  onClick={() => onEditClick(comment.id, comment.body)}
                  title="Edit comment"
                  style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', color: 'var(--text-muted)',
                    padding: '2px 4px', borderRadius: 4,
                    display: 'flex', alignItems: 'center',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
                >
                  <Pencil size={12} />
                </button>
              )}
              {canDelete && (
                <button
                  onClick={() => onDelete(comment.id)}
                  title="Delete comment"
                  style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', color: 'var(--text-muted)',
                    padding: '2px 4px', borderRadius: 4,
                    display: 'flex', alignItems: 'center',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.color = '#c0392b')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>
          {isEditing ? (
            <div style={{ marginTop: 4 }}>
              <textarea
                value={editText}
                onChange={e => onEditTextChange(e.target.value)}
                rows={3}
                style={{
                  width: '100%', padding: '8px 10px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  resize: 'vertical', fontFamily: 'var(--font-sans)',
                  marginBottom: 6,
                }}
              />
              {editError && (
                <p style={{ fontSize: 'var(--text-xs)', color: '#c0392b', marginBottom: 6 }}>{editError}</p>
              )}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  onClick={() => onEditSubmit(comment.id)}
                  disabled={!editText.trim() || editSaving}
                  style={{
                    padding: '5px 12px', background: 'var(--accent)', color: 'white',
                    border: 'none', borderRadius: 'var(--radius-md)',
                    cursor: editSaving ? 'not-allowed' : 'pointer',
                    opacity: editSaving ? 0.7 : 1,
                    fontSize: 'var(--text-xs)', fontWeight: 500,
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  {editSaving ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={() => onEditClick(comment.id, comment.body)}
                  disabled={editSaving}
                  style={{
                    padding: '5px 12px', background: 'none',
                    border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
                    cursor: 'pointer', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
              {comment.body}
            </p>
          )}

          {isReplying && (
            <div style={{ marginTop: 10 }}>
              <textarea
                value={replyText}
                onChange={e => onReplyTextChange(e.target.value)}
                placeholder={`Reply to ${comment.author?.username}...`}
                rows={2}
                autoFocus
                style={{
                  width: '100%', padding: '8px 10px',
                  border: '0.5px solid var(--accent)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  resize: 'vertical', fontFamily: 'var(--font-sans)',
                  marginBottom: 6,
                }}
              />
              <button
                onClick={() => onReplySubmit(comment.id)}
                disabled={!replyText.trim()}
                style={{
                  padding: '6px 14px', background: 'var(--accent)', color: 'white',
                  border: 'none', borderRadius: 'var(--radius-md)',
                  cursor: 'pointer', fontSize: 'var(--text-xs)', fontWeight: 500,
                  fontFamily: 'var(--font-sans)',
                }}
              >
                Post reply
              </button>
            </div>
          )}
        </div>
      </div>

      {comment.replies && comment.replies.length > 0 && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {comment.replies.map(reply => (
            <CommentThread
              key={reply.id}
              comment={reply}
              user={user}
              isOwner={isOwner}
              replyingTo={replyingTo}
              replyText={replyText}
              onReplyClick={onReplyClick}
              onReplyTextChange={onReplyTextChange}
              onReplySubmit={onReplySubmit}
              onDelete={onDelete}
              editingId={editingId}
              editText={editText}
              editSaving={editSaving}
              editError={editError}
              onEditClick={onEditClick}
              onEditTextChange={onEditTextChange}
              onEditSubmit={onEditSubmit}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function flattenComments(nested: Comment[]): Comment[] {
  const result: Comment[] = []
  function walk(comments: Comment[]) {
    for (const c of comments) {
      result.push(c)
      if (c.replies?.length) walk(c.replies)
    }
  }
  walk(nested)
  return result
}

function Badge({ color, children }: { color: string; children: React.ReactNode }) {
  const hex = color.startsWith('#') ? color.slice(1) : 'aaaaaa'
  const r = parseInt(hex.slice(0,2), 16) || 100
  const g = parseInt(hex.slice(2,4), 16) || 100
  const b = parseInt(hex.slice(4,6), 16) || 100
  return (
    <span style={{
      fontSize: 'var(--text-xs)', fontWeight: 500, padding: '3px 8px',
      borderRadius: 'var(--radius-sm)',
      background: `rgba(${r},${g},${b},0.12)`,
      color: color === '#888' ? 'var(--text-secondary)' : color,
      border: `0.5px solid rgba(${r},${g},${b},0.2)`,
    }}>
      {children}
    </span>
  )
}

function StepLine({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]|\/\w+)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('/')) return <span key={i} style={{ color: 'var(--accent)' }}>{part}</span>
        if (part.startsWith('[')) return <span key={i} style={{ color: '#5a8dee' }}>{part}</span>
        return <span key={i}>{part}</span>
      })}
    </>
  )
}
