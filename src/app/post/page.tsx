'use client'
import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { WOW_CLASSES, CONTENT_TYPES, STEP_FUNCTIONS, GAME_VERSIONS, isGameVersion, slugify } from '@/lib/wow-data'
import { AlertCircle, Wand2 } from 'lucide-react'
import TiptapEditor from '@/components/editor/TiptapEditor'
import type { SequenceStep, ActionNode } from '@/types'
import { sanitizeWarcraftLogsUrl } from '@/lib/url-safety'
import { notifyDiscord } from '@/lib/notify-discord'
import { trackEvent } from '@/lib/analytics'
import { useUsernameGate } from '@/lib/useUsernameGate'
import PostingEligibilityChecklist from '@/components/PostingEligibilityChecklist'
import MacroCheckHeadsUp from '@/components/post/MacroCheckHeadsUp'
import { LATEST_PATCH, PATCH_VERSIONS } from '@/lib/patches'
import { isAutoDecodedExport } from '@/lib/auto-decoded-export'
import { playedSteps, toSequenceStep } from '@/lib/sequence-steps'

const EMPTY_FORM = {
  title: '',
  description: '',
  class_id: '',
  spec_name: '',
  content_type: 'mythic_plus',
  hero_talent: '',
  patch_version: LATEST_PATCH,
  grip_version: '',
  // Derived from the export envelope on decode, never typed by a human, so
  // there is no form control for it anywhere on this page. It lives in the
  // form object only because that is how every other decoded value reaches
  // the payload builder.
  wow_build: '',
  step_function: 'Sequential',
  grip_string: '',
  raw_steps_text: '',
  talent_string: '',
  warcraftlogs_url: '',
  performance_notes: '',
  // Which client this is for. Declared by the author (Forever and Classic Era share
  // interface 16001, so nothing in an export says which). Written through
  // set_sequence_game_version, not through the draft RPCs, which do not take it.
  game_version: 'retail',
}

// Per-sequence data for collection imports
interface CollectionSequence {
  index: number
  name: string
  title: string           // editable label stored inside collection_sequences
  talent_string: string   // per-sequence, may differ between ST/MT
  steps: SequenceStep[]
  // Hierarchical Loop/If/Action tree for this entry, when the decoder
  // produced one (see ActionNode in src/types). Optional/nullable --
  // populated from the decode response's per-sequence `.actions`, carried
  // straight through to collection_sequences on publish. See the "steps
  // discarded .actions" note below runDecode for why this exists.
  actions: ActionNode[] | null
  stepFunction: string
  classID: number | null
  specID: number | null
  checked: boolean
}

// MOVED TO src/lib/notify-discord.ts ON 2026-08-14, imported at the top of this
// file. It was defined here, and a second caller arrived:
// src/app/sequences/[slug]/update/UpdateSequenceClient.tsx publishes a whole new version
// through publish_sequence_version and never told Discord about any of them.
// The module header records how that was found.

// THE EXPORT ENVELOPE, WHICH IS WHERE THE ADDON VERSION ACTUALLY LIVES.
//
// Both decode branches used to write meta.version into grip_version. meta.version
// is the WIRE FORMAT version of the envelope, currently 5. It is not the addon
// version and it never was. Measured on 2026-08-11 by decoding all 65 published
// exports: 29 rows hold a grip_version that disagrees with the addon version
// inside their own export, and 8 of those literally read "5". Every post through
// this form repeated it, which is why migration 019 ships a backfill beside this
// fix.
//
// meta.version is left alone everywhere else on this page. It is a legitimate
// format-handling value; storing it as if it were the addon version was the
// defect, not reading it.
//
// patch_version IS DELIBERATELY NOT READ FROM THE ENVELOPE, and an earlier draft
// of this function did read it. The envelope carries wowPatch, so a future
// reader will see this function ignoring a value that is sitting right there and
// helpfully wire it up. Do not.
//
// grip_version and wow_build are MACHINE FACTS: which addon version wrote the
// export, and which client build it ran on. The envelope is authoritative for
// both because the envelope is the only thing that was present when they were
// true. patch_version answers a different question, which is which patch the
// sequence IS FOR, and that is a claim the author makes about their own work. An
// export produced on a 12.0.7 client can be intended for 12.1, and saying so is
// the entire point of the field.
//
// This is measured, not argued. Between 19:54 and 20:17 on 2026-08-11, roughly
// half a minute apart, seven published rows moved from patch_version 12.0.7 to
// 12.1. Every one of those exports still says wowPatch 12.0.7, and the live
// client is still 12.0.7.68974 in EU and 12.0.7.68887 in US. That is an author
// walking their own sequences and relabelling them for the new patch. Reading
// the envelope here would have overwritten that choice on the author's next
// paste, and the backfill that shipped in the same draft would have reverted all
// seven within minutes of the migration being applied.
//
// PATCH_VERSIONS stays above because the patch <select> still renders from it.
// It is simply not this function's business.
//
// The decode API needs no change to support this. src/app/api/decode-grip/route.ts
// returns meta: decoded.meta unmodified for !EMS1! and !GRIP1!, and that object
// already carries envelope.addonVersion and envelope.wowBuild. A !FRG1! export
// carries them when its payload is a native one, and leaves them empty otherwise.
//
// A !GSE3! export has no GRIP envelope at all, so both come back empty, this
// returns an empty object, and whatever the form already held stands. Each field
// is applied ONLY when the envelope holds a non-empty string, so a legacy export
// never blanks a value that was already there.
function envelopeUpdates(meta: any): Partial<typeof EMPTY_FORM> {
  const updates: Partial<typeof EMPTY_FORM> = {}
  const envelope = meta?.envelope ?? {}
  const addonVersion = typeof envelope.addonVersion === 'string' ? envelope.addonVersion.trim() : ''
  const wowBuild = typeof envelope.wowBuild === 'string' ? envelope.wowBuild.trim() : ''

  if (addonVersion) updates.grip_version = addonVersion
  if (wowBuild) updates.wow_build = wowBuild

  return updates
}

function PostForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get('edit')
  const editMode = searchParams.get('mode') ?? 'update'
  const isEditMode = !!editId
  // Direct link to a specific draft, e.g. from the profile Drafts tab.
  // Distinct from editId: this is a not-yet-published sequences.draft row,
  // not an already-published sequence being edited via ?edit=.
  const draftIdParam = searchParams.get('draftId')
  // Explicit "start fresh" from the header Post Sequence button -- skips
  // both the draftId lookup and the ambient single-draft auto-resume, since
  // clicking that button means "I want a new one," not "resume my last one."
  const forceNew = searchParams.get('new') === '1'

  const supabase = createClient()

  // The draft and publish RPCs do not take a game version, so it is written with its own
  // call (migration 050). Before a publish it throws, so a Forever sequence is never
  // published as retail without the author seeing an error. The function returns early when
  // the value is already set, so calling it on every autosave costs one cheap round trip.
  async function applyGameVersion(sequenceId: string, version: string) {
    if (!isGameVersion(version)) return
    const { error: gvError } = await supabase.rpc('set_sequence_game_version', {
      p_sequence_id: sequenceId,
      p_game_version: version,
    })
    if (gvError) throw gvError
  }

  // For the two paths that publish in one write and never hold the new row's id. The row is
  // already live when this runs, so a failure here is logged rather than thrown: throwing
  // would show an error on a sequence that published, and invite a duplicate. The author can
  // still change it on the sequence page.
  async function applyGameVersionBySlug(slug: string, version: string) {
    if (!isGameVersion(version) || version === 'retail') return
    try {
      const { data: row } = await supabase.from('sequences').select('id').eq('slug', slug).single()
      if (row?.id) await applyGameVersion(row.id, version)
    } catch (err) {
      console.error('[post] could not set game version after publish:', err)
    }
  }

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [showUsernameModal, setShowUsernameModal] = useState(false)
  const [gatedUserId, setGatedUserId] = useState<string | null>(null)
  const { checkGate } = useUsernameGate()
  const [loadingEdit, setLoadingEdit] = useState(isEditMode)
  const [editSlug, setEditSlug] = useState<string | null>(null)
  // ?gv=forever comes from the Workshop, so a Forever build is not filed as retail.
  const gameVersionParam = searchParams.get('gv')
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    game_version: isGameVersion(gameVersionParam) ? gameVersionParam : EMPTY_FORM.game_version,
  }))
  // Mirrors `form` at all times. autosave() reads from this instead of the
  // `form` closure directly, because scheduleAutosave/setField are plain
  // functions redefined every render -- without this ref, the debounced
  // timeout callback closes over whatever `form` was at the render that
  // scheduled it, not the latest value by the time the timeout fires.
  const formRef = useRef(form)
  useEffect(() => { formRef.current = form }, [form])

  // Decode state
  const [decoding, setDecoding] = useState(false)
  const [decodeError, setDecodeError] = useState<string | null>(null)
  const [stepsAutoPopulated, setStepsAutoPopulated] = useState(false)
  const [decodedSteps, setDecodedSteps] = useState<SequenceStep[] | null>(null)
  // The hierarchical actions tree for the decoded single sequence, kept
  // alongside decodedSteps for the same lifetime (set together, cleared
  // together). Previously there was no equivalent of this at all -- the
  // decode response's `.actions` was read into nothing and the flat `.steps`
  // was the only thing that survived past runDecode. See migration 025.
  const [decodedActions, setDecodedActions] = useState<ActionNode[] | null>(null)
  // Mirrors the two above for the same reason formRef exists: the first hand edit of the
  // steps clears them, and the autosave it schedules must not see the old list.
  const decodedRef = useRef({ steps: decodedSteps, actions: decodedActions })
  useEffect(() => { decodedRef.current = { steps: decodedSteps, actions: decodedActions } }, [decodedSteps, decodedActions])
  // Original author as declared in the export's exportMeta.author field, single-sequence
  // imports only. Not user-editable; flows straight through to create_sequence_with_version.
  const [originalAuthor, setOriginalAuthor] = useState<string | null>(null)
  const decodeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Collection state -- non-null when a collection export is detected
  const [collectionSequences, setCollectionSequences] = useState<CollectionSequence[] | null>(null)
  // Mirrors collectionSequences for the same reason formRef exists: autosave's
  // debounced setTimeout callback closes over whatever this was at the render
  // that scheduled it, not the latest value, unless read from a ref instead.
  const collectionSequencesRef = useRef<CollectionSequence[] | null>(null)
  useEffect(() => { collectionSequencesRef.current = collectionSequences }, [collectionSequences])
  // Shared title for the collection page
  const [collectionTitle, setCollectionTitle] = useState('')
  const collectionTitleRef = useRef('')
  useEffect(() => { collectionTitleRef.current = collectionTitle }, [collectionTitle])
  // AN EDIT NEVER CREATES A VERSION. The Edit button (mode=edit) always saves in place
  // through update_sequence_metadata. A new version, with its own label and changelog, is
  // the Update button's job and lives on /sequences/[slug]/update. This used to be an
  // opt-in checkbox that started unticked, so a plain description edit silently minted a
  // version whose label came from a formula that ignored the author's own labels
  // (2026-10-07: v2.0 followed by an auto-named 1.2 on the same macro). Only a bare
  // ?edit= link with no mode, which nothing in the app generates, still reaches the
  // versioned branch below.
  const minorEdit = editMode === 'edit'

  // THE MACRO AS IT WAS WHEN THIS EDIT SESSION OPENED, captured in
  // loadSequence below and compared against on submit.
  //
  // WHY IT EXISTS. A minor edit calls update_sequence_metadata, which writes
  // grip_string and raw_steps along with the title and the notes, so an author
  // can replace the entire published macro through that path. Until 2026-08-14
  // the minorEdit branch did not call notifyDiscord at all, so those edits
  // reached the site and never reached the forum: measured on the live
  // database, nine of MFDOOM's ten edits between 2026-08-12 and 2026-08-14
  // produced no version row, no card and a null last_discord_notified_at, while
  // gripbot's hourly sweep renamed their threads and made it look as though the
  // bridge had noticed.
  //
  // WHY A REF AND NOT STATE. Nothing renders from it. It is read once inside
  // handleSubmit and written twice, and as state each write would re-render the
  // whole form for no visible change.
  //
  // WHY THE LOADED VALUE RATHER THAN A DIRTY FLAG. An author who pastes a new
  // export, changes their mind and pastes the original back has not changed the
  // published macro, and a dirty flag would post a card saying they had. The
  // comparison is against the string itself for that reason.
  //
  // IT IS NORMALISED THE SAME WAY THE PAYLOAD IS -- trimmed, empty becoming
  // null -- because that is the value the RPC actually wrote. Comparing a
  // trimmed payload against an untrimmed baseline would report a change for a
  // trailing newline nobody typed and post a card for it.
  const loadedGripStringRef = useRef<string | null>(null)

  // Draft autosave state. draftId is the sequences.id of a not-yet-published
  // draft row created by create_draft_sequence -- distinct from editSlug/editId,
  // which refer to an already-published sequence being edited via ?edit=.
  // A new sequence has no draftId until the first autosave fires (requires
  // class_id + content_type to both be set, since both are NOT NULL columns).
  const [draftId, setDraftId] = useState<string | null>(null)
  const draftIdRef = useRef<string | null>(null)
  useEffect(() => { draftIdRef.current = draftId }, [draftId])
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const autosaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Guards against overlapping autosave calls firing out of order (e.g. a slow
  // create_draft_sequence response landing after a later update_draft_sequence
  // already started). Not a full mutex, just prevents the classic double-create.
  const autosaveInFlightRef = useRef(false)

  const selectedClass = WOW_CLASSES.find(c => c.id === Number(form.class_id))
  const selectedSpec = selectedClass?.specs.find(s => s.name === form.spec_name)
  const heroTalentOptions = selectedSpec?.heroTalents ?? []

  // Draft recovery: sequences.id + minimal display fields for any of the
  // user's own in-progress drafts found on page load. Populated only when
  // more than one draft exists, since with exactly one we resume it directly
  // without asking. Never touched when isEditMode is true.
  const [pendingDrafts, setPendingDrafts] = useState<Array<{ id: string; title: string; class_name: string; updated_at: string }> | null>(null)
  // Not checking on ?new=1: the person has already said they want a blank form, so
  // there is no ambient scan to wait for and no spinner to show. This is the piece
  // the old forceNew reset block set by hand; as initial state it is right from the
  // first render instead of one render later.
  const [checkingDrafts, setCheckingDrafts] = useState(!isEditMode && !forceNew)

  // Declared above the draft effect below, which calls it. A function declaration
  // is hoisted, but an effect that calls one declared after it is what
  // react-hooks/immutability reports as "accessed before it is declared". The body
  // is unchanged.
  function resumeDraft(data: any) {
    setDraftId(data.id)
    draftIdRef.current = data.id

    // Plain text cannot say that a step is switched off, so the box holds the steps
    // that play. The list that is saved keeps the others with their mark.
    let raw_steps_text = ''
    if (Array.isArray(data.raw_steps)) {
      raw_steps_text = playedSteps<SequenceStep>(data.raw_steps).map(s =>
        typeof s === 'string' ? s : s.text || ''
      ).join('\n')
      setDecodedSteps(data.raw_steps)
      setDecodedActions(Array.isArray(data.actions) ? data.actions : null)
      // Until the steps text is edited. handleStepsChange clears the two above then.
      setStepsAutoPopulated(true)
    }

    setForm({
      title: data.title === 'Untitled draft' ? '' : (data.title ?? ''),
      description: data.description ?? '',
      class_id: String(data.class_id ?? ''),
      spec_name: data.spec_name ?? '',
      content_type: data.content_type ?? 'mythic_plus',
      hero_talent: data.hero_talent ?? '',
      patch_version: data.patch_version ?? LATEST_PATCH,
      grip_version: data.grip_version ?? '',
      wow_build: data.wow_build ?? '',
      step_function: data.step_function ?? 'Sequential',
      grip_string: data.grip_string ?? '',
      raw_steps_text,
      talent_string: data.talent_string ?? '',
      warcraftlogs_url: data.warcraftlogs_url ?? '',
      performance_notes: data.performance_notes ?? '',
      game_version: isGameVersion(data.game_version) ? data.game_version : 'retail',
    })

    // Collection draft: restore collectionTitle/collectionSequences the same
    // way the ?edit= load path does, except checked reflects the actual
    // stored value rather than being forced to true -- autosave now saves
    // real checked state (see updateCollectionSequence/select-all/deselect-all),
    // so resuming a draft has to respect whatever was left checked/unchecked,
    // not silently re-select everything.
    if (Array.isArray(data.collection_sequences) && data.collection_sequences.length > 0) {
      setCollectionTitle(data.title === 'Untitled draft' ? '' : (data.title ?? ''))
      setCollectionSequences(
        data.collection_sequences.map((s: any, i: number) => ({
          index: i,
          name: s.name,
          title: s.name,
          talent_string: s.talent_string ?? '',
          steps: s.steps ?? [],
          actions: Array.isArray(s.actions) ? s.actions : null,
          stepFunction: s.stepFunction ?? 'Sequential',
          classID: null,
          specID: null,
          checked: s.checked ?? true,
        }))
      )
    } else {
      setCollectionSequences(null)
      setCollectionTitle('')
    }

    setPendingDrafts(null)
  }

  // STARTING A NEW SEQUENCE RESETS THIS FORM BY REMOUNTING IT, NOT BY LISTING
  // WHAT TO CLEAR.
  //
  // PostForm does not remount on a same-route navigation -- going from
  // /post?draftId=X to /post?new=1 reuses the component and only re-runs effects
  // -- so this block used to clear each piece of loaded state by hand. That list
  // was wrong once already: collection state was added to it later, after
  // resumeDraft started populating it, and any future state added to this
  // component is wrong by default until someone remembers this block.
  //
  // PostPage now gives PostForm a key derived from ?new=, so React discards the
  // whole component on that transition and every piece of state goes back to its
  // initial value at once. `checkingDrafts` starts false when forceNew is set,
  // which is the only thing the old block did that initial state could not.
  //
  // The reset also stops being a synchronous setState inside an effect, which is
  // what react-hooks/set-state-in-effect reported here.
  useEffect(() => {
    if (editId) return
    if (forceNew) return

    async function checkForDrafts() {
      setCheckingDrafts(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setCheckingDrafts(false); return }

      // Came from a direct link to a specific draft (profile Drafts tab).
      // Load exactly that row and skip the ambient scan/chooser entirely --
      // the person already told us which draft they want.
      if (draftIdParam) {
        const { data, error } = await supabase
          .from('sequences')
          .select('id, title, class_name, content_type, updated_at, description, class_id, spec_name, hero_talent, patch_version, grip_version, wow_build, step_function, grip_string, raw_steps, actions, talent_string, warcraftlogs_url, performance_notes, collection_sequences, game_version')
          .eq('id', draftIdParam)
          .eq('author_id', user.id)
          .eq('status', 'draft')
          .single()

        if (error || !data) {
          // Draft may have been published or deleted since the link was
          // generated. Fall through to the ambient scan rather than
          // stranding the person on a dead link.
          setCheckingDrafts(false)
        } else {
          resumeDraft(data)
          setCheckingDrafts(false)
        }
        return
      }

      const { data, error } = await supabase
        .from('sequences')
        .select('id, title, class_name, content_type, updated_at, description, class_id, spec_name, hero_talent, patch_version, grip_version, wow_build, step_function, grip_string, raw_steps, actions, talent_string, warcraftlogs_url, performance_notes, collection_sequences, game_version')
        .eq('author_id', user.id)
        .eq('status', 'draft')
        .order('updated_at', { ascending: false })

      if (error || !data || data.length === 0) { setCheckingDrafts(false); return }

      if (data.length === 1) {
        resumeDraft(data[0])
      } else {
        // More than one in-progress draft -- don't guess which one the
        // person meant to come back to, surface a small chooser instead.
        setPendingDrafts(data.map(d => ({ id: d.id, title: d.title, class_name: d.class_name, updated_at: d.updated_at })))
      }
      setCheckingDrafts(false)
    }

    checkForDrafts()
    // supabase is the browser client singleton, the same object on every render,
    // so it adds no runs to this effect.
  }, [editId, draftIdParam, forceNew, supabase])

  async function discardDraft(id: string) {
    // Explicit discard only -- never automatic. Deletes a draft row the
    // person chose not to resume, from the multi-draft chooser.
    await supabase.from('sequences').delete().eq('id', id).eq('status', 'draft')
    setPendingDrafts(prev => prev ? prev.filter(d => d.id !== id) : prev)
  }

  useEffect(() => {
    if (!editId) return

    async function loadSequence() {
      setLoadingEdit(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const { data, error } = await supabase
        .from('sequences')
        .select('*')
        .eq('id', editId)
        .eq('author_id', user.id)
        .single()

      if (error || !data) {
        router.push('/browse')
        return
      }

      setEditSlug(data.slug)

      // THE BASELINE FOR THE MINOR-EDIT DISCORD DECISION. Captured here rather
      // than derived from `form` later because this is the only moment the
      // PUBLISHED value is known: every keystroke after this line moves
      // form.grip_string, and in edit mode autosave writes those keystrokes
      // through to the live row on an 800ms debounce, so by submit time neither
      // the form nor the database still holds what was published.
      //
      // Normalised exactly as payload.grip_string is normalised on submit, so
      // the two are comparable without either side re-deriving the rule.
      loadedGripStringRef.current = (data.grip_string ?? '').trim() || null

      let raw_steps_text = ''
      if (Array.isArray(data.raw_steps)) {
        raw_steps_text = playedSteps<SequenceStep>(data.raw_steps).map(s =>
          typeof s === 'string' ? s : s.text || ''
        ).join('\n')
        // The stored list and its tree are what a save writes back, with their marks,
        // until the steps text is edited. handleStepsChange clears them then.
        setDecodedSteps(data.raw_steps)
        setDecodedActions(Array.isArray(data.actions) ? data.actions : null)
        setStepsAutoPopulated(true)
      }

      setForm({
        title: data.title ?? '',
        description: data.description ?? '',
        class_id: String(data.class_id ?? ''),
        spec_name: data.spec_name ?? '',
        content_type: data.content_type ?? 'mythic_plus',
        hero_talent: data.hero_talent ?? '',
        patch_version: data.patch_version ?? LATEST_PATCH,
        grip_version: data.grip_version ?? '',
        wow_build: data.wow_build ?? '',
        step_function: data.step_function ?? 'Sequential',
        grip_string: data.grip_string ?? '',
        raw_steps_text,
        talent_string: data.talent_string ?? '',
        warcraftlogs_url: data.warcraftlogs_url ?? '',
        performance_notes: data.performance_notes ?? '',
        game_version: isGameVersion(data.game_version) ? data.game_version : 'retail',
      })

      // If this is a collection, pre-populate collectionTitle and collectionSequences
      if (Array.isArray(data.collection_sequences) && data.collection_sequences.length > 0) {
        setCollectionTitle(data.title ?? '')
        setCollectionSequences(
          data.collection_sequences.map((s: any, i: number) => ({
            index: i,
            name: s.name,
            title: s.name,
            talent_string: s.talent_string ?? '',
            steps: s.steps ?? [],
            actions: Array.isArray(s.actions) ? s.actions : null,
            stepFunction: s.stepFunction ?? 'Sequential',
            classID: null,
            specID: null,
            checked: true,
          }))
        )
      }

      setLoadingEdit(false)
    }

    loadSequence()
    // router and supabase keep one identity while the form is mounted (Next's router
    // instance and the browser client singleton), so editId still drives this effect.
  }, [editId, router, supabase])

  function handleStepsChange(value: string) {
    setField('raw_steps_text', value)
    if (stepsAutoPopulated) {
      setStepsAutoPopulated(false)
      setDecodedSteps(null)
      // The actions tree describes the ORIGINAL decoded structure. Once the
      // person hand-edits the flat text, that structure no longer matches
      // what they typed -- publishing the stale tree alongside edited text
      // would show loop grouping that doesn't correspond to the real steps.
      // Safer to drop it and fall back to the flat renderer, same as any
      // other row with no actions data.
      setDecodedActions(null)
    }
  }

async function runDecode(exportString: string) {
  setDecoding(true)
  setDecodeError(null)
  setCollectionSequences(null)
  setCollectionTitle('')
  setOriginalAuthor(null)
  // Clear any single-sequence decode state left over from an earlier attempt
  // in this session. Without this, decoding a single sequence and then
  // decoding a COLLECTION export afterward (without navigating away) would
  // leave decodedSteps/decodedActions holding the discarded single-sequence
  // data. The collection branch below never touches these two, so
  // resolveStepsAndActions would keep returning that stale data on every
  // autosave -- and unlike the explicit collection publish path (which
  // intentionally sends p_raw_steps: null), autosave's update_sequence_metadata
  // call sends whatever resolveStepsAndActions returns unconditionally,
  // writing a leftover single sequence's steps/actions onto a collection row
  // where they don't belong. Pre-existing gap for raw_steps/decodedSteps
  // found in self-audit while adding decodedActions alongside it; fixed here
  // for both rather than only closing it for the field just added.
  setDecodedSteps(null)
  setDecodedActions(null)

  try {
    const res = await fetch('/api/decode-grip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: exportString }),
    })

    const data = await res.json()

    if (!res.ok) {
      setDecodeError(data.error || 'Decode failed.')
      return
    }

    const sequences = data.sequences ?? []
    const meta = data.meta ?? {}

    if (sequences.length > 1) {
      // Collection export
      const anchor = sequences.find((s: any) => s.classId) ?? sequences[0]

      // exportMeta.author here is collection-level only -- one name applies
      // to the whole collection, same ceiling as resolveBuilderExportMeta's
      // firstNonEmpty on the toolbox side. Not per-sequence.
      const declaredAuthor = (meta.exportMeta?.author ?? '').trim()
      setOriginalAuthor(declaredAuthor || null)

      // Envelope-level, the same scope as classId/specId above, so it applies
      // to the whole collection rather than varying per sequence. See
      // envelopeUpdates for why this reads envelope.addonVersion rather than
      // meta.version, and why patch_version is not read from the envelope at
      // all even though the envelope carries it.
      const envelopeUpdate = envelopeUpdates(meta)
      if (Object.keys(envelopeUpdate).length) {
        setForm(f => ({ ...f, ...envelopeUpdate }))
      }

      if (anchor.classId) {
        const cls = WOW_CLASSES.find(c => c.id === anchor.classId)
        if (cls) {
          const updates: Partial<typeof EMPTY_FORM> = { class_id: String(cls.id) }
          if (anchor.specId) {
            const spec = cls.specs.find(s => s.id === anchor.specId)
            if (spec) updates.spec_name = spec.name
          }
          const firstVersion = anchor.versions?.[0]
          if (firstVersion?.stepFunction) {
            const map: Record<string, string> = {
              'Sequential': 'Sequential', 'Priority': 'Priority',
              'ReversePriority': 'Rev. Priority', 'Reverse Priority': 'Rev. Priority',
              'Rev. Priority': 'Rev. Priority', 'Random': 'Random',
            }
            const mapped = map[firstVersion.stepFunction]
            if (mapped) updates.step_function = mapped
          }
          setForm(f => ({ ...f, ...updates }))
        }
      }

      setCollectionSequences(
        sequences.map((s: any) => {
          const version = s.versions?.[0]
          return {
            index: sequences.indexOf(s),
            name: s.name,
            title: s.name,
            talent_string: '',
            steps: s.steps ?? [],
            // Previously never read here at all -- version.actions carries
            // the same hierarchical Loop/If/Action tree as the single-
            // sequence path below, and was being discarded on the collection
            // path exactly the same way. This is the root cause of Beard3d's
            // report: a Loop with Repeat > 1 inside a collection entry
            // displayed as one flat, unlabeled pass through its steps,
            // because nothing between here and the database ever carried the
            // repeat count through.
            actions: Array.isArray(version?.actions) ? version.actions : null,
            stepFunction: version?.stepFunction ?? 'Sequential',
            classID: s.classId ?? null,
            specID: s.specId ?? null,
            checked: true,
          }
        })
      )
      return
    }

    // Single sequence
    const seq = sequences[0]
    const steps: SequenceStep[] = (seq?.steps ?? []).map(toSequenceStep)
    setDecodedSteps(steps)
    // Same fix as the collection path above, for the single-sequence branch.
    // seq.versions[0].actions is the hierarchical tree; previously only
    // seq.steps (flat) was ever read here.
    const firstVersionActions = seq?.versions?.[0]?.actions
    setDecodedActions(Array.isArray(firstVersionActions) ? firstVersionActions : null)
    const stepsText = playedSteps(steps).map(s => s.text).join('\n---\n')
    setField('raw_steps_text', stepsText)
    setStepsAutoPopulated(true)

    // exportMeta.author is whatever the export blob declares as the original
    // author -- stored verbatim, no comparison against the uploading user.
    // Trust decisions belong to the toolbox's author-lock system, not this form.
    const declaredAuthor = (meta.exportMeta?.author ?? '').trim()
    setOriginalAuthor(declaredAuthor || null)

    const classId = meta.classId ?? seq?.classId
    const specId = meta.specId ?? seq?.specId
    const stepFunction = seq?.versions?.[0]?.stepFunction

    setForm(current => {
      const updates: Partial<typeof EMPTY_FORM> = {}
      if (!current.title.trim() && meta.exportMeta?.collectionName) {
        updates.title = meta.exportMeta.collectionName
      }
      // THE SECOND OF THE TWO DECODE BRANCHES, and the one that is easy to fix
      // alone and call it done. grip_version and wow_build come off the export
      // envelope here exactly as they do in the collection branch above, and
      // patch_version is left to the author in both; see envelopeUpdates.
      //
      // Note what this does NOT touch: updates.title above it. The title is
      // only filled from the export when the author has not typed one, which is
      // the same editorial deference patch_version now gets.
      Object.assign(updates, envelopeUpdates(meta))
      if (classId) {
        const cls = WOW_CLASSES.find(c => c.id === classId)
        if (cls) {
          updates.class_id = String(cls.id)
          if (specId) {
            const spec = cls.specs.find(s => s.id === specId)
            if (spec) updates.spec_name = spec.name
          }
        }
      }
      if (stepFunction) {
        const map: Record<string, string> = {
          'Sequential': 'Sequential', 'Priority': 'Priority',
          'ReversePriority': 'Rev. Priority', 'Reverse Priority': 'Rev. Priority',
          'Rev. Priority': 'Rev. Priority', 'Random': 'Random',
        }
        const mapped = map[stepFunction]
        if (mapped) updates.step_function = mapped
      }
      return { ...current, ...updates }
    })

  } catch {
    setDecodeError('Could not reach the decode API. Check your connection.')
  } finally {
    setDecoding(false)
  }
}

  function handleGripStringChange(value: string) {
    setField('grip_string', value)
    setDecodeError(null)
    setStepsAutoPopulated(false)
    setDecodedSteps(null)
    setCollectionSequences(null)
    setCollectionTitle('')
    setOriginalAuthor(null)

    if (decodeTimeoutRef.current) clearTimeout(decodeTimeoutRef.current)

    const trimmed = value.trim()
    if (!trimmed || !isAutoDecodedExport(trimmed)) {
      return
    }

    decodeTimeoutRef.current = setTimeout(() => {
      runDecode(trimmed)
    }, 800)
  }

  function updateCollectionSequence(index: number, updates: Partial<CollectionSequence>) {
    setCollectionSequences(prev =>
      prev ? prev.map(s => s.index === index ? { ...s, ...updates } : s) : prev
    )
    scheduleAutosave()
  }

  function setField(key: string, value: string) {
    setForm(f => ({ ...f, [key]: value }))
    scheduleAutosave()
  }

  function parseSteps(text: string) {
    if (!text.trim()) return null
    return text.split(/\n(?=\/|\d+\.)/).map((block, i) => ({
      index: i + 1,
      text: block.replace(/^\d+\.\s*/, '').trim(),
      char_count: block.trim().length,
    }))
  }

  // Pairs raw_steps with its matching actions tree, or null. The tree is
  // only trustworthy alongside decodedSteps -- it describes THAT exact
  // decode's structure. The moment raw_steps instead comes from
  // parseSteps(freeform textarea text), any previously-decoded tree no
  // longer corresponds to what's actually being submitted (handleStepsChange
  // already clears decodedActions when this happens, but resolving both
  // together here means a future call site can't reintroduce the mismatch by
  // reading decodedSteps and decodedActions independently).
  function resolveStepsAndActions(rawStepsText: string) {
    const { steps, actions } = decodedRef.current
    if (steps) {
      return { raw_steps: steps, actions }
    }
    return { raw_steps: parseSteps(rawStepsText), actions: null as ActionNode[] | null }
  }

  function descriptionIsEmpty(html: string) {
    if (!html) return true
    const stripped = html.replace(/<p><\/p>/g, '').replace(/<p>\s*<\/p>/g, '').trim()
    return stripped === ''
  }

  // Fires on a debounce after form changes. Two distinct branches:
  //
  // Edit mode (isEditMode true, editing an already-published sequence via
  // ?edit=): calls update_sequence_metadata in the background, same RPC the
  // minor-edit path already uses. This never creates a sequence_versions row
  // and never touches is_draft -- the sequence stays live and published the
  // whole time. The full versioned update (update_sequence_with_version,
  // with a changelog) stays a manual, explicit Save Changes action, never
  // something autosave triggers on its own.
  //
  // New sequence mode: skipped entirely for collections (collections have
  // their own separate publish path with no draft support yet -- out of
  // scope for this pass). Requires class_id + content_type before the first
  // call, since both are NOT NULL on sequences and create_draft_sequence
  // would fail without them. First call creates the draft row via
  // create_draft_sequence and stores the returned id; every call after that
  // updates the same row via update_draft_sequence.
  async function autosave() {
    if (autosaveInFlightRef.current) return

    const f = formRef.current
    if (!f.class_id || !f.content_type) return
    // Read together with the form, before the first await, so the two belong together.
    const { raw_steps, actions } = resolveStepsAndActions(f.raw_steps_text)

    const isCollection = !!collectionSequencesRef.current
    // The first draft save needs a title, for both shapes, because the slug is
    // minted from it right here and is never regenerated on later saves. Saving
    // before a title exists is what produced the untitled-draft-<base36> URLs
    // in production. This is the same role class_id/content_type play: a gate on
    // the first call only. Once a draft row exists, later saves still tolerate
    // an empty title via the 'Untitled draft' fallback below, unchanged.
    if (!draftIdRef.current) {
      const firstSaveTitle = isCollection
        ? collectionTitleRef.current.trim()
        : f.title.trim()
      if (!firstSaveTitle) return
    }

    autosaveInFlightRef.current = true
    setAutosaveStatus('saving')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        // Not logged in / session expired mid-edit. Don't leave the indicator
        // stuck on "Saving draft..." forever -- surface it as an error so
        // it's visible something didn't save, rather than silently hanging.
        setAutosaveStatus('error')
        autosaveInFlightRef.current = false
        return
      }

      const cls = WOW_CLASSES.find(c => c.id === Number(f.class_id))
      const spec = cls?.specs.find(s => s.name === f.spec_name)

      // Collection payload: same shape handleSubmit already builds for the
      // publish path (name/steps/stepFunction/talent_string per sequence).
      // Unchecked sequences are kept in the draft (unlike publish, which
      // filters to checked-only) -- a draft should preserve everything the
      // person has decoded, not silently drop rows they unchecked mid-edit.
      const collectionPayload = isCollection && collectionSequencesRef.current
        ? collectionSequencesRef.current.map(seq => ({
            name: seq.title.trim() || seq.name,
            steps: seq.steps,
            // Same as collectionData in the publish path below -- carry each
            // entry's decoded actions tree through the draft autosave too, so
            // a draft that's never explicitly published still preserves loop
            // structure if the person resumes and publishes later.
            actions: seq.actions ?? null,
            stepFunction: seq.stepFunction || f.step_function,
            talent_string: seq.talent_string.trim() || null,
            checked: seq.checked,
          }))
        : null

      const effectiveTitle = isCollection
        ? (collectionTitleRef.current.trim() || 'Untitled draft')
        : (f.title.trim() || 'Untitled draft')

      if (isEditMode) {
        const { error: rpcError } = await supabase.rpc('update_sequence_metadata', {
          p_sequence_id: editId,
          p_author_id: user.id,
          p_title: effectiveTitle,
          p_description: descriptionIsEmpty(f.description) ? null : f.description,
          p_class_id: Number(f.class_id),
          p_class_name: cls?.name ?? '',
          p_spec_id: spec?.id ?? null,
          p_spec_name: f.spec_name || null,
          p_content_type: f.content_type,
          p_hero_talent: f.hero_talent || null,
          p_patch_version: f.patch_version || null,
          p_grip_version: f.grip_version || null,
          p_wow_build: f.wow_build || null,
          p_step_function: f.step_function,
          p_step_count: raw_steps ? playedSteps(raw_steps).length : null,
          p_grip_string: f.grip_string.trim() || null,
          p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
          p_actions: actions ? JSON.stringify(actions) : null,
          p_talent_string: f.talent_string.trim() || null,
          p_warcraftlogs_url: f.warcraftlogs_url.trim() || null,
          p_performance_notes: f.performance_notes.trim() || null,
          p_collection_sequences: collectionPayload ? JSON.stringify(collectionPayload) : null,
        })
        if (rpcError) throw rpcError
      } else if (!draftIdRef.current) {
        const slug = slugify(effectiveTitle) + '-' + Date.now().toString(36)
        const { data, error: rpcError } = await supabase.rpc('create_draft_sequence', {
          p_author_id: user.id,
          p_title: effectiveTitle,
          p_slug: slug,
          p_description: descriptionIsEmpty(f.description) ? null : f.description,
          p_class_id: Number(f.class_id),
          p_class_name: cls?.name ?? '',
          p_spec_id: spec?.id ?? null,
          p_spec_name: f.spec_name || null,
          p_content_type: f.content_type,
          p_hero_talent: f.hero_talent || null,
          p_patch_version: f.patch_version || null,
          p_grip_version: f.grip_version || null,
          p_wow_build: f.wow_build || null,
          p_step_function: f.step_function,
          p_step_count: raw_steps ? playedSteps(raw_steps).length : null,
          p_grip_string: f.grip_string.trim() || null,
          p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
          p_actions: actions ? JSON.stringify(actions) : null,
          p_talent_string: f.talent_string.trim() || null,
          p_warcraftlogs_url: f.warcraftlogs_url.trim() || null,
          p_performance_notes: f.performance_notes.trim() || null,
          p_original_author: originalAuthor,
          p_collection_sequences: collectionPayload ? JSON.stringify(collectionPayload) : null,
        })
        if (rpcError) throw rpcError
        draftIdRef.current = data?.sequence_id ?? null
        setDraftId(data?.sequence_id ?? null)
      } else {
        const { error: rpcError } = await supabase.rpc('update_draft_sequence', {
          p_sequence_id: draftIdRef.current,
          p_author_id: user.id,
          p_title: effectiveTitle,
          p_description: descriptionIsEmpty(f.description) ? null : f.description,
          p_class_id: Number(f.class_id),
          p_class_name: cls?.name ?? '',
          p_spec_id: spec?.id ?? null,
          p_spec_name: f.spec_name || null,
          p_content_type: f.content_type,
          p_hero_talent: f.hero_talent || null,
          p_patch_version: f.patch_version || null,
          p_grip_version: f.grip_version || null,
          p_wow_build: f.wow_build || null,
          p_step_function: f.step_function,
          p_step_count: raw_steps ? playedSteps(raw_steps).length : null,
          p_grip_string: f.grip_string.trim() || null,
          p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
          p_actions: actions ? JSON.stringify(actions) : null,
          p_talent_string: f.talent_string.trim() || null,
          p_warcraftlogs_url: f.warcraftlogs_url.trim() || null,
          p_performance_notes: f.performance_notes.trim() || null,
          p_collection_sequences: collectionPayload ? JSON.stringify(collectionPayload) : null,
        })
        if (rpcError) throw rpcError
      }

      if (!isEditMode && draftIdRef.current) {
        await applyGameVersion(draftIdRef.current, f.game_version)
      }

      setAutosaveStatus('saved')
    } catch (err) {
      console.error('[autosave] failed:', err)
      // Deliberately does not trigger the username modal here -- autosave runs
      // silently in the background and popping a modal mid-typing would be
      // jarring. The middleware already prevents incomplete-onboarding users
      // from reaching this page in normal use; if this fires anyway (stale
      // session), the "Autosave failed" indicator plus the Publish button's
      // own gate check (which DOES show the modal) is enough of a signal.
      setAutosaveStatus('error')
    } finally {
      autosaveInFlightRef.current = false
    }
  }

  // Debounced trigger, same 800ms pattern as the existing decode debounce.
  // Called from setField and other form-mutating handlers rather than from
  // a single useEffect watching all of `form`, so that unrelated re-renders
  // (e.g. decode state changes) don't accidentally trigger a save.
  function scheduleAutosave() {
    if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current)
    autosaveTimeoutRef.current = setTimeout(() => {
      autosave()
    }, 800)
  }

  useEffect(() => {
    return () => {
      if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current)
    }
  }, [])

  async function handleSubmit(e?: React.FormEvent, skipGate = false) {
    e?.preventDefault()
    setError('')

    if (!form.class_id || !form.content_type) {
      setError('Class and content type are required.')
      return
    }

    // Audit F6. Two published sequences carried a null spec, and the count was
    // RISING rather than static -- the audit found one, and a second
    // (legaciers-boomkin-st-mt-sequence-mu5v79ml) joined it two days later. So
    // the defect was never the two rows, it was that this form accepted a
    // publish without a spec at all. Backfilling without this check would just
    // have reset the counter.
    //
    // This is the publish path specifically: handleSubmit is what calls
    // create_sequence_with_version, publish_draft_sequence and the collection
    // insert. Draft autosave does NOT come through here, so a half-filled draft
    // is still saveable, which is the point of drafts.
    //
    // Resolved against the selected CLASS rather than merely checked for
    // non-empty, because form.spec_name survives a class change: pick Balance,
    // switch Druid to Shaman, and the string is still 'Balance' while
    // selectedSpec is undefined and p_spec_id goes null. That is the exact
    // shape that produces a row with a spec_name and no spec_id, and a
    // non-empty check would wave it through.
    const publishSpec = WOW_CLASSES
      .find(c => c.id === Number(form.class_id))
      ?.specs.find(s => s.name === form.spec_name)

    if (!publishSpec) {
      setError(
        form.spec_name
          ? 'That spec does not belong to the selected class. Pick the spec again.'
          : 'A spec is required to publish. Pick one before posting.'
      )
      return
    }

    // Gate check before either submit path runs. The middleware in
    // src/middleware.ts already blocks incomplete-onboarding users from
    // reaching /post at all, so this is a backstop for a stale session or
    // a race between the middleware check and this submit, not the primary
    // defense. The DB-side RLS/RPC checks remain the real enforcement either way.
    //
    // skipGate=true is passed only from the checklist's onEligible callback,
    // which fires after get_posting_eligibility() has just confirmed every
    // condition passes -- re-running checkGate here would be a redundant
    // round trip against a state already known true, not a safety check
    // being skipped.
    if (!skipGate) {
      const { data: { user: gateUser } } = await supabase.auth.getUser()
      if (gateUser) {
        const gate = await checkGate(gateUser.id)
        if (!gate.ok) {
          setGatedUserId(gateUser.id)
          setShowUsernameModal(true)
          return
        }
      }
    }

    // Collection submit path -- one record, collection_sequences jsonb
    if (collectionSequences) {
      const checked = collectionSequences.filter(s => s.checked)
      if (checked.length === 0) {
        setError('Select at least one sequence to post.')
        return
      }
      if (!isEditMode && !collectionTitle.trim()) {
        setError('A title is required for the collection page.')
        return
      }

      setSubmitting(true)

      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { router.push('/auth/login'); return }

        const cls = WOW_CLASSES.find(c => c.id === Number(form.class_id))
        const spec = cls?.specs.find(s => s.name === form.spec_name)

        const collectionData = checked.map(seq => ({
          name: seq.title.trim() || seq.name,
          steps: seq.steps,
          // Threaded through from CollectionSequence.actions (set in
          // runDecode above, cleared nowhere on this path since collection
          // entries don't have an equivalent of handleStepsChange's
          // freeform-text-edit escape hatch -- each entry's steps come from
          // decode only, never hand-typed). Null for entries decoded before
          // this fix or from a format that produced no tree.
          actions: seq.actions ?? null,
          stepFunction: seq.stepFunction || form.step_function,
          talent_string: seq.talent_string.trim() || null,
        }))

        const totalSteps = checked.reduce((sum, s) => sum + playedSteps(s.steps).length, 0)

        if (isEditMode) {
          // Edit path -- update existing record, no new version.
          // Attribution is intentionally not sent here: original_author is set once
          // at creation and must not change on edit.
          const { error: rpcError } = await supabase.rpc('update_sequence_metadata', {
            p_sequence_id: editId,
            p_author_id: user.id,
            p_title: collectionTitle.trim() || form.title.trim(),
            p_description: descriptionIsEmpty(form.description) ? null : form.description,
            p_class_id: Number(form.class_id),
            p_class_name: cls?.name ?? '',
            p_spec_id: spec?.id ?? null,
            p_spec_name: form.spec_name || null,
            p_content_type: form.content_type,
            p_hero_talent: form.hero_talent || null,
            p_patch_version: form.patch_version || null,
            p_grip_version: form.grip_version || null,
            p_wow_build: form.wow_build || null,
            p_step_function: form.step_function,
            p_step_count: totalSteps,
            p_grip_string: form.grip_string.trim() || null,
            p_raw_steps: null,
            p_talent_string: null,
            p_warcraftlogs_url: form.warcraftlogs_url.trim() || null,
            p_performance_notes: form.performance_notes.trim() || null,
            p_collection_sequences: JSON.stringify(collectionData),
          })
          if (rpcError) throw rpcError

          router.push(`/sequences/${editSlug}`)
        } else if (draftId) {
          // Collection draft already exists from autosave. Flush any pending
          // debounced autosave first, same reasoning as the single-sequence
          // path: a fast edit-then-Publish click could otherwise publish
          // stale data from before the last 800ms debounce fired. Note the
          // update here sends only checked sequences (collectionData, built
          // above from `checked`), unlike autosave which preserves unchecked
          // ones -- publishing is the one point where unchecked rows are
          // meant to actually drop out.
          if (autosaveTimeoutRef.current) {
            clearTimeout(autosaveTimeoutRef.current)
            autosaveTimeoutRef.current = null
          }
          const { error: updateError } = await supabase.rpc('update_draft_sequence', {
            p_sequence_id: draftId,
            p_author_id: user.id,
            p_title: collectionTitle.trim() || form.title.trim(),
            p_description: descriptionIsEmpty(form.description) ? null : form.description,
            p_class_id: Number(form.class_id),
            p_class_name: cls?.name ?? '',
            p_spec_id: spec?.id ?? null,
            p_spec_name: form.spec_name || null,
            p_content_type: form.content_type,
            p_hero_talent: form.hero_talent || null,
            p_patch_version: form.patch_version || null,
            p_grip_version: form.grip_version || null,
            p_wow_build: form.wow_build || null,
            p_step_function: form.step_function,
            p_step_count: totalSteps,
            p_grip_string: form.grip_string.trim() || null,
            p_raw_steps: null,
            p_talent_string: null,
            p_warcraftlogs_url: form.warcraftlogs_url.trim() || null,
            p_performance_notes: form.performance_notes.trim() || null,
            p_collection_sequences: JSON.stringify(collectionData),
          })
          if (updateError) throw updateError

          await applyGameVersion(draftId, form.game_version)

          const { error: publishError } = await supabase.rpc('publish_draft_sequence', {
            p_sequence_id: draftId,
            p_author_id: user.id,
            p_changelog: null,
          })
          if (publishError) throw publishError

          const { data: seqRow } = await supabase
            .from('sequences')
            .select('slug')
            .eq('id', draftId)
            .single()
          const slug = seqRow?.slug

          notifyDiscord({
            title: collectionTitle.trim() || form.title.trim(),
            slug,
            className: cls?.name ?? '',
            specName: form.spec_name,
            contentType: form.content_type,
            heroTalent: form.hero_talent,
          })
          trackEvent('sequence_published', { class_name: cls?.name ?? '', content_type: form.content_type, is_collection: true })

          router.push(`/sequences/${slug}`)
        } else {
          // New collection publish path -- raw insert, not an RPC.
          // original_author is collection-level only (see decode branch above);
          // no per-sequence attribution exists in this schema today.
          const slug = slugify(collectionTitle) + '-' + Date.now().toString(36)
          const { error: insertError } = await supabase
            .from('sequences')
            .insert({
              author_id: user.id,
              title: collectionTitle.trim(),
              slug,
              description: descriptionIsEmpty(form.description) ? null : form.description,
              class_id: Number(form.class_id),
              class_name: cls?.name ?? '',
              spec_id: spec?.id ?? null,
              spec_name: form.spec_name || null,
              content_type: form.content_type,
              hero_talent: form.hero_talent || null,
              patch_version: form.patch_version || null,
              grip_version: form.grip_version || null,
              // The one write on this page that is a raw table insert rather
              // than an RPC: the new-collection publish path. It bypasses
              // create_sequence_with_version entirely, so the column has to be
              // named here or a published collection is the only shape of
              // sequence that never records a build.
              wow_build: form.wow_build || null,
              step_function: form.step_function,
              step_count: totalSteps,
              grip_string: form.grip_string.trim() || null,
              raw_steps: null,
              talent_string: null,
              warcraftlogs_url: sanitizeWarcraftLogsUrl(form.warcraftlogs_url),
              performance_notes: form.performance_notes.trim() || null,
              collection_sequences: collectionData,
              original_author: originalAuthor,
              status: 'published',
            })

          if (insertError) throw insertError
          await applyGameVersionBySlug(slug, form.game_version)

          notifyDiscord({
            title: collectionTitle.trim(),
            slug,
            className: cls?.name ?? '',
            specName: form.spec_name,
            contentType: form.content_type,
            heroTalent: form.hero_talent,
          })
          trackEvent('sequence_published', { class_name: cls?.name ?? '', content_type: form.content_type, is_collection: true })

          router.push(`/sequences/${slug}`)
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
        if (message.startsWith('username_required')) {
          const { data: { user: currentUser } } = await supabase.auth.getUser()
          if (currentUser) setGatedUserId(currentUser.id)
          setShowUsernameModal(true)
        } else {
          setError(message)
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    // Single sequence submit path
    if (!form.title) {
      setError('Title, class, and content type are required.')
      return
    }

    setSubmitting(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const { raw_steps, actions } = resolveStepsAndActions(form.raw_steps_text)

      const payload = {
        title: form.title.trim(),
        description: descriptionIsEmpty(form.description) ? null : form.description,
        class_id: Number(form.class_id),
        class_name: selectedClass?.name ?? '',
        spec_name: form.spec_name || null,
        content_type: form.content_type,
        hero_talent: form.hero_talent || null,
        patch_version: form.patch_version || null,
        grip_version: form.grip_version || null,
        wow_build: form.wow_build || null,
        step_function: form.step_function,
        step_count: raw_steps ? playedSteps(raw_steps).length : null,
        grip_string: form.grip_string.trim() || null,
        raw_steps,
        actions,
        talent_string: form.talent_string.trim() || null,
        warcraftlogs_url: sanitizeWarcraftLogsUrl(form.warcraftlogs_url),
        performance_notes: form.performance_notes.trim() || null,
      }

      if (isEditMode) {
        // Attribution is intentionally not sent on either edit path -- original_author
        // is set once at creation and must not change on edit.
        if (minorEdit) {
          const { error: rpcError } = await supabase.rpc('update_sequence_metadata', {
            p_sequence_id: editId,
            p_author_id: user.id,
            p_title: payload.title,
            p_description: payload.description,
            p_class_id: payload.class_id,
            p_class_name: payload.class_name,
            p_spec_id: selectedSpec?.id ?? null,
            p_spec_name: payload.spec_name,
            p_content_type: payload.content_type,
            p_hero_talent: payload.hero_talent,
            p_patch_version: payload.patch_version,
            p_grip_version: payload.grip_version,
            p_wow_build: payload.wow_build,
            p_step_function: payload.step_function,
            p_step_count: payload.step_count,
            p_grip_string: payload.grip_string,
            p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
            p_actions: actions ? JSON.stringify(actions) : null,
            p_talent_string: payload.talent_string,
            p_warcraftlogs_url: payload.warcraftlogs_url,
            p_performance_notes: payload.performance_notes,
          })
          if (rpcError) throw rpcError

          // ==============================================================
          // A MINOR EDIT THAT CHANGED THE MACRO STILL POSTS A CARD
          // ==============================================================
          //
          // ONLY when the macro changed. update_sequence_metadata writes
          // grip_string, so this branch can and does replace the published
          // export, and a thread whose newest card carries a superseded import
          // string is worse than one carrying none: somebody copies it and gets
          // the old rotation with nothing saying so. A minor edit that only
          // moved a title or a performance note has nothing new for the forum
          // to say, and posting for it would bump every touched thread to the
          // top of the channel for a typo fix.
          //
          // isEdit true, isUpdate false, and that pairing is not
          // interchangeable. The two flags choose the glyph on the card and the
          // relay event string -- notify-discord maps isEdit to 'edited' and
          // isUpdate to 'updated' -- and this path deliberately creates no
          // sequence_versions row, so calling it an update would announce a new
          // version that does not exist.
          //
          // THE BASELINE MOVES ON A SUCCESSFUL SEND, so a second Save changes
          // in the same mounted session cannot post a duplicate card for a
          // macro that is already on the forum. In practice the router.push
          // below unmounts this component, but that is a side effect of the
          // navigation rather than a guarantee this decision should rest on.
          //
          // notifyDiscord IS FIRE AND FORGET and this call site does not change
          // that. It cannot fail the save: the RPC has already committed by this
          // line, and a publish that rolled back because Discord was unreachable
          // would be a far worse failure than a missing card.
          //
          // AUTOSAVE IS DELIBERATELY NOT HOOKED. In edit mode autosave calls
          // the same RPC on an 800ms debounce, so wiring it here would post a
          // card for every pause in typing. The explicit save is the only
          // moment an author has said they are finished.
          const publishedGripString = loadedGripStringRef.current
          if (payload.grip_string !== publishedGripString) {
            loadedGripStringRef.current = payload.grip_string
            notifyDiscord({
              title: payload.title,
              slug: editSlug,
              className: selectedClass?.name ?? '',
              specName: payload.spec_name,
              contentType: payload.content_type,
              heroTalent: payload.hero_talent,
              isUpdate: false,
              isEdit: true,
            })
          }
        } else {
          const { error: rpcError } = await supabase.rpc('update_sequence_with_version', {
            p_sequence_id: editId,
            p_author_id: user.id,
            p_title: payload.title,
            p_description: payload.description,
            p_class_id: payload.class_id,
            p_class_name: payload.class_name,
            p_spec_id: selectedSpec?.id ?? null,
            p_spec_name: payload.spec_name,
            p_content_type: payload.content_type,
            p_hero_talent: payload.hero_talent,
            p_patch_version: payload.patch_version,
            p_grip_version: payload.grip_version,
            p_wow_build: payload.wow_build,
            p_step_function: payload.step_function,
            p_step_count: payload.step_count,
            p_grip_string: payload.grip_string,
            p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
            p_actions: actions ? JSON.stringify(actions) : null,
            p_talent_string: payload.talent_string,
            p_warcraftlogs_url: payload.warcraftlogs_url,
            p_performance_notes: payload.performance_notes,
            p_changelog: null,
          })
          if (rpcError) throw rpcError

          notifyDiscord({
            title: payload.title,
            slug: editSlug,
            className: selectedClass?.name ?? '',
            specName: payload.spec_name,
            contentType: payload.content_type,
            heroTalent: payload.hero_talent,
            isUpdate: editMode === 'update',
            isEdit: editMode === 'edit',
          })
        }

        router.push(`/sequences/${editSlug}`)
      } else if (draftId) {
        // New single sequence publish path, draft already exists from autosave.
        // Flush any pending debounced autosave first so the draft row reflects
        // the latest keystrokes -- otherwise a fast type-then-click-Publish
        // could publish stale data from before the last 800ms debounce fired.
        if (autosaveTimeoutRef.current) {
          clearTimeout(autosaveTimeoutRef.current)
          autosaveTimeoutRef.current = null
        }
        const { error: updateError } = await supabase.rpc('update_draft_sequence', {
          p_sequence_id: draftId,
          p_author_id: user.id,
          p_title: payload.title,
          p_description: payload.description,
          p_class_id: payload.class_id,
          p_class_name: payload.class_name,
          p_spec_id: selectedSpec?.id ?? null,
          p_spec_name: payload.spec_name,
          p_content_type: payload.content_type,
          p_hero_talent: payload.hero_talent,
          p_patch_version: payload.patch_version,
          p_grip_version: payload.grip_version,
          p_wow_build: payload.wow_build,
          p_step_function: payload.step_function,
          p_step_count: payload.step_count,
          p_grip_string: payload.grip_string,
          p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
          p_actions: actions ? JSON.stringify(actions) : null,
          p_talent_string: payload.talent_string,
          p_warcraftlogs_url: payload.warcraftlogs_url,
          p_performance_notes: payload.performance_notes,
        })
        if (updateError) throw updateError

        // The slug was minted by the first autosave, from whatever the title
        // was at that moment. Remint it from the real title now, on the
        // draft-to-published transition only. Reuse the existing base36 tail so
        // the URL stays self-dating and uniqueness is preserved without a new
        // collision check; mint a fresh one if the tail isn't recognisable.
        const { data: preRow } = await supabase
          .from('sequences')
          .select('slug')
          .eq('id', draftId)
          .single()
        const priorSlug = preRow?.slug ?? ''
        const tail = priorSlug.split('-').pop() ?? ''
        const suffix = /^[0-9a-z]{6,10}$/.test(tail) ? tail : Date.now().toString(36)
        const desiredSlug = slugify(payload.title) + '-' + suffix

        await applyGameVersion(draftId, form.game_version)

        const { data: publishData, error: publishError } = await supabase.rpc('publish_draft_sequence', {
          p_sequence_id: draftId,
          p_author_id: user.id,
          p_changelog: null,
          p_slug: desiredSlug !== priorSlug ? desiredSlug : null,
        })
        if (publishError) throw publishError

        // The slug was reminted above, so read back what the database actually
        // settled on: publish_draft_sequence keeps the existing slug when the
        // reminted one collides, and that outcome is invisible from here.
        const { data: seqRow } = await supabase
          .from('sequences')
          .select('slug')
          .eq('id', draftId)
          .single()
        const slug = seqRow?.slug

        notifyDiscord({
          title: payload.title,
          slug,
          className: selectedClass?.name ?? '',
          specName: payload.spec_name,
          contentType: payload.content_type,
          heroTalent: payload.hero_talent,
        })
        trackEvent('sequence_published', { class_name: selectedClass?.name ?? '', content_type: payload.content_type, is_collection: false })

        router.push(`/sequences/${slug}`)
      } else {
        // Fallback: autosave never created a draft (e.g. Publish clicked before
        // class_id/content_type were set and before the 800ms debounce fired
        // even once). Falls back to the original direct-publish path so nobody
        // gets blocked from publishing just because autosave didn't get a chance to run.
        const slug = slugify(form.title) + '-' + Date.now().toString(36)
        const { error: rpcError } = await supabase.rpc('create_sequence_with_version', {
          p_author_id: user.id,
          p_title: payload.title,
          p_slug: slug,
          p_description: payload.description,
          p_class_id: payload.class_id,
          p_class_name: payload.class_name,
          p_spec_id: selectedSpec?.id ?? null,
          p_spec_name: payload.spec_name,
          p_content_type: payload.content_type,
          p_hero_talent: payload.hero_talent,
          p_patch_version: payload.patch_version,
          p_grip_version: payload.grip_version,
          p_wow_build: payload.wow_build,
          p_step_function: payload.step_function,
          p_step_count: payload.step_count,
          p_grip_string: payload.grip_string,
          p_raw_steps: raw_steps ? JSON.stringify(raw_steps) : null,
          p_actions: actions ? JSON.stringify(actions) : null,
          p_talent_string: payload.talent_string,
          p_warcraftlogs_url: payload.warcraftlogs_url,
          p_performance_notes: payload.performance_notes,
          p_changelog: null,
          p_original_author: originalAuthor,
          // p_attribution_acknowledged intentionally omitted -- defaults to false
          // on the RPC side. Wiring this requires a real consent UI decision
          // (checkbox + copy) that hasn't been made yet. See session notes.
        })

        if (rpcError) throw rpcError
        await applyGameVersionBySlug(slug, form.game_version)

        notifyDiscord({
          title: payload.title,
          slug,
          className: selectedClass?.name ?? '',
          specName: payload.spec_name,
          contentType: payload.content_type,
          heroTalent: payload.hero_talent,
        })
        trackEvent('sequence_published', { class_name: selectedClass?.name ?? '', content_type: payload.content_type, is_collection: false })

        router.push(`/sequences/${slug}`)
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      if (message.startsWith('username_required')) {
        const { data: { user: currentUser } } = await supabase.auth.getUser()
        if (currentUser) setGatedUserId(currentUser.id)
        setShowUsernameModal(true)
      } else {
        setError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingEdit || checkingDrafts) return (
    <div style={{ maxWidth: 760, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-base)' }}>Loading...</p>
    </div>
  )

  if (pendingDrafts && pendingDrafts.length > 0) return (
    <div style={{ maxWidth: 760, margin: '80px auto', padding: '0 24px' }}>
      <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>You have unfinished drafts</h1>
      <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', marginBottom: 20 }}>
        Pick up where you left off, or discard the ones you don't need.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {pendingDrafts.map(d => (
          <div key={d.id} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
            padding: '14px 16px',
          }}>
            <div>
              <p style={{ fontSize: 'var(--text-base)', fontWeight: 500 }}>{d.title || 'Untitled draft'}</p>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                {d.class_name || 'No class set'} — last edited {new Date(d.updated_at).toLocaleString()}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={async () => {
                  const { data } = await supabase.from('sequences').select('*').eq('id', d.id).single()
                  if (data) resumeDraft(data)
                }}
                style={{
                  background: 'var(--accent)', color: 'white', border: 'none',
                  borderRadius: 'var(--radius-md)', padding: '8px 14px', fontSize: 'var(--text-sm)', cursor: 'pointer',
                }}
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => discardDraft(d.id)}
                style={{
                  background: 'var(--bg-secondary)', color: 'var(--text-secondary)',
                  border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
                  padding: '8px 14px', fontSize: 'var(--text-sm)', cursor: 'pointer',
                }}
              >
                Discard
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px' }}>

      {/* Username required modal: shown when a publish or autosave attempt
          hits the DB-side onboarding gate. Middleware normally prevents
          reaching this page at all without a completed username, so this is
          a backstop for a stale session, not the primary defense. Form state
          is untouched if dismissed -- nothing typed is lost. */}
      {showUsernameModal && gatedUserId && (
        <PostingEligibilityChecklist
          userId={gatedUserId}
          onEligible={() => {
            setShowUsernameModal(false)
            // Finish the post instead of leaving the person to notice the
            // panel closed and click Publish a second time. skipGate=true
            // because the checklist itself just confirmed every condition
            // passes.
            handleSubmit(undefined, true)
          }}
          onClose={() => setShowUsernameModal(false)}
        />
      )}

      <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', marginBottom: 6 }}>
        {isEditMode ? 'Edit sequence' : 'Post a sequence'}
      </h1>
      <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', marginBottom: 28 }}>
        {isEditMode
          ? 'Update your sequence details below. Changes will be live immediately.'
          : 'Share your GRIP-EMS sequence with the community. Include your GRIP export string so others can import it directly.'}
      </p>

      {!isEditMode && draftId && (
        <div style={{ marginBottom: 20 }}>
          <button
            type="button"
            onClick={async () => {
              const idToDiscard = draftIdRef.current
              if (!idToDiscard) return
              if (!window.confirm('Discard this draft? This cannot be undone.')) return
              await discardDraft(idToDiscard)
              // A full page load, so the form starts empty. A client-side push to /post
              // keeps PostForm mounted (its key only changes with ?new=), and the
              // discarded draft would stay in the form.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears the discarded draft
              window.location.href = '/post'
            }}
            style={{
              background: 'none', border: '1px solid #c41e3a', borderRadius: 'var(--radius-md)',
              padding: '8px 14px', color: '#c41e3a', fontSize: 'var(--text-sm)', fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Discard this draft
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          <Section title="Sequence data">
            {!isEditMode && (
              <div style={{
                display: 'flex', gap: 10, padding: '12px 14px',
                background: 'rgba(29,158,117,0.07)',
                border: '0.5px solid rgba(29,158,117,0.3)',
                borderRadius: 'var(--radius-md)',
              }}>
                <span style={{ fontSize: 'var(--text-base)', flexShrink: 0, lineHeight: 1.4 }}>👆</span>
                <div>
                  <p style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--accent)', fontFamily: 'var(--font-sans)', marginBottom: 3 }}>
                    Start here: paste your GRIP export string
                  </p>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.5 }}>
                    In GRIP-EMS, open your sequence and click Export. Paste the string below and LazyGrip will automatically fill in your class, spec, step function, and steps. Collection exports with multiple sequences are supported.
                  </p>
                </div>
              </div>
            )}
            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 5 }}>
                GRIP export string
              </label>
              <style>{`
                input, select, textarea {
                  width: 100%; padding: 8px 12px;
                  border: 0.5px solid var(--border-strong);
                  border-radius: var(--radius-md);
                  font-size: 13px; background: var(--bg-secondary);
                  color: var(--text-primary); font-family: var(--font-sans);
                }
                input:focus, select:focus, textarea:focus {
                  outline: none; border-color: var(--accent);
                }
                select { appearance: auto; }
              `}</style>
              <textarea
                value={form.grip_string}
                onChange={e => handleGripStringChange(e.target.value)}
                placeholder="Paste your GRIP1 export string here. Class, spec, and step function will fill automatically. Collection exports with multiple sequences are supported."
                rows={4}
                style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', resize: 'vertical' }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', flex: 1 }}>
                  Paste your export string and class, spec, step function, and steps will decode automatically.
                </p>
                <button
                  type="button"
                  onClick={() => form.grip_string.trim() && runDecode(form.grip_string.trim())}
                  disabled={decoding || !form.grip_string.trim()}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    padding: '5px 10px', background: decoding ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                    border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
                    fontSize: 'var(--text-xs)', color: decoding ? 'var(--text-muted)' : 'var(--text-secondary)',
                    cursor: decoding || !form.grip_string.trim() ? 'not-allowed' : 'pointer',
                    fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap',
                  }}
                >
                  <Wand2 size={12} />
                  {decoding ? 'Decoding...' : 'Decode'}
                </button>
              </div>
              {decodeError && (
                <p style={{ fontSize: 'var(--text-xs)', color: '#c41e3a', marginTop: 6, fontFamily: 'var(--font-sans)' }}>
                  {decodeError}
                </p>
              )}
              <MacroCheckHeadsUp code={form.grip_string} gameVersion={form.game_version} />
            </div>

            {/* Single sequence steps textarea -- hidden when collection detected */}
            {!collectionSequences && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <label style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    Steps (plain text)
                  </label>
                  {stepsAutoPopulated && form.grip_string.trim() && (
                    <span style={{
                      fontSize: 'var(--text-xs)', color: 'var(--accent)', fontFamily: 'var(--font-sans)',
                      padding: '2px 7px', background: 'rgba(29,158,117,0.1)',
                      borderRadius: 'var(--radius-sm)', border: '0.5px solid rgba(29,158,117,0.3)',
                    }}>
                      Auto-decoded
                    </span>
                  )}
                </div>
                <textarea
                  value={form.raw_steps_text}
                  onChange={e => handleStepsChange(e.target.value)}
                  placeholder={`/targetenemy [noharm][dead]\n/cast [noform:1] Bear Form\n/cast Mangle`}
                  rows={8}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', resize: 'vertical' }}
                />
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
                  Paste steps one per line, or decode from your export string above. Users can read these without importing.
                </p>
              </div>
            )}
          </Section>

          {/* Collection sequences UI */}
          {collectionSequences && (
            <Section title="Collection sequences">
              <div style={{
                padding: '10px 14px',
                background: 'rgba(29,158,117,0.07)',
                border: '0.5px solid rgba(29,158,117,0.3)',
                borderRadius: 'var(--radius-md)',
                fontSize: 'var(--text-sm)',
                color: 'var(--text-secondary)',
                fontFamily: 'var(--font-sans)',
              }}>
                Collection export detected with {collectionSequences.length} sequences. These will be posted as a single page with tabs — one tab per sequence. Give the page a title below, then label each sequence.
              </div>

              {/* Collection page title */}
              <div>
                <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 5 }}>
                  Page title *
                </label>
                <input
                  type="text"
                  value={collectionTitle}
                  onChange={e => { setCollectionTitle(e.target.value); scheduleAutosave() }}
                  placeholder="e.g. Slowdog's Ret Paladin M+ — Templar ST & MT V1.0"
                />
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
                  This is the title of the sequence page. Each tab inside will use the label you give it below.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {collectionSequences.map(seq => (
                  <div
                    key={seq.index}
                    style={{
                      border: `0.5px solid ${seq.checked ? 'var(--accent)' : 'var(--border)'}`,
                      borderRadius: 'var(--radius-md)',
                      padding: '16px',
                      background: seq.checked ? 'rgba(29,158,117,0.04)' : 'var(--bg-secondary)',
                      transition: 'border-color 0.15s, background 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                      <input
                        type="checkbox"
                        checked={seq.checked}
                        onChange={e => updateCollectionSequence(seq.index, { checked: e.target.checked })}
                        style={{
                          width: 16, height: 16, marginTop: 2,
                          accentColor: 'var(--accent)', cursor: 'pointer', flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{
                            fontSize: 'var(--text-xs)', color: 'var(--text-muted)',
                            fontFamily: 'var(--font-mono)',
                            padding: '2px 6px',
                            background: 'var(--bg-primary)',
                            border: '0.5px solid var(--border)',
                            borderRadius: 'var(--radius-sm)',
                          }}>
                            {seq.name}
                          </span>
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)' }}>
                            {playedSteps(seq.steps).length} steps
                          </span>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 4 }}>
                            Tab label
                          </label>
                          <input
                            type="text"
                            value={seq.title}
                            onChange={e => updateCollectionSequence(seq.index, { title: e.target.value })}
                            placeholder="e.g. Single Target"
                            disabled={!seq.checked}
                            style={{ opacity: seq.checked ? 1 : 0.5 }}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 4 }}>
                            Talent string <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(optional, per-sequence)</span>
                          </label>
                          <input
                            type="text"
                            value={seq.talent_string}
                            onChange={e => updateCollectionSequence(seq.index, { talent_string: e.target.value })}
                            placeholder="Paste talent import string if different from the other sequence..."
                            disabled={!seq.checked}
                            style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', opacity: seq.checked ? 1 : 0.5 }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => { setCollectionSequences(prev => prev ? prev.map(s => ({ ...s, checked: true })) : prev); scheduleAutosave() }}
                  style={{
                    fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', background: 'transparent',
                    border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
                    padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--font-sans)',
                  }}
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => { setCollectionSequences(prev => prev ? prev.map(s => ({ ...s, checked: false })) : prev); scheduleAutosave() }}
                  style={{
                    fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', background: 'transparent',
                    border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
                    padding: '4px 10px', cursor: 'pointer', fontFamily: 'var(--font-sans)',
                  }}
                >
                  Deselect all
                </button>
              </div>
            </Section>
          )}

          {/* Single sequence title -- hidden for collections */}
          {!collectionSequences && (
            <Section title="Basic info">
              <Field label="Sequence title *">
                <input
                  value={form.title}
                  onChange={e => setField('title', e.target.value)}
                  placeholder="e.g. Slowdog's Guardian Druid DotC M+ V14"
                  required={!collectionSequences}
                />
              </Field>

              <Field
                label="Description"
                hint="Use the toolbar for headings, lists, code blocks, and links. Keyboard shortcuts work too (Ctrl+B, Ctrl+I)."
              >
                <TiptapEditor
                  content={form.description}
                  onChange={(html) => setField('description', html)}
                  placeholder="Describe your sequence -- build, talents, key modifiers, what it's optimised for..."
                />
              </Field>
            </Section>
          )}

          {/* Description for collections lives here separately */}
          {collectionSequences && (
            <Section title="Description">
              <Field
                label="Description"
                hint="Applies to all sequences in this collection. Use the toolbar for headings, lists, code blocks, and links."
              >
                <TiptapEditor
                  content={form.description}
                  onChange={(html) => setField('description', html)}
                  placeholder="Describe your sequences -- build, talents, key modifiers, what they're optimised for..."
                />
              </Field>
            </Section>
          )}

          <Section title="WoW metadata">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Class *">
                <select
                  value={form.class_id}
                  onChange={e => {
                    setField('class_id', e.target.value)
                    setField('spec_name', '')
                    setField('hero_talent', '')
                  }}
                  required
                >
                  <option value="">Select class...</option>
                  {WOW_CLASSES.map(cls => (
                    <option key={cls.id} value={cls.id}>{cls.name}</option>
                  ))}
                </select>
              </Field>

              <Field label="Spec">
                <select
                  value={form.spec_name}
                  onChange={e => {
                    setField('spec_name', e.target.value)
                    setField('hero_talent', '')
                  }}
                  disabled={!selectedClass}
                >
                  <option value="">Select spec...</option>
                  {selectedClass?.specs.map(spec => (
                    <option key={spec.id} value={spec.name}>{spec.name} ({spec.role})</option>
                  ))}
                </select>
              </Field>

              <Field label="Content type *">
                <select value={form.content_type} onChange={e => setField('content_type', e.target.value)} required>
                  {CONTENT_TYPES.map(ct => (
                    <option key={ct.value} value={ct.value}>{ct.label}</option>
                  ))}
                </select>
              </Field>

              {!isEditMode && (
                <Field label="Game version *" hint="Pick WoW: Forever for the Forever client. Nothing in an export says which one it was built on, so this is your call.">
                  <select value={form.game_version} onChange={e => setField('game_version', e.target.value)}>
                    {GAME_VERSIONS.map(g => (
                      <option key={g.value} value={g.value}>{g.label}</option>
                    ))}
                  </select>
                </Field>
              )}

              <Field label="Hero talent">
                <select
                  value={form.hero_talent}
                  onChange={e => setField('hero_talent', e.target.value)}
                  disabled={heroTalentOptions.length === 0}
                >
                  <option value="">
                    {heroTalentOptions.length === 0 ? 'Select a spec first...' : 'Select hero talent...'}
                  </option>
                  {/* A save writes the stored value even when the spec does not list it, so the author has to see it. */}
                  {form.hero_talent && !heroTalentOptions.includes(form.hero_talent) && (
                    <option value={form.hero_talent}>{form.hero_talent}</option>
                  )}
                  {heroTalentOptions.map(ht => (
                    <option key={ht} value={ht}>{ht}</option>
                  ))}
                </select>
              </Field>

              <Field label="Patch version">
                <select value={form.patch_version} onChange={e => setField('patch_version', e.target.value)}>
                  {PATCH_VERSIONS.map(v => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </Field>

              <Field label="Step function">
                <select value={form.step_function} onChange={e => setField('step_function', e.target.value)}>
                  {STEP_FUNCTIONS.map(sf => <option key={sf} value={sf}>{sf}</option>)}
                </select>
              </Field>
            </div>
            {collectionSequences && (
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginTop: 4 }}>
                These fields apply to the collection page. Step function per sequence is read from the export string automatically.
              </p>
            )}
          </Section>

          <Section title="Optional extras">
            <Field
              label="GRIP version"
              hint={
                form.grip_version
                  ? 'Read automatically from your export string.'
                  : 'Paste a GRIP export string above to fill this in automatically, or enter it manually if you typed your steps by hand.'
              }
            >
              <input
                value={form.grip_version}
                onChange={e => setField('grip_version', e.target.value)}
                placeholder="e.g. 2.3.6"
              />
            </Field>

            {/* Single sequence talent string -- collection sequences have per-sequence talent fields above */}
            {!collectionSequences && (
              <Field label="Talent string" hint="Paste your WoW talent import string so others can match your build.">
                <input
                  value={form.talent_string}
                  onChange={e => setField('talent_string', e.target.value)}
                  placeholder="Paste talent string..."
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}
                />
              </Field>
            )}

            <Field label="Warcraft Logs URL">
              <input
                value={form.warcraftlogs_url}
                onChange={e => setField('warcraftlogs_url', e.target.value)}
                placeholder="https://www.warcraftlogs.com/reports/..."
                type="url"
              />
            </Field>

            <Field label="Performance notes" hint="Log data, uptime stats, DPS numbers, what was tested.">
              <textarea
                value={form.performance_notes}
                onChange={e => setField('performance_notes', e.target.value)}
                placeholder="e.g. Ironfur 86-95% uptime, 14-17 Mangle CPM, 13-16k sustained DPS. Tested on training dummy and LFR..."
                rows={4}
                style={{ resize: 'vertical' }}
              />
            </Field>
          </Section>

          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: 'rgba(196,30,58,0.08)', border: '0.5px solid rgba(196,30,58,0.2)',
              borderRadius: 'var(--radius-md)', padding: '10px 14px',
              color: '#c41e3a', fontSize: 'var(--text-sm)',
            }}>
              <AlertCircle size={15} />
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button
              type="submit"
              disabled={submitting}
              style={{
                background: 'var(--accent)', color: 'white', border: 'none',
                borderRadius: 'var(--radius-md)', padding: '12px 24px',
                fontSize: 'var(--text-sm)', fontWeight: 500,
                cursor: submitting ? 'not-allowed' : 'pointer',
                opacity: submitting ? 0.7 : 1, fontFamily: 'var(--font-sans)',
              }}
            >
              {submitting
                ? 'Publishing...'
                : isEditMode
                  ? 'Save changes'
                  : collectionSequences
                    ? 'Publish collection'
                    : 'Publish sequence'}
            </button>
            {autosaveStatus !== 'idle' && (
              <span style={{
                fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)',
                color: autosaveStatus === 'error' ? '#c41e3a' : 'var(--text-muted)',
              }}>
                {autosaveStatus === 'saving' && 'Saving draft...'}
                {autosaveStatus === 'saved' && (isEditMode ? 'Saved' : 'Draft saved')}
                {autosaveStatus === 'error' && 'Autosave failed'}
              </span>
            )}
            {isEditMode && minorEdit && (
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', maxWidth: 420 }}>
                Edits save in place and do not add a version. To publish a new version with its own label and changelog, use Update on the sequence page. A changed GRIP export still posts a card to the Discord thread.
              </span>
            )}
            {isEditMode && (
              <button
                type="button"
                onClick={() => router.push(`/sequences/${editSlug}`)}
                disabled={submitting}
                style={{
                  background: 'var(--bg-secondary)', color: 'var(--text-secondary)',
                  border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
                  padding: '12px 20px', fontSize: 'var(--text-sm)', cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                Cancel
              </button>
            )}
          </div>

        </div>
      </form>
    </div>
  )
}

export default function PostPage() {
  return (
    <Suspense fallback={
      <div style={{ maxWidth: 760, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-base)' }}>Loading...</p>
      </div>
    }>
      <KeyedPostForm />
    </Suspense>
  )
}

// Keys PostForm on ?new=, which is what makes "start a new sequence" a remount
// rather than a list of things to clear. See the long note above the draft-recovery
// effect in PostForm for why that list was a liability.
//
// Only ?new= is in the key, deliberately. ?edit= and ?draftId= transitions are
// handled by that same effect loading the requested row over the current state, and
// remounting on those would also discard an autosave timer mid-flight. This key
// changes on exactly the transition the old reset block existed for.
function KeyedPostForm() {
  const searchParams = useSearchParams()
  return <PostForm key={searchParams.get('new') ?? ''} />
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: 'var(--bg-primary)', border: '0.5px solid var(--border)',
      borderRadius: 'var(--radius-lg)', padding: '20px',
    }}>
      <h2 style={{ fontSize: 'var(--text-sm)', fontWeight: 500, marginBottom: 16, color: 'var(--text-primary)' }}>
        {title}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {children}
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 5 }}>
        {label}
      </label>
      {children}
      {hint && (
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 4 }}>{hint}</p>
      )}
    </div>
  )
}
