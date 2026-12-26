'use client'
import { useState, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { SequenceStep, ActionNode } from '@/types'
import { Wand2, X } from 'lucide-react'
import { sanitizeWarcraftLogsUrl } from '@/lib/url-safety'
import { notifyDiscord } from '@/lib/notify-discord'
import { isAutoDecodedExport } from '@/lib/auto-decoded-export'
import { playedSteps } from '@/lib/sequence-steps'
import { useUsernameGate } from '@/lib/useUsernameGate'
import type { EditableCollectionEntry, UpdateFormDefaults, UpdatePageData } from '@/lib/sequence-update'
import PostingEligibilityChecklist from '@/components/PostingEligibilityChecklist'

interface SequenceOption {
  name: string
  index: number
}

// The form for /sequences/[slug]/update. page.tsx loads the sequence, its
// current version and the signed-in user on the server and passes them in, so
// the form starts filled and nothing is fetched after mount. user carries only
// the id, which is all this form reads.
export default function UpdateSequenceClient({ initial, user, defaults }: {
  initial: UpdatePageData
  user: { id: string } | null
  defaults: UpdateFormDefaults
}) {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  const supabase = useRef(createClient()).current

  const { sequence, currentVersion } = initial
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(sequence ? null : 'Sequence not found')
  const [showUsernameModal, setShowUsernameModal] = useState(false)
  const { checkGate } = useUsernameGate()

  const [versionLabel, setVersionLabel] = useState(defaults.versionLabel)
  const [gripString, setGripString] = useState(defaults.gripString)
  const [rawSteps, setRawSteps] = useState('')
  const [changelog, setChangelog] = useState('')
  const [heroTalent, setHeroTalent] = useState(defaults.heroTalent)
  const [contentType, setContentType] = useState(defaults.contentType)
  const [stepFunction, setStepFunction] = useState(defaults.stepFunction)
  const [gripVersion, setGripVersion] = useState(defaults.gripVersion)
  const [talentString, setTalentString] = useState(defaults.talentString)
  const [warcraftlogsUrl, setWarcraftlogsUrl] = useState(defaults.warcraftlogsUrl)
  const [performanceNotes, setPerformanceNotes] = useState(defaults.performanceNotes)

  // Decode state
  const [decoding, setDecoding] = useState(false)
  const [decodeError, setDecodeError] = useState<string | null>(null)
  const [stepsAutoPopulated, setStepsAutoPopulated] = useState(false)
  const [sequenceOptions, setSequenceOptions] = useState<SequenceOption[] | null>(null)
  const [pendingExportString, setPendingExportString] = useState<string | null>(null)
  // Stores the structured steps from the decoder so submit uses them directly
  // rather than re-parsing the textarea text, which would split multiline steps.
  const [decodedSteps, setDecodedSteps] = useState<SequenceStep[] | null>(null)
  // Mirrors decodedSteps -- the hierarchical Loop/If/Action tree for whichever
  // decode populated decodedSteps. Was missing entirely before this fix: this
  // page (the "publish a new version" flow) decoded .actions from the API
  // response along with everything else but never stored it, so every new
  // version published through here lost loop structure the same way the
  // original /post flow did. See migration 025.
  const [decodedActions, setDecodedActions] = useState<ActionNode[] | null>(null)
  const decodeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Collection version state (migration 028). isCollection comes from the
  // server-loaded sequence, when updateFormDefaults finds collection_sequences
  // on it -- every collection is a collection permanently, so this never
  // toggles mid-session the way single-vs-multi decode results do below.
  const isCollection = defaults.isCollection
  const [collectionEntries, setCollectionEntries] = useState<EditableCollectionEntry[] | null>(defaults.collectionEntries)

  // Decodes a fresh export into a full replacement bundle for a collection
  // version. Unlike runDecode below (which picks ONE sequence out of a
  // multi-sequence export, the /update page's original single-sequence-only
  // behavior), this keeps every sequence the export contains, matching how
  // /post's collection branch treats a multi-sequence decode: the whole
  // export is the unit, not a menu to choose one item from.
  async function runCollectionDecode(exportString: string) {
    setDecoding(true)
    setDecodeError(null)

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

      if (sequences.length < 2) {
        setDecodeError('This export only has one sequence in it. This page is a collection with multiple tabs -- paste an export containing all of them.')
        return
      }

      setCollectionEntries(
        sequences.map((s: { name: string; steps?: SequenceStep[]; versions?: { stepFunction?: string; actions?: ActionNode[] }[] }) => {
          const version = s.versions?.[0]
          return {
            name: s.name,
            steps: s.steps ?? [],
            actions: Array.isArray(version?.actions) ? version.actions : null,
            stepFunction: version?.stepFunction ?? stepFunction,
            talent_string: '',
            checked: true,
          }
        })
      )
      setGripString(exportString)
    } catch {
      setDecodeError('Could not reach the decode API. Check your connection.')
    } finally {
      setDecoding(false)
    }
  }

  function updateCollectionEntry(index: number, patch: Partial<EditableCollectionEntry>) {
    setCollectionEntries(prev => prev ? prev.map((e, i) => i === index ? { ...e, ...patch } : e) : prev)
  }

  async function runDecode(exportString: string, sequenceIndex?: number) {
    setDecoding(true)
    setDecodeError(null)

    try {
      const res = await fetch('/api/decode-grip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: exportString, sequenceIndex }),
      })

      const data = await res.json()

      if (!res.ok) {
        setDecodeError(data.error || 'Decode failed.')
        return
      }

      if (data.sequences && data.sequences.length > 1) {
        setPendingExportString(exportString)
        setSequenceOptions(data.sequences.map((seq: { name: string }, i: number) => ({ name: seq.name, index: i })))
        return
      }

      const steps: SequenceStep[] = data.sequences?.[0]?.steps ?? data.steps ?? []
      // Store the structured steps for use at submit time.
      setDecodedSteps(steps)
      const firstVersionActions = data.sequences?.[0]?.versions?.[0]?.actions
      setDecodedActions(Array.isArray(firstVersionActions) ? firstVersionActions : null)
      // Display in textarea with step separators so multiline steps are readable.
      // Plain text cannot say that a step is switched off, so it holds the steps that play.
      const stepsText = playedSteps(steps).map(s => s.text).join('\n---\n')
      setRawSteps(stepsText)
      setStepsAutoPopulated(true)
      setSequenceOptions(null)
      setPendingExportString(null)
    } catch {
      setDecodeError('Could not reach the decode API. Check your connection.')
    } finally {
      setDecoding(false)
    }
  }

  function handleGripStringChange(value: string) {
    setGripString(value)
    setDecodeError(null)
    setStepsAutoPopulated(false)
    setDecodedSteps(null)
    setDecodedActions(null)

    if (decodeTimeoutRef.current) clearTimeout(decodeTimeoutRef.current)

    const trimmed = value.trim()
    if (!trimmed || !isAutoDecodedExport(trimmed)) {
      return
    }

    decodeTimeoutRef.current = setTimeout(() => {
      if (isCollection) {
        runCollectionDecode(trimmed)
      } else {
        runDecode(trimmed)
      }
    }, 800)
  }

  function handleRawStepsChange(value: string) {
    setRawSteps(value)
    if (stepsAutoPopulated) {
      setStepsAutoPopulated(false)
      setDecodedSteps(null)
      setDecodedActions(null)
    }
  }

  function handleSequencePick(index: number) {
    if (!pendingExportString) return
    setSequenceOptions(null)
    setDecoding(true)
    fetch('/api/decode-grip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: pendingExportString }),
    })
      .then(r => r.json())
      .then(data => {
        const seq = data.sequences?.[index]
        if (!seq) { setDecodeError('Could not load that sequence.'); return }
        const steps: SequenceStep[] = seq.steps ?? []
        // Preview steps from selected sequence but keep the full bundle string
        setDecodedSteps(steps)
        const firstVersionActions = seq.versions?.[0]?.actions
        setDecodedActions(Array.isArray(firstVersionActions) ? firstVersionActions : null)
        setRawSteps(playedSteps(steps).map((s: SequenceStep) => s.text).join('\n---\n'))
        setStepsAutoPopulated(true)
        // Keep the full export string so the complete bundle is stored
        setGripString(pendingExportString)
        setPendingExportString(null)
      })
      .catch(() => setDecodeError('Could not reach the decode API.'))
      .finally(() => setDecoding(false))
  }

  async function handlePublish(skipGate: boolean = false) {
    if (!sequence || !currentVersion || !user) return
    if (!gripString.trim()) {
      setError('GRIP export string is required')
      return
    }
    if (!changelog.trim()) {
      setError('Changelog is required so users know what changed')
      return
    }
    if (!versionLabel.trim()) {
      setError('Version label is required')
      return
    }
    if (isCollection && (!collectionEntries || collectionEntries.filter(e => e.checked).length === 0)) {
      setError('Select at least one sequence to include in this version')
      return
    }

    // skipGate=true is passed only from the checklist's onEligible callback,
    // which fires after get_posting_eligibility() has just confirmed every
    // condition passes -- re-running checkGate here would be a redundant
    // round trip against a state already known true. The onClick call site
    // below passes no arguments, so skipGate is always false there.
    if (!skipGate) {
      const gate = await checkGate(user.id)
      if (!gate.ok) {
        setShowUsernameModal(true)
        return
      }
    }

    setSubmitting(true)
    setError(null)

    // Use the structured decoded steps if available, otherwise fall back to
    // parsing the textarea text line by line. Collections never use this --
    // their steps only ever come from a decoded export, same as /post's
    // collection branch (see CollectionSequence's comment in that file).
    const parsedSteps = isCollection ? null : (decodedSteps ?? (
      rawSteps.trim()
        ? rawSteps.trim().split('\n').map((line, i) => ({
            index: i,
            text: line,
            char_count: line.length,
          }))
        : null
    ))
    // Paired with parsedSteps the same way resolveStepsAndActions pairs them
    // in /post: the actions tree is only trustworthy alongside decodedSteps.
    // If parsedSteps fell back to the hand-typed textarea parse instead, any
    // previously-decoded tree no longer corresponds to what's being
    // submitted (handleRawStepsChange already clears decodedActions when
    // this happens; this is the second half of that guarantee).
    const parsedActions = isCollection ? null : (decodedSteps ? decodedActions : null)

    // Collection payload: only the checked entries survive into the new
    // version, same as /post's publish-time filter -- unchecking a
    // sequence here is the one point where it's meant to actually drop out,
    // same reasoning as /post's own comment on this.
    const collectionPayload = isCollection
      ? (collectionEntries ?? [])
          .filter(e => e.checked)
          .map(e => ({
            name: e.name,
            steps: e.steps,
            actions: e.actions ?? null,
            stepFunction: e.stepFunction || stepFunction,
            talent_string: e.talent_string.trim() || null,
          }))
      : null

    const { error: rpcError } = await supabase.rpc('publish_sequence_version', {
      p_sequence_id: sequence.id,
      p_version_number: currentVersion.version_number + 1,
      p_version_label: versionLabel.trim(),
      p_grip_string: gripString.trim(),
      p_raw_steps: parsedSteps,
      p_actions: parsedActions,
      p_changelog: changelog.trim(),
      p_author_id: user.id,
      p_hero_talent: heroTalent || null,
      p_content_type: contentType,
      p_step_function: stepFunction,
      p_grip_version: gripVersion || null,
      // Collections carry talent strings per-entry (see collectionPayload
      // above), same split /post uses -- the page-level field is only
      // meaningful for a single sequence.
      p_talent_string: isCollection ? null : (talentString || null),
      p_warcraftlogs_url: sanitizeWarcraftLogsUrl(warcraftlogsUrl),
      p_performance_notes: performanceNotes || null,
      p_collection_sequences: collectionPayload ? JSON.stringify(collectionPayload) : null,
    })

    if (rpcError) {
      if (rpcError.message?.startsWith('username_required')) {
        setShowUsernameModal(true)
      } else {
        setError('Failed to publish version. Please try again.')
      }
      console.error(rpcError)
      setSubmitting(false)
      return
    }

    // ====================================================================
    // THE FORUM IS TOLD ABOUT THIS, WHICH IT WAS NOT UNTIL 2026-08-14
    // ====================================================================
    //
    // This page publishes a WHOLE NEW VERSION of a live sequence, with a new
    // export and an author-written changelog, and it reached the Discord thread
    // with nothing at all. Every other path that changes a published sequence
    // calls this; this one was missed, and being a separate route from /post is
    // the only reason.
    //
    // HOW IT WAS FOUND, because the trail is worth keeping. 1207-mfdoom-fury-
    // warrior-mqpmd9gx published version v2.0 on 2026-08-14 at 00:55:31Z and no
    // card appeared, no relay reached the bot, and last_discord_notified_at
    // stayed null. That was investigated as a failure of the notify route, on
    // the reasonable assumption that a versioned publish must have called it.
    // The version row is what gave it away: version_number 2 carrying the label
    // "v2.0", where update_sequence_with_version writes
    // '1.' || (version_number - 1), so "1.1". Only this page can produce that
    // label, because only this page takes it from a form field.
    //
    // isUpdate true and isEdit false, and the pair is not interchangeable. It
    // puts the cycle glyph on the card and makes the relay event 'updated',
    // which is exactly what this is: a new version row with its own label and
    // its own changelog. isEdit would announce a correction to something that
    // already existed.
    //
    // AFTER THE RPC AND BEFORE THE NAVIGATION, matching every call site in
    // /post. The row has to be current before the route reads it, because the
    // card is built from the row rather than from this payload; and keepalive
    // in the helper is what carries the request through the router.push below.
    notifyDiscord({
      title: sequence.title,
      slug,
      className: sequence.class_name,
      specName: sequence.spec_name,
      contentType,
      heroTalent: heroTalent || null,
      isUpdate: true,
      isEdit: false,
    })

    router.push(`/sequences/${slug}`)
  }

  if (!sequence || !currentVersion) return (
    <div style={{ maxWidth: 720, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
      <p style={{ color: 'var(--text-secondary)' }}>{error ?? 'Sequence not found.'}</p>
    </div>
  )

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '28px 24px' }}>

      {/* Username required modal: shown when publishing a version is attempted
          without a custom username set. Form fields stay filled in if dismissed. */}
      {showUsernameModal && user && (
        <PostingEligibilityChecklist
          userId={user.id}
          onEligible={() => {
            setShowUsernameModal(false)
            // Finish publishing instead of leaving the person to notice the
            // panel closed and click Publish a second time. skipGate=true
            // because the checklist itself just confirmed every condition
            // passes.
            handlePublish(true)
          }}
          onClose={() => setShowUsernameModal(false)}
        />
      )}

      {/* Sequence picker modal */}
      {sequenceOptions && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border-strong)',
            borderRadius: 'var(--radius-lg)',
            padding: '24px',
            maxWidth: 440,
            width: '100%',
            margin: '0 16px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}>
                Multiple sequences found
              </h3>
              <button
                onClick={() => { setSequenceOptions(null); setPendingExportString(null) }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
              This export contains {sequenceOptions.length} sequences. The full bundle will be saved. Pick one to preview its steps below.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sequenceOptions.map(opt => (
                <button
                  key={opt.index}
                  onClick={() => handleSequencePick(opt.index)}
                  style={{
                    padding: '10px 14px',
                    background: 'var(--bg-secondary)',
                    border: '0.5px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 'var(--text-sm)',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-sans)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{
          fontSize: 24,
          fontWeight: 600,
          color: 'var(--text-primary)',
          fontFamily: 'var(--font-sans)',
          marginBottom: 8,
        }}>
          Publish a new version
        </h1>
        <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', lineHeight: 1.6 }}>
          You are publishing a new version of <strong style={{ color: 'var(--text-primary)' }}>{sequence.title}</strong>.
          The current version is <strong style={{ color: 'var(--accent)' }}>{currentVersion.version_label}</strong>.
          Your new version will become the default import string. The previous version stays in the history and remains importable.
        </p>
        <div style={{
          marginTop: 12,
          padding: '10px 14px',
          background: 'var(--bg-secondary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          fontSize: 'var(--text-sm)',
          color: 'var(--text-muted)',
          fontFamily: 'var(--font-sans)',
        }}>
          To update the title or description, use the <strong style={{ color: 'var(--text-secondary)' }}>Edit</strong> button on the sequence page instead.
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Version label */}
        <div style={{
          background: 'var(--bg-primary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px 24px',
        }}>
          <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
            Version
          </h2>
          <div>
            <div style={{
              background: 'var(--accent-subtle)',
              border: '0.5px solid var(--accent)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 14px',
              marginBottom: 14,
              fontSize: 'var(--text-sm)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
              lineHeight: 1.5,
            }}>
              <strong>Set your own version label before you publish.</strong> The box below is only pre-filled with a suggestion. Type whatever you want it to be, for example v1.1 for a small tweak or v2.0 for a rebuild, because whatever you put here is exactly what readers see on your sequence page.
            </div>
            <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
              Version label
            </label>
            <input
              type="text"
              value={versionLabel}
              onChange={e => setVersionLabel(e.target.value)}
              placeholder="e.g. v2.0, v1.1, v3.5"
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '0.5px solid var(--border-strong)',
                borderRadius: 'var(--radius-md)',
                fontSize: 'var(--text-sm)',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-sans)',
                boxSizing: 'border-box',
              }}
            />
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginTop: 6 }}>
              Defaults to the next whole number. Edit freely, v1.1 for a minor tweak, v2.0 for a significant rebuild.
            </p>
          </div>
        </div>

        {/* Changelog */}
        <div style={{
          background: 'var(--bg-primary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px 24px',
        }}>
          <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
            Changelog
          </h2>
          <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
            What changed in this version
          </label>
          <textarea
            value={changelog}
            onChange={e => setChangelog(e.target.value)}
            placeholder="e.g. Replaced Moonfire castsequence with dedicated step to fix Barkskin timing. Increased Thrash repeat to 3 for better rage generation."
            rows={4}
            style={{
              width: '100%',
              padding: '10px 12px',
              border: '0.5px solid var(--border-strong)',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-sm)',
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              resize: 'vertical',
              fontFamily: 'var(--font-sans)',
              boxSizing: 'border-box',
            }}
          />
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginTop: 6 }}>
            Required. Users will see this when viewing older versions or switching between them.
          </p>
        </div>

        {/* Sequence data */}
        <div style={{
          background: 'var(--bg-primary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px 24px',
        }}>
          <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
            Sequence data
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                GRIP export string <span style={{ color: '#c0392b' }}>*</span>
              </label>
              <textarea
                value={gripString}
                onChange={e => handleGripStringChange(e.target.value)}
                placeholder="Paste your GRIP export string here..."
                rows={5}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: 'var(--text-xs)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  resize: 'vertical',
                  fontFamily: 'var(--font-mono)',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', flex: 1 }}>
                  Export from GRIP-EMS using the Export button, then paste here. Steps will decode automatically.
                </p>
                <button
                  type="button"
                  onClick={() => gripString.trim() && (isCollection ? runCollectionDecode(gripString.trim()) : runDecode(gripString.trim()))}
                  disabled={decoding || !gripString.trim()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    background: decoding ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                    border: '0.5px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 'var(--text-xs)',
                    color: decoding ? 'var(--text-muted)' : 'var(--text-secondary)',
                    cursor: decoding || !gripString.trim() ? 'not-allowed' : 'pointer',
                    fontFamily: 'var(--font-sans)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Wand2 size={12} />
                  {decoding ? 'Decoding...' : 'Decode steps'}
                </button>
              </div>
              {decodeError && (
                <p style={{ fontSize: 'var(--text-xs)', color: '#c0392b', marginTop: 6, fontFamily: 'var(--font-sans)' }}>
                  {decodeError}
                </p>
              )}
            </div>

            {!isCollection && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <label style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>
                    Steps (plain text)
                  </label>
                  {stepsAutoPopulated && (
                    <span style={{
                      fontSize: 'var(--text-xs)',
                      color: 'var(--accent)',
                      fontFamily: 'var(--font-sans)',
                      padding: '2px 7px',
                      background: 'rgba(29,158,117,0.1)',
                      borderRadius: 'var(--radius-sm)',
                      border: '0.5px solid rgba(29,158,117,0.3)',
                    }}>
                      Auto-decoded
                    </span>
                  )}
                </div>
                <textarea
                  value={rawSteps}
                  onChange={e => handleRawStepsChange(e.target.value)}
                  placeholder={`/targetenemy [noharm][dead]\n/cast [noform:1] Bear Form\n/cast Mangle`}
                  rows={6}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    border: '0.5px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 'var(--text-xs)',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    resize: 'vertical',
                    fontFamily: 'var(--font-mono)',
                    boxSizing: 'border-box',
                  }}
                />
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginTop: 6 }}>
                  Paste steps one per line, or decode from your export string above. Users can read these without importing.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Collection sequences -- only shown for a collection version
            (migration 028). Each entry's steps/actions come from decoding a
            fresh export above (runCollectionDecode), never hand-typed, same
            constraint /post's collection creation flow has. Editable here:
            which entries are included (checked), each one's tab label
            (name), and its own talent string. */}
        {isCollection && (
          <div style={{
            background: 'var(--bg-primary)',
            border: '0.5px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 24px',
          }}>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
              Collection sequences
            </h2>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
              This is a collection page with multiple tabs. Pasting a new export above replaces every entry below with what that export contains -- label each one and give it its own talent string if needed.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(collectionEntries ?? []).map((entry, i) => (
                <div
                  key={i}
                  style={{
                    border: `0.5px solid ${entry.checked ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '16px',
                    background: entry.checked ? 'rgba(29,158,117,0.04)' : 'var(--bg-secondary)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                    <input
                      type="checkbox"
                      checked={entry.checked}
                      onChange={e => updateCollectionEntry(i, { checked: e.target.checked })}
                      style={{ width: 16, height: 16, marginTop: 2, accentColor: 'var(--accent)', cursor: 'pointer', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)' }}>
                        {playedSteps(entry.steps).length} steps
                      </span>
                      <div>
                        <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 4, fontFamily: 'var(--font-sans)' }}>
                          Tab label
                        </label>
                        <input
                          type="text"
                          value={entry.name}
                          onChange={e => updateCollectionEntry(i, { name: e.target.value })}
                          placeholder="e.g. Single Target"
                          disabled={!entry.checked}
                          style={{
                            width: '100%', padding: '8px 12px',
                            border: '0.5px solid var(--border-strong)',
                            borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                            background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                            fontFamily: 'var(--font-sans)', boxSizing: 'border-box',
                            opacity: entry.checked ? 1 : 0.5,
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 4, fontFamily: 'var(--font-sans)' }}>
                          Talent string <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(optional, per-sequence)</span>
                        </label>
                        <input
                          type="text"
                          value={entry.talent_string}
                          onChange={e => updateCollectionEntry(i, { talent_string: e.target.value })}
                          placeholder="Paste talent import string if different from the other sequence..."
                          disabled={!entry.checked}
                          style={{
                            width: '100%', padding: '8px 12px',
                            border: '0.5px solid var(--border-strong)',
                            borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)',
                            background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                            fontFamily: 'var(--font-mono)', boxSizing: 'border-box',
                            opacity: entry.checked ? 1 : 0.5,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Metadata */}
        <div style={{
          background: 'var(--bg-primary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px 24px',
        }}>
          <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
            Metadata
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                Content type
              </label>
              <select
                value={contentType}
                onChange={e => setContentType(e.target.value)}
                style={{
                  width: '100%', padding: '8px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                <option value="mythic_plus">Mythic+</option>
                <option value="raid">Raid</option>
                <option value="pvp">PvP</option>
                <option value="solo">Solo / Leveling</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                Step function
              </label>
              <select
                value={stepFunction}
                onChange={e => setStepFunction(e.target.value)}
                style={{
                  width: '100%', padding: '8px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                <option value="Sequential">Sequential</option>
                <option value="Priority">Priority</option>
                <option value="Rev. Priority">Rev. Priority</option>
                <option value="Random">Random</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                Hero talent
              </label>
              <input
                type="text"
                value={heroTalent}
                onChange={e => setHeroTalent(e.target.value)}
                placeholder="e.g. Elune's Chosen"
                style={{
                  width: '100%', padding: '8px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)', boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                GRIP version
              </label>
              <input
                type="text"
                value={gripVersion}
                onChange={e => setGripVersion(e.target.value)}
                placeholder="e.g. 2.1.6"
                style={{
                  width: '100%', padding: '8px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)', boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        </div>

        {/* Version-specific extras */}
        <div style={{
          background: 'var(--bg-primary)',
          border: '0.5px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px 24px',
        }}>
          <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
            Version extras
          </h2>
          <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginBottom: 16 }}>
            These are specific to this version and will update when visitors switch between versions.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Collections carry a talent string per entry instead (see the
                Collection sequences section above) -- this page-level field
                is only meaningful for a single sequence, same split /post
                uses at publish time (p_talent_string: null for collections). */}
            {!isCollection && (
              <div>
                <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                  Talent string
                </label>
                <input
                  type="text"
                  value={talentString}
                  onChange={e => setTalentString(e.target.value)}
                  placeholder="Paste talent import string..."
                  style={{
                    width: '100%', padding: '8px 12px',
                    border: '0.5px solid var(--border-strong)',
                    borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)',
                    background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                    fontFamily: 'var(--font-mono)', boxSizing: 'border-box',
                  }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                Warcraft Logs URL
              </label>
              <input
                type="text"
                value={warcraftlogsUrl}
                onChange={e => setWarcraftlogsUrl(e.target.value)}
                placeholder="https://www.warcraftlogs.com/reports/..."
                style={{
                  width: '100%', padding: '8px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)', boxSizing: 'border-box',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', marginBottom: 6 }}>
                Performance notes
              </label>
              <textarea
                value={performanceNotes}
                onChange={e => setPerformanceNotes(e.target.value)}
                placeholder="e.g. Ironfur 91% uptime across full +13 run. Thrash leading damage at 47%. Zero deaths."
                rows={4}
                style={{
                  width: '100%', padding: '10px 12px',
                  border: '0.5px solid var(--border-strong)',
                  borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)',
                  background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                  resize: 'vertical', fontFamily: 'var(--font-sans)',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            padding: '12px 16px',
            background: 'rgba(192,57,43,0.08)',
            border: '0.5px solid rgba(192,57,43,0.4)',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-sm)',
            color: '#c0392b',
            fontFamily: 'var(--font-sans)',
          }}>
            {error}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button
            onClick={() => handlePublish()}
            disabled={submitting}
            style={{
              padding: '10px 24px',
              background: submitting ? 'var(--bg-tertiary)' : 'var(--accent)',
              color: submitting ? 'var(--text-muted)' : 'white',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-sm)', fontWeight: 600,
              cursor: submitting ? 'not-allowed' : 'pointer',
              fontFamily: 'var(--font-sans)',
            }}
          >
            {submitting ? 'Publishing...' : 'Publish version'}
          </button>
          <button
            onClick={() => router.push(`/sequences/${slug}`)}
            style={{
              padding: '10px 24px',
              background: 'transparent',
              color: 'var(--text-secondary)',
              border: '0.5px solid var(--border-strong)',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-sm)', cursor: 'pointer',
              fontFamily: 'var(--font-sans)',
            }}
          >
            Cancel
          </button>
        </div>

      </div>
    </div>
  )
}
