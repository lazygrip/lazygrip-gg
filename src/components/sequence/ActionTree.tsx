// Renders a decoded GRIP action tree (Loop / Step / If / Repeat / Pause / Embed
// nodes) as nested, labeled blocks instead of a flat numbered list.
//
// Previously this rendering logic lived only inline in
// src/app/workshop/decode/page.tsx. The public sequence page
// (SequencePageClient.tsx) never had it at all -- it rendered from the flat
// `steps` array, which has no loop/repeat information once a sequence's
// actions tree is decoded, so a Loop with Repeat > 1 rendered as one flat,
// unlabeled pass through its children. Extracted here so both places share
// one implementation instead of drifting.
//
// ActionNode itself lives in src/types/index.ts, not here. It used to be
// redeclared in this file as a second, separately-maintained copy -- which is
// exactly the kind of duplication that let the kind-naming bug below happen
// silently in one copy and not the other. Import it, don't redeclare it.
//
// KIND NAMING, CORRECTED 2026-09-02. The two decoders that produce this tree
// don't agree on what to call a leaf action node: src/lib/workshop/
// emsDecoder.ts (native !EMS1!/!GRIP1! format, the one src/app/post/page.tsx
// and src/app/sequences/[slug]/update/UpdateSequenceClient.tsx actually decode through via
// /api/decode-grip) emits kind: "Step". src/lib/workshop/gseDecoder.ts
// (legacy-program !GSE3! conversions) emits kind: "Action" or "Repeat" for
// the same role. This component originally only matched 'Action' | 'Repeat'
// -- copied from /workshop/decode/page.tsx, which only worked because ITS
// data comes through /api/workshop/decode, a separate route with its own
// normalizeEmsActionKind() that silently renames "Step" to "Action" before
// the browser ever sees it. The public sequence page has no such adapter, so
// every Step node fell through to the generic "unknown kind" branch below:
// no step number, no macro text, just the literal word "Step" as a label.
// Caught in a post-deploy self-audit before any real sequence had actually
// been published through the fixed pipeline (0 of 93 sequences had `actions`
// populated at the time this was found), so no live data was ever exposed
// broken -- but it would have hit the very next real publish. Fixed here by
// matching both conventions directly, which also makes the redundant adapter
// in /api/workshop/decode/route.ts no longer load-bearing (left in place,
// harmless, not worth a second migration-adjacent change to remove).
import type { ActionNode } from '@/types'
import CopyButton from '@/components/ui/CopyButton'
export type { ActionNode }

