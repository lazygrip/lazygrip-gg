'use client'
import { useEffect, useRef, useState } from 'react'

// A bar at the bottom of the screen for errors and warnings that are scrolled out
// of sight. Tapping it goes to the next one, and a second button goes back.
// Anything marked data-wb-problem counts, once per block.

const MARGIN = 40

function offScreenProblems(): HTMLElement[] {
  const marked = [...document.querySelectorAll<HTMLElement>('.wb-root [data-wb-problem]')]
  // The list at the bottom repeats what the blocks already say, so it only counts
  // when it is the only thing there is.
  const inline = marked.filter(el => el.dataset.wbProblem !== 'list')
  const byBlock = new Map<Element, HTMLElement>()
  for (const el of inline.length ? inline : marked) {
    const block = el.closest('[data-wb-block]') || el
    if (!byBlock.has(block)) byBlock.set(block, el)
  }
  return [...byBlock.values()].filter(el => {
    const box = el.getBoundingClientRect()
    return box.bottom < MARGIN || box.top > window.innerHeight - MARGIN
  })
}

export default function ProblemBar() {
  const [count, setCount] = useState(0)
  const [canReturn, setCanReturn] = useState(false)
  const from = useRef<number | null>(null)
  const last = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let frame = 0
    const look = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setCount(offScreenProblems().length))
    }
    const root = document.querySelector('.wb-root')
    const observer = new MutationObserver(look)
    if (root) observer.observe(root, { childList: true, subtree: true, characterData: true })
    window.addEventListener('scroll', look, true)
    window.addEventListener('resize', look)
    look()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', look, true)
      window.removeEventListener('resize', look)
    }
  }, [])

  function go() {
    const list = offScreenProblems()
    if (!list.length) return
    // The next one after the last visited, so two problems do not ping-pong.
    const next = list.find(el => last.current && (last.current.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) || list[0]
    last.current = next
    if (from.current === null) { from.current = window.scrollY; setCanReturn(true) }
    if (next instanceof HTMLDetailsElement) next.open = true
    next.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function back() {
    if (from.current !== null) window.scrollTo({ top: from.current, behavior: 'smooth' })
    from.current = null
    last.current = null
    setCanReturn(false)
  }

  if (!count && !canReturn) return null
  const button: React.CSSProperties = { padding: '8px 14px', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-sans)', borderRadius: 'var(--radius-md)', border: 'none', color: 'white', whiteSpace: 'normal' }
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(12px + env(safe-area-inset-bottom))', zIndex: 900, display: 'flex', justifyContent: 'center', gap: 8, padding: '0 12px', pointerEvents: 'none' }}>
      {count > 0 && (
        <button type="button" onClick={go} style={{ ...button, background: '#c0392b', pointerEvents: 'auto', boxShadow: '0 4px 16px rgba(0,0,0,0.35)' }}>
          {count === 1 ? '1 spot needs' : `${count} spots need`} a look. Tap here to check
        </button>
      )}
      {canReturn && (
        <button type="button" onClick={back} style={{ ...button, background: '#555', pointerEvents: 'auto', boxShadow: '0 4px 16px rgba(0,0,0,0.35)' }}>
          Back to where you were
        </button>
      )}
    </div>
  )
}
