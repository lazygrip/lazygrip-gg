'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import CopyButton, { CopyBox } from '@/components/ui/CopyButton'
import { decodeShareFragment, encodeShareFragment } from '@/lib/workshop/checkShare'

type Tier = 'error' | 'warning' | 'note'

interface Finding {
  rule: string
  tier: Tier
  title: string
  why: string
  fix: string
  source: string
  tested: string | null
  where: string
  detail: string
  suggestion?: string[]
}

interface Report {
  format: string
  flavour: 'retail' | 'forever'
  sequences: number
  steps: number
  findings: Finding[]
  counts: Record<Tier, number>
}

const TIER_LABEL: Record<Tier, string> = {
  error: 'Will not work as written',
  warning: 'Probably not what you meant',
  note: 'Worth a look',
}

const TIER_COLOR: Record<Tier, string> = {
  error: '#e5534b',
  warning: '#e6a23c',
  note: '#8783a3',
}

export default function WorkshopCheckPage() {
  const [input, setInput] = useState('')
  const [flavour, setFlavour] = useState<'retail' | 'forever'>('retail')
  // The outcome is keyed to the text and flavour that produced it, the same way
  // the decode page does it, so a slow answer for old text never lands on new text.
  const [outcome, setOutcome] = useState<{ key: string; report: Report | null; error: string | null } | null>(null)
  const [checking, setChecking] = useState(false)

  const code = input.trim()
  const key = `${flavour}\n${code}`

  // A link from the Copy link button carries what was pasted after the #, which
  // never leaves the browser. Reading it happens once, on arrival, in a timer so
  // the state is set from a callback and not from the effect body.
  useEffect(() => {
    const shared = decodeShareFragment(window.location.hash)
    if (!shared) return
    const timer = setTimeout(() => {
      setInput(shared.code)
      setFlavour(shared.flavour)
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const fragment = code ? encodeShareFragment(code, flavour) : null
  const shareUrl = fragment && typeof window !== 'undefined' ? `${window.location.origin}/workshop/check#${fragment}` : ''
  const tooLongToShare = Boolean(code) && fragment === null
  const current = outcome && outcome.key === key ? outcome : null
  const report = current?.report ?? null
  const error = current?.error ?? null

  useEffect(() => {
    if (!code) return
    const timer = setTimeout(() => run(code, flavour), 400)
    return () => clearTimeout(timer)
  }, [code, flavour])

  async function run(text: string, flav: 'retail' | 'forever') {
    setChecking(true)
    const k = `${flav}\n${text}`
    try {
      const res = await fetch('/api/workshop/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: text, flavour: flav }) })
      const data = await res.json()
      if (!res.ok) setOutcome({ key: k, report: null, error: data.error || 'Could not check that.' })
      else setOutcome({ key: k, report: data, error: null })
    } catch {
      setOutcome({ key: k, report: null, error: 'Network error. Please try again.' })
    } finally {
      setChecking(false)
    }
  }

  const clean = report && report.findings.length === 0

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}>
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Link href="/workshop" style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', textDecoration: 'none' }}>← Workshop</Link>
        <span style={{ color: 'var(--border)' }}>/</span>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>Check a Macro</span>
      </div>

      <style>{`@media (max-width: 760px) { .chk-cols { grid-template-columns: minmax(0, 1fr) !important; } }`}</style>
      <div className="chk-cols" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 380px) minmax(0, 1fr)', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 4 }}>Check</p>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', marginBottom: 6 }}>Check a Macro or Sequence</h1>
            <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Paste a few macro lines, a GRIP-EMS string or a GSE export and this tells you what cannot work before you ever log in, and it sorts what it finds so a real problem never hides behind a maybe. Nothing you paste is saved, and there is no account.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="check-input" style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)' }}>Macro or export code</label>
            <textarea
              id="check-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Paste !EMS1!, !GRIP1!, a GSE export, or bare macro lines..."
              rows={9}
              spellCheck={false}
              style={{
                width: '100%', padding: '10px 12px', fontSize: 'var(--text-xs)',
                fontFamily: 'var(--font-mono)', background: 'var(--bg-secondary)',
                border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)', resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="check-flavour" style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)' }}>Game version, used when the string does not say</label>
            <select
              id="check-flavour"
              value={flavour}
              onChange={e => setFlavour(e.target.value === 'forever' ? 'forever' : 'retail')}
              style={{ padding: '8px 10px', fontSize: 'var(--text-sm)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="retail">Retail</option>
              <option value="forever">WoW Forever</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => run(code, flavour)}
              disabled={checking || !code}
              style={{ padding: '8px 16px', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)', fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font-sans)' }}
            >
              {checking ? 'Checking...' : 'Check'}
            </button>
            <button
              onClick={() => setInput('')}
              style={{ padding: '8px 16px', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}
            >
              Clear
            </button>
          </div>

          {report && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {shareUrl ? (
                <>
                  <CopyButton text={shareUrl} label="Copy a link to this check" />
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    Copy a link to this check. What you pasted rides inside the link and is never sent to or stored on a server.
                  </span>
                </>
              ) : tooLongToShare ? (
                <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  This is too long to fit in a link. Paste it into the checker yourself, or share the string.
                </span>
              ) : null}
            </div>
          )}

          {error && <p role="alert" style={{ fontSize: 'var(--text-xs)', color: '#c0392b' }}>{error}</p>}
        </div>

        <div style={{ minHeight: 400 }} aria-live="polite">
          {!report && !error && (
            <div style={{ minHeight: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-secondary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
              <p style={{ fontSize: 'var(--text-base)', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.6 }}>What the checker finds will show up here.</p>
            </div>
          )}

          {report && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: 'var(--bg-secondary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: 16 }}>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-primary)', fontWeight: 600, marginBottom: 6 }}>
                  {clean
                    ? 'Nothing found that this checker knows how to catch.'
                    : `${report.counts.error} will not work as written, ${report.counts.warning} probably not what you meant, ${report.counts.note} worth a look.`}
                </p>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  Read {report.steps} {report.steps === 1 ? 'step' : 'steps'} in {report.sequences} {report.sequences === 1 ? 'sequence' : 'sequences'} against the {report.flavour === 'forever' ? 'WoW Forever' : 'retail'} spell list.
                  {clean && ' That is not a promise the macro works, because this only checks the length of each step and the spell names for now, and it cannot see what the game does with the rest.'}
                </p>
              </div>

              {report.findings.map((f, i) => (
                <div key={`${f.rule}-${i}`} style={{ background: 'var(--bg-secondary)', border: '0.5px solid var(--border)', borderLeft: `3px solid ${TIER_COLOR[f.tier]}`, borderRadius: 'var(--radius-lg)', padding: 16 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: TIER_COLOR[f.tier] }}>{TIER_LABEL[f.tier]}</span>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{f.where}</span>
                  </div>
                  <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>{f.title}</h2>
                  <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-primary)', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>{f.detail}</p>
                  <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 6 }}>{f.why}</p>
                  <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 8 }}><strong>What to do: </strong>{f.fix}</p>
                  {f.suggestion && (
                    <div style={{ marginBottom: 10 }}>
                      <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                        Same lines, split into {f.suggestion.length} steps that fit. Nothing in your string was changed, and each piece clicks as its own step, so check the order feels right before you use it.
                      </p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {f.suggestion.map((piece, pi) => (
                          <CopyBox key={pi} text={piece} label={`Copy step ${pi + 1}`} style={{ padding: '8px 10px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                            <pre style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', color: 'var(--accent)', margin: 0, whiteSpace: 'pre-wrap' }}>{piece}</pre>
                          </CopyBox>
                        ))}
                      </div>
                    </div>
                  )}
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {f.tested ? `Tested in game: ${f.tested}. ` : 'Not tested in game yet. '}Source: {f.source}.
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