function ActionLine({ text }: { text: string }) {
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

function OffBadge() {
  return (
    <span title="The author switched this block off, so the game skips it." style={{
      fontSize: 'var(--text-xs)', fontWeight: 600, padding: '1px 5px', marginRight: 6,
      display: 'inline-block', alignSelf: 'flex-start',
      background: 'var(--bg-secondary)', color: 'var(--text-secondary)',
      border: '0.5px dashed var(--border-strong)', borderRadius: 'var(--radius-sm)',
    }}>Off</span>
  )
}

function Branch({ name, nodes, startIndex, off }: { name: string; nodes: ActionNode[]; startIndex: number; off: boolean }) {
  return (
    <div style={{ borderLeft: '2px solid var(--border-strong)', paddingLeft: 10 }}>
      <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>{name}</div>
      {nodes.length > 0
        ? <ActionTree nodes={nodes} startIndex={startIndex} off={off} />
        : <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Empty branch</span>
      }
    </div>
  )
}

// STEP NUMBERING IS COMPUTED, NOT ACCUMULATED, AND THAT IS A BUG FIX.
//
// Until 2026-09-17 this took a `counter: { n: number }` prop and did
// `const n = ++counter.n` inside the render body. Mutating a prop during render
// is not allowed: React may render a component more than once for a single
// commit, and does so by design under StrictMode in development, so every leaf
// got its number incremented twice and the visible numbering came out 2, 4, 6.
// The numbers also depended on how many times React happened to render, which
// is not something a component may depend on.
//
// The replacement is a pure `startIndex`: each position's first step number is
// the start plus the leaf count of everything before it, which countActionSteps
// already knows how to compute. Same numbers, no shared mutable object, and the
// output is now a function of the props alone.
//
// SWITCHED-OFF BLOCKS. A node with `disabled` does not run, and neither does
// anything inside it. It carries the word "Off" and is drawn faded with a dashed
// line. `off` tells a subtree that a block around it is off already: its steps
// get a dash in place of a number, and it is not faded a second time.
export default function ActionTree({ nodes, startIndex = 1, off = false }: { nodes: ActionNode[]; startIndex?: number; off?: boolean }) {
  const firstNumber = stepNumbersFor(nodes, startIndex)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {nodes.map((node, i) => {
        const isOff = off || Boolean(node.disabled)
        const opacity = off ? 1 : 0.6
        const boxOff = node.disabled ? { opacity, border: '0.5px dashed var(--border-strong)' } : {}
        const rowOff = node.disabled ? { opacity, borderBottom: '0.5px dashed var(--border-strong)' } : {}

        if (node.kind === 'Loop') {
          return (
            <div key={i} style={{
              border: '0.5px solid var(--border-strong)',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              ...boxOff,
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 10px',
                background: 'var(--bg-tertiary)',
                borderBottom: '0.5px solid var(--border)',
              }}>
                <span style={{
                  fontSize: 'var(--text-xs)', fontWeight: 600, padding: '2px 7px',
                  background: 'var(--accent)', color: 'white',
                  borderRadius: 'var(--radius-sm)', letterSpacing: '0.03em',
                }}>
                  Loop
                </span>
                {node.disabled && <OffBadge />}
                {node.stepFunction && (
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {node.stepFunction}
                  </span>
                )}
                {node.repeat && node.repeat > 1 && (
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>×{node.repeat}</span>
                )}
              </div>
              <div style={{ padding: '8px 10px' }}>
                {node.children && node.children.length > 0
                  ? <ActionTree nodes={node.children} startIndex={firstNumber[i]} off={isOff} />
                  : <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Empty loop</span>
                }
              </div>
            </div>
          )
        }

        if (node.kind === 'If') {
          const children = node.children || []
          const whenTrue = children.filter(child => child.branch !== 'else')
          const whenFalse = children.filter(child => child.branch === 'else')
          // A tree stored before the decoders marked the branches does not say
          // which one a block is in, so it keeps the one list without a name.
          const unmarked = children.length > 0 && children.every(child => !child.branch)
          return (
            <div key={i} style={{
              border: '0.5px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              ...boxOff,
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 10px', background: 'var(--bg-tertiary)',
                borderBottom: '0.5px solid var(--border)',
              }}>
                <span style={{
                  fontSize: 'var(--text-xs)', fontWeight: 600, padding: '2px 7px',
                  background: 'var(--bg-secondary)', color: 'var(--text-secondary)',
                  border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
                }}>If</span>
                {node.disabled && <OffBadge />}
                {node.variable && (
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{node.variable}</span>
                )}
              </div>
              <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {unmarked
                  ? <ActionTree nodes={children} startIndex={firstNumber[i]} off={isOff} />
                  : (
                    <>
                      <Branch name="Then" nodes={whenTrue} startIndex={firstNumber[i]} off={isOff} />
                      <Branch name="Else" nodes={whenFalse} startIndex={firstNumber[i] + countActionSteps(whenTrue)} off={isOff} />
                    </>
                  )
                }
              </div>
            </div>
          )
        }

        if (node.kind === 'Action' || node.kind === 'Step' || node.kind === 'Repeat') {
          const n = isOff ? '–' : firstNumber[i]
          const lines = (node.text || '').split('\n').filter(Boolean)
          return (
            <div key={i} style={{
              display: 'flex', gap: 10, padding: '5px 4px',
              borderBottom: '0.5px solid var(--border)', fontSize: 'var(--text-xs)',
              ...rowOff,
            }}>
              <span style={{ color: 'var(--text-muted)', flexShrink: 0, minWidth: 20, textAlign: 'right' }}>{n}</span>
              <div style={{ flex: 1 }}>
                {node.disabled && <OffBadge />}
                {node.kind === 'Repeat' && (
                  <span style={{
                    fontSize: 'var(--text-xs)', fontWeight: 600, padding: '1px 5px', marginBottom: 3, display: 'inline-block',
                    background: 'var(--bg-tertiary)', color: 'var(--text-muted)',
                    border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
                  }}>Repeat · every {node.interval}</span>
                )}
                {/* EMS/GRIP's equivalent of GSE's Repeat weave: a Step node
                    carries its own `interval` when it's an Interleave node
                    (see emsDecoder.ts's isWeave/[IL:N] label). Same concept,
                    different decoder's naming -- shown the same way here so
                    neither convention silently loses the indicator. */}
                {node.kind === 'Step' && node.interval && node.interval >= 1 && (
                  <span style={{
                    fontSize: 'var(--text-xs)', fontWeight: 600, padding: '1px 5px', marginBottom: 3, display: 'inline-block',
                    background: 'var(--bg-tertiary)', color: 'var(--text-muted)',
                    border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
                  }}>Interleave · every {node.interval}</span>
                )}
                <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                  {lines.map((line, j) => (
                    <div key={j} style={{ lineHeight: 1.6 }}>
                      <ActionLine text={line} />
                    </div>
                  ))}
                </div>
              </div>
              {lines.length > 0 && <CopyButton text={lines.join('\n')} label={isOff ? 'Copy this switched-off step' : `Copy step ${n}`} size={12} />}
            </div>
          )
        }

        // Pause, Embed, or unknown
        return (
          <div key={i} style={{
            display: 'flex', gap: 10, padding: '5px 4px',
            borderBottom: '0.5px solid var(--border)', fontSize: 'var(--text-xs)',
            ...rowOff,
          }}>
            <span style={{ color: 'var(--text-muted)', flexShrink: 0, minWidth: 20, textAlign: 'right' }}>–</span>
            {node.disabled && <OffBadge />}
            <pre style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', margin: 0, whiteSpace: 'pre-wrap', flex: 1 }}>
              {node.label}
            </pre>
          </div>
        )
      })}
    </div>
  )
}

