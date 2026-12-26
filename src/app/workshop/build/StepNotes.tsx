'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import type { CheckFinding } from '@/lib/workshop/macroCheck'

// The advisory lines under each step box in the builder. They only ever inform:
// nothing here blocks typing, building or posting, and if the check cannot be
// reached the boxes just show no lines.

interface StepNode {
  id: string
  type: string
  macro?: string
  disabled?: boolean
  children?: StepNode[]
  then?: StepNode[]
  else?: StepNode[]
}

interface CheckContext { classId: number; wowPatch: string; keyPress: string; keyRelease: string }

// Keyed by block id. The text is kept so a line never sits under words it was not written about.
type Notes = Record<string, { text: string; findings: CheckFinding[] }>

export const StepNotesContext = createContext<Notes>({})

const DEBOUNCE_MS = 700

// A switched-off block does not play, and neither does anything inside it.
function playedBoxes(nodes: StepNode[], out: Array<[string, string]> = []): Array<[string, string]> {
  for (const node of nodes) {
    if (node.disabled) continue
    if (node.type === 'action' && node.macro?.trim()) out.push([node.id, node.macro])
    playedBoxes(node.children || [], out)
    playedBoxes(node.then || [], out)
    playedBoxes(node.else || [], out)
  }
  return out
}

export function useStepNotes(actions: StepNode[], context: CheckContext): Notes {
  const request = JSON.stringify({ boxes: playedBoxes(actions), ...context })
  const [answer, setAnswer] = useState<{ request: string; notes: Notes }>({ request: '', notes: {} })

  useEffect(() => {
    const { boxes, ...rest } = JSON.parse(request) as CheckContext & { boxes: Array<[string, string]> }
    if (!boxes.length) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/workshop/check/steps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...rest, steps: boxes.map(([, text]) => text) }),
          signal: controller.signal,
        })
        if (!res.ok) return
        const data = await res.json() as { results: CheckFinding[][] }
        const notes: Notes = {}
        boxes.forEach(([id, text], i) => { notes[id] = { text, findings: data.results[i] || [] } })
        setAnswer({ request, notes })
      } catch {
        // Advisory only, so a failed check says nothing.
      }
    }, DEBOUNCE_MS)
    return () => { clearTimeout(timer); controller.abort() }
  }, [request])

  // An answer for another class, patch or Key Press is out of date for every box.
  // One for older step text is only out of date for the boxes that changed.
  if (!answer.request) return {}
  const asked = JSON.parse(answer.request) as CheckContext
  const sameContext = asked.classId === context.classId && asked.wowPatch === context.wowPatch
    && asked.keyPress === context.keyPress && asked.keyRelease === context.keyRelease
  return sameContext ? answer.notes : {}
}

const TIERS = {
  error: { label: 'Error', color: '#c0392b' },
  warning: { label: 'Warning', color: '#c8960c' },
  note: { label: 'Note', color: 'var(--text-muted)' },
}

export function StepNotes({ id, text }: { id: string; text: string }) {
  const entry = useContext(StepNotesContext)[id]
  // Too long has its own single message under the box, which also counts any If
  // condition around the step, so the checker's two length findings are left out.
  const findings = entry && entry.text === text
    ? entry.findings.filter(f => f.rule !== 'modifiers-dropped' && f.rule !== 'step-too-long')
    : []
  if (!findings.length) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4, fontSize: 'var(--text-xs)', lineHeight: 1.4 }}>
      {findings.map(f => (
        <details key={f.rule + f.detail} data-wb-problem={f.tier === 'note' ? undefined : ''} style={f.rule === 'condition-typo' ? { border: `0.5px solid ${TIERS.warning.color}`, borderRadius: 'var(--radius-sm)', padding: '4px 8px', background: 'rgba(200,150,12,0.08)' } : undefined}>
          <summary style={{ cursor: 'pointer', color: TIERS[f.tier].color }}>{TIERS[f.tier].label}: {f.title}</summary>
          <div style={{ color: 'var(--text-secondary)', padding: '4px 0 6px 14px' }}>
            <div>{f.detail}</div>
            {f.quote && <code style={{ display: 'block', fontFamily: 'var(--font-mono)', overflowWrap: 'anywhere' }}>{f.quote}</code>}
            <div style={{ marginTop: 4 }}>{f.why}</div>
            <div style={{ marginTop: 4 }}><strong>Fix:</strong> {f.fix}</div>
            {!f.tested && <div style={{ marginTop: 4, color: 'var(--text-muted)' }}>Not yet tested in game.</div>}
          </div>
        </details>
      ))}
    </div>
  )
}
