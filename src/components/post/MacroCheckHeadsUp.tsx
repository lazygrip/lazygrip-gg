'use client'

import { useEffect, useState } from 'react'
import { CopyBox } from '@/components/ui/CopyButton'

// A heads-up on the post form, never a gate. It asks the macro checker about the
// pasted export string a moment after the person stops typing and, only when the
// checker finds something that would stop a line working in game, shows it in plain
// words with a fix and a reason one tap away. Posting is never blocked or changed.

type Tier = 'error' | 'warning' | 'note'

interface Finding {
  rule: string
  tier: Tier
  title: string
  why: string
  fix: string
  source: string
  tested: string | null
  where?: string
  detail: string
  suggestion?: string[]
  quote?: string
}

const MAX_SHOWN = 4

function plainLine(f: Finding): string {
  const line = f.quote ? `The line "${f.quote}"` : 'A line'
  const step = f.quote ? `The step starting "${f.quote}"` : 'One step'
  const lead = f.where ? `In ${f.where}: ` : ''
  let text: string
  switch (f.rule) {
    case 'step-too-long': {
      const n = f.detail.match(/\d{3,}/)?.[0]
      text = `One line is too long for WoW. ${step}${n ? ` is ${n} characters` : ' is over the limit'}. WoW only reads the first 255, so everything after that never happens.`
      break
    }
    case 'modifiers-dropped': {
      const n = f.detail.match(/worst at (\d+)/)?.[1]
      text = `A step gets too long once Key Press and Key Release are added${n ? ` (${n} characters)` : ''}. WoW holds 255, so that step runs without them.`
      break
    }
    case 'condition-not-a-conditional':
      text = `The game can't check that condition. ${line} asks it to, and WoW will not do what you meant.`
      break
    case 'condition-removed':
      text = `A condition was removed from the game. ${line} will not work the way it reads.`
      break
    case 'cast-spell-id':
      text = `A spell is written as a number where its name belongs. ${line} may not cast in game.`
      break
    case 'combat-blocked-hard':
      text = `${f.detail} ${line} does nothing in a fight.`
      break
    case 'condition-contradiction':
      text = `${line} has conditions that can never all be true, so that part never runs.`
      break
    case 'brackets-unbalanced':
      text = `${line} has square brackets that do not pair up, so the game can't read the condition.`
      break
    case 'spell-other-class':
      text = `A spell here belongs to a different class than the one you picked. ${line} may never cast.`
      break
    default:
      text = `${f.title}. ${f.detail}`
  }
  return lead + text
}

export default function MacroCheckHeadsUp({ code, gameVersion }: { code: string; gameVersion: string }) {
  const [findings, setFindings] = useState<Finding[]>([])
  const [open, setOpen] = useState<Record<string, 'fix' | 'why' | undefined>>({})

  useEffect(() => {
    const text = code.trim()
    const controller = new AbortController()
    // All state changes happen inside the timer, never straight in the effect body.
    const timer = setTimeout(async () => {
      if (!text) {
        setFindings([])
        return
      }
      try {
        const res = await fetch('/api/workshop/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: text, flavour: gameVersion === 'forever' ? 'forever' : 'retail' }),
          signal: controller.signal,
        })
        if (!res.ok) {
          setFindings([])
          return
        }
        const data = await res.json()
        const all: Finding[] = Array.isArray(data?.findings) ? data.findings : []
        setFindings(all.filter((f) => f.tier !== 'note' && f.rule !== 'plain-text-over-limit'))
        setOpen({})
      } catch {
        // A failed or aborted check just means no heads-up. Posting is unaffected.
      }
    }, 1200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [code, gameVersion])

  if (findings.length === 0) {
    return <div role="status" aria-live="polite" />
  }

  const shown = findings.slice(0, MAX_SHOWN)
  const extra = findings.length - shown.length
  const btn = {
    fontSize: 'var(--text-xs)',
    fontFamily: 'var(--font-sans)',
    padding: '4px 10px',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid var(--border)',
    background: 'var(--bg-tertiary)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
  } as const

  return (
    <div role="status" aria-live="polite">
      <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid #d9a441', background: 'rgba(217, 164, 65, 0.10)' }}>
        <p style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-primary)', margin: 0, fontFamily: 'var(--font-sans)' }}>
          Heads up before you post: {findings.length} {findings.length === 1 ? 'thing' : 'things'} in your steps may not work in game
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
          {shown.map((f, i) => {
            const key = `${f.rule}-${i}`
            const state = open[key]
            return (
              <div key={key}>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0, fontFamily: 'var(--font-sans)' }}>{plainLine(f)}</p>
                <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                  <button type="button" style={btn} aria-expanded={state === 'fix'} onClick={() => setOpen({ ...open, [key]: state === 'fix' ? undefined : 'fix' })}>
                    Show me a fix
                  </button>
                  <button type="button" style={btn} aria-expanded={state === 'why'} onClick={() => setOpen({ ...open, [key]: state === 'why' ? undefined : 'why' })}>
                    Why does that happen?
                  </button>
                </div>
                {state === 'fix' && (
                  <div style={{ marginTop: 8 }}>
                    <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>{f.fix}</p>
                    {f.suggestion && f.suggestion.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                        {f.suggestion.map((piece, pi) => (
                          <CopyBox key={pi} text={piece} label={`Copy step ${pi + 1}`} style={{ padding: '8px 10px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)' }}>
                            <pre style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', color: 'var(--accent)', margin: 0, whiteSpace: 'pre-wrap' }}>{piece}</pre>
                          </CopyBox>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {state === 'why' && (
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '8px 0 0' }}>
                    {f.why} {f.tested ? `Tested in game: ${f.tested}.` : 'Not tested in game yet.'} Source: {f.source}.
                  </p>
                )}
              </div>
            )
          })}
        </div>
        {extra > 0 && (
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '10px 0 0' }}>
            Plus {extra} more. The full list is on the macro checker page.
          </p>
        )}
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '10px 0 0' }}>
          You can still post. This is only a heads-up.
        </p>
      </div>
    </div>
  )
}