// The step number each position in `nodes` starts at, in the depth-first order a
// reader counts. A leaf uses its own entry; a Loop or If hands its entry down to
// its children as their startIndex. Pure: same nodes and same start, same array,
// however many times it runs.
//
// Exported and kept separate from the component because it is the whole of the
// numbering rule and the component is the whole of the presentation. The suite
// runs in a node environment with no renderer, so this is the seam at which the
// numbering can be tested at all -- see actionTreeNumbering.test.ts.
export function stepNumbersFor(nodes: ActionNode[], startIndex = 1): number[] {
  const firstNumber: number[] = []
  let next = startIndex
  for (const node of nodes) {
    firstNumber.push(next)
    next += countActionSteps([node])
  }
  return firstNumber
}

// Counts only real, clickable steps (Action/Step/Repeat leaves) in a tree,
// the way a reader thinks of "step count" -- Loop/If wrapper nodes are
// structure, not steps, and shouldn't inflate the number. A switched-off block
// never runs, so it and everything inside it count for nothing. Matches both
// decoder conventions (see the kind-naming note above ActionNode).
export function countActionSteps(nodes: ActionNode[]): number {
  let n = 0
  for (const node of nodes) {
    if (node.disabled) continue
    if (node.kind === 'Action' || node.kind === 'Step' || node.kind === 'Repeat') n += 1
    if (node.children && node.children.length) n += countActionSteps(node.children)
  }
  return n
}
