'use client'
import { createContext, useContext, useEffect, useEffectEvent, useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import CopyButton, { CopyField, copyToClipboard } from '@/components/ui/CopyButton'
import { Copy, Check, Plus, Trash2, ChevronUp, ChevronDown, CopyPlus as CopyIcon, RotateCcw, GripVertical, CircleHelp, Power } from 'lucide-react'
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd'
import AuthForm from '@/components/auth/AuthForm'
import { CONTENT_TYPES, GAME_VERSIONS, getClassById } from '@/lib/wow-data'
import { LATEST_PATCH } from '@/lib/patches'
import { RESET_MODIFIER_LABELS, RESET_MODIFIER_GROUPS, createEmptyResetModifiers } from '@/lib/workshop/gripResetModifiers'
import { adjustContextOverridesAfterVersionDelete } from '@/lib/workshop/gripContextOverrides'
import { adjustLevelVersionsAfterVersionDelete, summarizeLevelVersions, type LevelVersion } from '@/lib/workshop/gripLevelVersions'
import { adjustSpecVersionsAfterVersionDelete, defaultVersionAfterVersionDelete, summarizeSpecVersions } from '@/lib/workshop/gripVersionNumbers'
import { pauseLength, pausePresses, type PauseLength } from '@/lib/workshop/gripPause'
import { patchForSequence } from '@/lib/workshop/patchForSequence'
import { keyLinesLength, macroLength } from '@/lib/workshop/macroLength'
import { compiledStepLengths, overLimitMessage, type StepLength } from '@/lib/workshop/compiledLength'
import { checkIfCondition } from '@/lib/workshop/conditionCheck'
import { StepNotes, StepNotesContext, useStepNotes } from './StepNotes'
import ProblemBar from './ProblemBar'
import GuideLink from './GuideLink'
import { optionsInUse } from './optionsInUse'
import { LOSE_WORK, blockHasContent, fingerprint, hasTypedStep, leavesBuilder, okToDelete } from './unsaved'

// ─── Types ───────────────────────────────────────────────────────────────────

type StepFunction = 'Sequential' | 'Priority' | 'ReversePriority' | 'Random'

interface BuilderAction {
  id: string
  type: 'action' | 'loop' | 'pause' | 'if' | 'embed'
  macro?: string
  spellIds?: Record<string, number[]>
  disabled?: boolean
  interval?: number
  name?: string
  label?: string
  children?: BuilderAction[]
  repeat?: number
  stepFunction?: StepFunction
  // How long a pause waits: one of the three.
  clicks?: number
  ms?: number
  gcd?: number
  // The mark of a pause, a step with Every or a loop that came from a GSE string. One made here has none.
  legacyOrder?: boolean
  sequence?: string
  variable?: string
  then?: BuilderAction[]
  else?: BuilderAction[]
}

interface GripResetModifiers {
  [key: string]: boolean
}

interface BuilderVersion {
  id: string
  name: string
  stepFunction: StepFunction
  keyPress: string
  keyRelease: string
  resetOnCombat: boolean
  resetOnTarget: boolean
  resetOnGear: boolean
  resetOnSpec: boolean
  resetTimer: number
  repeatCount: number
  resetModifiers: GripResetModifiers | null
  useSpellIds: boolean
  actions: BuilderAction[]
}

interface BuilderSequence {
  id: string
  name: string
  description: string
  help: string
  comments: string
  changelog: string
  talentString: string
  talentBuild: string
  url: string
  contentTypes: string[]
  contextOverrides: Record<string, number>
  levelVersions?: LevelVersion[]
  specVersions?: Record<string, number>
  classId: number
  specId: number | null
  defaultVersion: number
  // The sequence's own patch, kept by an import when a collection mixes clients.
  wowPatch?: string
  versions: BuilderVersion[]
}

interface GripVariable {
  id: string
  name: string
  description: string
  type: 'text' | 'function'
  value: string
  function: string
}

interface StandaloneMacro {
  id: string
  name: string
  macro: string
}

interface BuilderModel {
  exportMeta: {
    collectionName: string
    author: string
    description: string
    originalAuthor?: string
    originalAuthorRealm?: string
    authorLocked?: boolean
    privacyMode?: string
    // Set on a sequence started here, never on an import, so the server may
    // put the signed-in user's name on it.
    signAsMe?: boolean
    wowPatch?: string
    talentString?: string
    pseudonym?: string
    exporterName?: string
    exporterRealm?: string
    region?: string
  }
  variables: GripVariable[]
  standaloneMacros: StandaloneMacro[]
  sequences: BuilderSequence[]
}

interface Suggestion {
  kind: 'command' | 'spell' | 'conditional' | 'hint'
  label: string
  detail?: string
  insert: string
  replaceStart?: number
  replaceEnd?: number
  keepOpen?: boolean
}

interface DebugWarning {
  path: string
  message: string
  type: 'error' | 'warn'
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STEP_FUNCTIONS: StepFunction[] = ['Sequential', 'Priority', 'ReversePriority', 'Random']
const STEP_FUNCTION_HELP: Record<StepFunction, string> = {
  Sequential: 'one step per key press, top to bottom, then back to the top.',
  Priority: 'plays step 1, then 1 2, then 1 2 3 and so on, so the top steps come up most.',
  ReversePriority: 'like Priority turned upside down, so the bottom steps come up most.',
  Random: 'picks any step on each key press.',
}
// A marked loop with one of these plays in another order than one made here.
const MARKED_LOOP_HELP: Partial<Record<StepFunction, string>> = {
  ReversePriority: 'Repeats the steps inside it as many times as you set. ReversePriority: plays step 1, then 2 1, then 3 2 1 and so on, so the top steps come up most. This loop comes from a GSE string and keeps the order it had there.',
  Random: 'Random: plays the steps inside it once, in one mixed order that stays the same, whatever number of times you set. This loop comes from a GSE string and keeps the order it had there.',
}
const StepLengthContext = createContext<Map<string, StepLength>>(new Map())
// True inside a loop or If that is switched off. Nothing in there plays, whatever its own switch says.
const InsideOffContext = createContext(false)
const CLASS_OPTIONS = [
  [0, 'Any / unknown'], [1, 'Warrior'], [2, 'Paladin'], [3, 'Hunter'], [4, 'Rogue'],
  [5, 'Priest'], [6, 'Death Knight'], [7, 'Shaman'], [8, 'Mage'], [9, 'Warlock'],
  [10, 'Monk'], [11, 'Druid'], [12, 'Demon Hunter'], [13, 'Evoker'],
] as [number, string][]

const MACRO_COMMANDS = [
  { key: '/cast', label: 'Cast spell or ability', detail: 'Most common macro command' },
  { key: '/castsequence', label: 'Cast sequence', detail: 'Rotate through listed spells' },
  { key: '/use', label: 'Use item or slot', detail: 'Items, trinkets, or slots 0-19' },
  { key: '/targetenemy', label: 'Target nearest enemy', detail: 'Use with [noharm][dead]' },
  { key: '/petattack', label: 'Send pet to attack', detail: 'Pet command' },
  { key: '/stopcasting', label: 'Stop current cast', detail: 'Interrupt self' },
  { key: '/cancelaura', label: 'Cancel aura/buff', detail: '/cancelaura BuffName' },
  { key: '/startattack', label: 'Start auto attack', detail: 'Begins auto-attack' },
]

const CONDITIONALS = [
  { key: 'mod:shift', label: 'Shift held' }, { key: 'mod:alt', label: 'Alt held' },
  { key: 'mod:ctrl', label: 'Ctrl held' }, { key: 'nomod', label: 'No modifier' },
  { key: 'combat', label: 'In combat' }, { key: 'nocombat', label: 'Out of combat' },
  { key: 'exists', label: 'Target exists' }, { key: 'harm', label: 'Hostile target' },
  { key: 'noharm', label: 'Not hostile' }, { key: 'help', label: 'Friendly target' },
  { key: 'dead', label: 'Target dead' }, { key: 'nodead', label: 'Target alive' },
  { key: '@mouseover', label: 'Mouseover unit' }, { key: '@focus', label: 'Focus target' },
  { key: '@player', label: 'Yourself' }, { key: '@pet', label: 'Your pet' },
  { key: 'nopet', label: 'No pet active' }, { key: 'mounted', label: 'Mounted' },
  { key: 'flying', label: 'Flying' }, { key: 'channeling', label: 'Channeling' },
  { key: 'spec:1', label: 'Primary spec' }, { key: 'spec:2', label: 'Secondary spec' },
  { key: 'stealth', label: 'In stealth' }, { key: 'form:1', label: 'Shapeshift form 1' },
  { key: 'group', label: 'In group' },
]

const BLOCK_COLORS = {
  action: { border: '#2d7a4a', header: 'rgba(45,122,74,0.12)', badge: '#2d7a4a' },
  loop: { border: '#0891b2', header: 'rgba(8,145,178,0.12)', badge: '#0891b2' },
  pause: { border: '#7c5cbf', header: 'rgba(124,92,191,0.12)', badge: '#7c5cbf' },
  if: { border: '#e67e22', header: 'rgba(230,126,34,0.12)', badge: '#e67e22' },
  embed: { border: '#2980b9', header: 'rgba(41,128,185,0.12)', badge: '#2980b9' },
}

let _nodeId = 1
let _seqId = 1
let _verId = 1
let _varId = 1
let _macroId = 1

// An import numbers its own ids from 1, so the ids made here carry a letter. Without it a
// clone in an imported sequence could get the id of another block.
function nid() { return `n${_nodeId++}` }
function sid() { return `n${_seqId++}` }
function vid() { return `n${_verId++}` }
function varid() { return `n${_varId++}` }
function macroid() { return `n${_macroId++}` }

function deepCloneAction(action: BuilderAction): BuilderAction {
  const cloned = { ...action, id: nid() }
  if (cloned.children) cloned.children = cloned.children.map(deepCloneAction)
  if (cloned.then) cloned.then = cloned.then.map(deepCloneAction)
  if (cloned.else) cloned.else = cloned.else.map(deepCloneAction)
  return cloned
}

function defaultVersion(): BuilderVersion {
  return {
    id: vid(), name: 'Default', stepFunction: 'Sequential',
    keyPress: '/targetenemy [noharm][dead]', keyRelease: '',
    resetOnCombat: false, resetOnTarget: false, resetOnGear: false, resetOnSpec: false,
    resetTimer: 0, repeatCount: 1, resetModifiers: null, useSpellIds: false, actions: [],
  }
}

function defaultSequence(): BuilderSequence {
  return {
    id: sid(), name: 'NEW_SEQUENCE', description: '', help: '',
    comments: '', changelog: '', talentString: '', talentBuild: '', url: '',
    contentTypes: [], contextOverrides: {},
    classId: 0, specId: null, defaultVersion: 1, versions: [defaultVersion()],
  }
}

function defaultModel(): BuilderModel {
  return { exportMeta: { signAsMe: true, collectionName: '', author: '', description: '', wowPatch: LATEST_PATCH, talentString: '' }, variables: [], standaloneMacros: [], sequences: [defaultSequence()] }
}

// ─── Character count helpers ──────────────────────────────────────────────────

function countCharsInAction(action: BuilderAction): number {
  if (action.type === 'action') return (action.macro || '').length
  if (action.type === 'loop') return (action.children || []).reduce((sum, c) => sum + countCharsInAction(c), 0)
  if (action.type === 'if') return [...(action.then || []), ...(action.else || [])].reduce((sum, c) => sum + countCharsInAction(c), 0)
  return 0
}

function getDebugWarnings(model: BuilderModel): DebugWarning[] {
  const warnings: DebugWarning[] = []
  for (const seq of model.sequences) {
    for (let vi = 0; vi < seq.versions.length; vi++) {
      const ver = seq.versions[vi]
      const keyTotal = keyLinesLength(ver.keyPress || '', ver.keyRelease || '')
      const vLabel = seq.versions.length > 1 ? `${seq.name} · ${ver.name || `Version ${vi + 1}`}` : seq.name
      // Named the way the blocks are labelled on screen, at any depth.
      const lengths = compiledStepLengths(ver.actions)
      const check = (list: BuilderAction[], inside: string) => {
        const seen: Record<string, number> = {}
        for (const action of list) {
          seen[action.type] = (seen[action.type] || 0) + 1
          if (action.disabled) continue
          const name = `${action.type === 'action' ? 'Step' : action.type === 'loop' ? 'Loop' : 'If'} ${seen[action.type]}`
          if (action.type === 'action') {
            const message = overLimitMessage(lengths.get(action.id)?.length ?? macroLength(action.macro || ''), keyTotal)
            if (message) warnings.push({ path: `${vLabel} · ${inside}${name}`, message, type: 'error' })
          }
          if (action.type === 'loop') check(action.children || [], `${inside}${name} · `)
          if (action.type === 'if') {
            check(action.then || [], `${inside}${name} · Then · `)
            check(action.else || [], `${inside}${name} · Else · `)
          }
        }
      }
      check(ver.actions, '')
    }
  }
  return warnings
}

// ─── Autocomplete ─────────────────────────────────────────────────────────────

function getLineStart(text: string, cursorPos: number): number {
  return text.slice(0, cursorPos).lastIndexOf('\n') + 1
}

function stripConditionals(text: string): string {
  return text.replace(/^(\s*\[[^\]]*\]\s*)+/, '').trim()
}

function getContext(text: string, cursorPos: number) {
  const before = text.slice(0, cursorPos)
  const lineStart = getLineStart(text, cursorPos)
  const line = before.slice(lineStart)
  const semiIdx = line.lastIndexOf(';')
  const segmentLocalStart = semiIdx >= 0 ? semiIdx + 1 : 0
  const segmentStart = lineStart + segmentLocalStart
  const segment = before.slice(segmentStart)
  const leading = segment.match(/^\s*/)?.[0] || ''
  const trimmed = segment.slice(leading.length)
  const cmdMatch = trimmed.match(/^(\/(?:castsequence|cast|use))\b/i)
  const lineCmd = line.split(';')[0]?.trim().match(/^(\/(?:castsequence|cast|use))\b/i)?.[1]?.toLowerCase() || null
  const command = cmdMatch ? cmdMatch[1].toLowerCase() : (segmentLocalStart > 0 ? lineCmd : null)
  const afterCommand = cmdMatch ? trimmed.slice(cmdMatch[0].length) : trimmed
  return { lineStart, segmentStart, segment, trimmed, command, afterCommand, cursorPos, continued: segmentLocalStart > 0 }
}

function isCastCommand(cmd: string | null): boolean {
  return ['/cast', '/castsequence', '/use'].includes(String(cmd || '').toLowerCase())
}

interface AutocompleteQuery {
  mode: 'command' | 'spell' | 'conditional' | 'conditional-inner'
  query: string
  replaceStart: number
  replaceEnd: number
}

function getAutocompleteQuery(text: string, cursorPos: number): AutocompleteQuery | null {
  const before = text.slice(0, cursorPos)
  const lineStart = getLineStart(text, cursorPos)
  const line = before.slice(lineStart)
  const segmentLocalStart = Math.max(0, line.lastIndexOf(';') + 1)
  const segment = line.slice(segmentLocalStart)
  const leading = segment.match(/^\s*/)?.[0] || ''
  const cmdPart = segment.slice(leading.length)
  const replaceBase = lineStart + segmentLocalStart + leading.length

  // Command suggestion: starts with / and no spaces yet
  if (cmdPart.startsWith('/') && !/[\s[\];]/.test(cmdPart.slice(1))) {
    return { mode: 'command', query: cmdPart, replaceStart: replaceBase, replaceEnd: cursorPos }
  }

  // Inside an open bracket — conditional inner suggestion
  const bracketMatch = before.match(/\[([^\]]*)$/)
  if (bracketMatch) {
    const inner = bracketMatch[1]
    const bracketStart = before.lastIndexOf('[')
    const lastComma = inner.lastIndexOf(',')
    const tokenStart = bracketStart + 1 + (lastComma >= 0 ? lastComma + 1 : 0)
    const token = before.slice(tokenStart).trimStart()
    return { mode: 'conditional-inner', query: token, replaceStart: tokenStart, replaceEnd: cursorPos }
  }

  const ctx = getContext(text, cursorPos)
  if (!ctx.command || !isCastCommand(ctx.command)) return null

  const afterCmd = ctx.afterCommand

  // After command with only whitespace — offer conditional or spell
  if (/^\s*$/.test(afterCmd)) {
    return { mode: 'conditional', query: '', replaceStart: cursorPos, replaceEnd: cursorPos }
  }

  // After conditionals only (e.g. "[mod:shift] ") — offer spell name
  const conditionalsOnly = /^(\s*\[[^\]]*\]\s*)+$/.test(afterCmd)
  if (conditionalsOnly) {
    return { mode: 'conditional', query: '', replaceStart: cursorPos, replaceEnd: cursorPos }
  }

  // Spell name being typed after conditionals
  const spellPart = stripConditionals(afterCmd)
  if (spellPart.length >= 2) {
    const spellStart = cursorPos - spellPart.length
    return { mode: 'spell', query: spellPart, replaceStart: spellStart, replaceEnd: cursorPos }
  }

  // Single char of spell started — still offer spell suggestions
  if (spellPart.length === 1) {
    const spellStart = cursorPos - spellPart.length
    return { mode: 'spell', query: spellPart, replaceStart: spellStart, replaceEnd: cursorPos }
  }

  return null
}

// The same rule EMS uses: client 1.60 and up is WoW Forever.
const FOREVER_PATCH = '1.60.1'
function isForeverPatch(patch?: string): boolean {
  const match = String(patch || '').trim().match(/^1\.(\d+)/)
  return Boolean(match && Number(match[1]) >= 60)
}

// The patch that picks the spell catalog: the model's for the whole page, and
// around the active sequence's VersionPanel that sequence's own patch, else the
// model's (patchForSequence).
const PatchContext = createContext('')

// On for the step blocks while Use Spell IDs is ticked, so a suggestion puts in
// the number of the exact spell picked instead of its name.
const SpellIdsContext = createContext(false)

// The word is already one of the offers and no other offer continues it.
function finished(typed: string, offers: string[]): boolean {
  if (!typed) return false
  const lower = offers.map(o => o.toLowerCase())
  return lower.includes(typed) && !lower.some(o => o !== typed && o.startsWith(typed))
}

function useMacroAutocomplete(classId: number) {
  const useIds = useContext(SpellIdsContext)
  const useIdsRef = useRef(useIds)
  useEffect(() => { useIdsRef.current = useIds }, [useIds])
  const patch = useContext(PatchContext)
  const patchRef = useRef(patch)
  useEffect(() => { patchRef.current = patch }, [patch])
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [query, setQuery] = useState<AutocompleteQuery | null>(null)
  const fetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const classIdRef = useRef(classId)
  useEffect(() => { classIdRef.current = classId }, [classId])

  // Bumped by every keystroke and every close, so a spell search that answers
  // late cannot reopen the list over the notes.
  const latest = useRef(0)

  const close = useCallback(() => {
    latest.current += 1
    if (fetchTimer.current) clearTimeout(fetchTimer.current)
    setSuggestions([]); setActiveIndex(0); setQuery(null)
  }, [])

  const fetchSuggestions = useCallback(async (q: AutocompleteQuery) => {
    if (q.mode === 'command') {
      const lower = q.query.toLowerCase()
      setSuggestions(MACRO_COMMANDS.filter(c => c.key.startsWith(lower)).map(c => ({ kind: 'command' as const, label: c.key, detail: c.label, insert: c.key + ' ', replaceStart: q.replaceStart, replaceEnd: q.replaceEnd })))
      setActiveIndex(0); return
    }
    if (q.mode === 'conditional' || q.mode === 'conditional-inner') {
      const lower = q.query.toLowerCase()
      const matches = CONDITIONALS.filter(c => !lower || c.key.toLowerCase().startsWith(lower) || c.label.toLowerCase().includes(lower))
      // Typed in full and nothing longer to offer: get out of the way.
      if (finished(lower, matches.map(c => c.key))) { setSuggestions([]); return }
      setSuggestions(matches.slice(0, 12).map(c => ({ kind: 'conditional' as const, label: q.mode === 'conditional-inner' ? c.key : `[${c.key}]`, detail: c.label, insert: q.mode === 'conditional-inner' ? c.key : `[${c.key}] `, replaceStart: q.replaceStart, replaceEnd: q.replaceEnd })))
      setActiveIndex(0); return
    }
    if (q.mode === 'spell' && q.query.length >= 2) {
      try {
        const params = new URLSearchParams({ q: q.query, classId: String(classIdRef.current), limit: '12', patch: patchRef.current })
        const asked = latest.current
        const res = await fetch(`/api/workshop/spells?${params}`)
        const data = await res.json()
        if (asked !== latest.current) return
        if (finished(q.query.toLowerCase(), (data.results || []).map((s: { name: string }) => s.name))) { setSuggestions([]); return }
        setSuggestions((data.results || []).map((spell: { id: number; name: string }) => ({ kind: 'spell' as const, label: spell.name, detail: `ID: ${spell.id}`, insert: useIdsRef.current ? String(spell.id) : spell.name, replaceStart: q.replaceStart, replaceEnd: q.replaceEnd })))
        setActiveIndex(0)
      } catch { setSuggestions([]) }
      return
    }
    setSuggestions([])
  }, [])

  const onTextareaChange = useCallback((text: string, cursorPos: number) => {
    latest.current += 1
    if (fetchTimer.current) clearTimeout(fetchTimer.current)
    const q = getAutocompleteQuery(text, cursorPos)
    if (!q) { close(); return }
    setQuery(q)
    fetchTimer.current = setTimeout(() => fetchSuggestions(q), q.mode === 'spell' ? 200 : 0)
  }, [close, fetchSuggestions])

  const applySuggestion = useCallback((suggestion: Suggestion, textarea: HTMLTextAreaElement, onChange: (v: string) => void) => {
    const q = query
    if (!q) return
    const start = suggestion.replaceStart ?? q.replaceStart
    const end = suggestion.replaceEnd ?? q.replaceEnd
    const value = textarea.value
    const newValue = value.slice(0, start) + suggestion.insert + value.slice(end)
    const newCursor = start + suggestion.insert.length
    textarea.value = newValue
    textarea.setSelectionRange(newCursor, newCursor)
    onChange(newValue)
    if (!suggestion.keepOpen) close()
    else {
      const updatedQ = getAutocompleteQuery(newValue, newCursor)
      if (updatedQ) { setQuery(updatedQ); fetchSuggestions(updatedQ) } else close()
    }
  }, [query, close, fetchSuggestions])

  return { suggestions, activeIndex, setActiveIndex, close, onTextareaChange, applySuggestion }
}

function AutocompleteDropdown({ suggestions, activeIndex, onSelect, onSetActive }: {
  suggestions: Suggestion[]; activeIndex: number; onSelect: (s: Suggestion) => void; onSetActive: (i: number) => void
}) {
  if (!suggestions.length) return null
  const colors: Record<string, string> = { command: '#2980b9', spell: 'var(--accent)', conditional: '#7c5cbf' }
  return (
    <div style={{ position: 'absolute', zIndex: 1000, minWidth: 280, maxWidth: 380, background: 'var(--bg-secondary)', border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)', boxShadow: '0 4px 16px rgba(0,0,0,0.3)', overflow: 'hidden', top: '100%', left: 0, marginTop: 2 }}>
      {suggestions.map((s, i) => (
        <div key={i} onMouseDown={e => { e.preventDefault(); onSelect(s) }} onMouseEnter={() => onSetActive(i)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: i === activeIndex ? 'var(--bg-tertiary)' : 'transparent', cursor: 'pointer', borderBottom: i < suggestions.length - 1 ? '0.5px solid var(--border)' : undefined }}>
          <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, padding: '1px 5px', borderRadius: 'var(--radius-sm)', background: colors[s.kind] || 'var(--text-muted)', color: 'white', flexShrink: 0, textTransform: 'uppercase' }}>{s.kind}</span>
          <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', flex: 1 }}>{s.label}</span>
          {s.detail && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', flexShrink: 0 }}>{s.detail}</span>}
        </div>
      ))}
    </div>
  )
}

function MacroTextarea({ value, onChange, placeholder, rows, classId, style }: {
  value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; classId: number; style?: React.CSSProperties
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { suggestions, activeIndex, setActiveIndex, close, onTextareaChange, applySuggestion } = useMacroAutocomplete(classId)

  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    onChange(e.target.value)
    onTextareaChange(e.target.value, e.target.selectionStart)
  }
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!suggestions.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex(i => Math.min(i + 1, suggestions.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); if (textareaRef.current) applySuggestion(suggestions[activeIndex], textareaRef.current, onChange) }
    else if (e.key === 'Escape') close()
  }

  return (
    <div style={{ position: 'relative' }}>
      <textarea ref={textareaRef} value={value} onChange={handleInput} onKeyDown={handleKeyDown} onClick={e => onTextareaChange((e.target as HTMLTextAreaElement).value, (e.target as HTMLTextAreaElement).selectionStart)} onBlur={() => setTimeout(close, 150)} placeholder={placeholder} rows={rows || 3} spellCheck={false} style={{ ...style, paddingRight: 40 }} />
      <CopyButton text={value} label="Copy macro text" style={{ position: 'absolute', top: 6, right: 6 }} />
      <AutocompleteDropdown suggestions={suggestions} activeIndex={activeIndex} onSelect={s => { if (textareaRef.current) applySuggestion(s, textareaRef.current, onChange) }} onSetActive={setActiveIndex} />
    </div>
  )
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const S = {
  badge: (color: string): React.CSSProperties => ({ fontSize: 'var(--text-xs)', fontWeight: 700, padding: '2px 6px', borderRadius: 'var(--radius-sm)', background: color, color: 'white', letterSpacing: '0.04em', flexShrink: 0 }),
  blockContainer: (type: keyof typeof BLOCK_COLORS): React.CSSProperties => ({ border: `0.5px solid ${BLOCK_COLORS[type].border}`, borderRadius: 'var(--radius-md)', overflow: 'visible', marginBottom: 4 }),
  blockHeader: (type: keyof typeof BLOCK_COLORS): React.CSSProperties => ({ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', background: BLOCK_COLORS[type].header, borderBottom: `0.5px solid ${BLOCK_COLORS[type].border}`, flexWrap: 'wrap' as const, borderRadius: 'var(--radius-md) var(--radius-md) 0 0' }),
  iconBtn: (danger = false): React.CSSProperties => ({ background: 'none', border: 'none', cursor: 'pointer', padding: '5px', color: danger ? '#c0392b' : 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-sm)', minWidth: 24, minHeight: 24 }),
  textarea: (): React.CSSProperties => ({ width: '100%', padding: '8px 10px', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', resize: 'vertical' as const, minHeight: 72 }),
  input: (): React.CSSProperties => ({ padding: '5px 8px', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)' }),
  select: (): React.CSSProperties => ({ padding: '5px 8px', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-sans)', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)' }),
  label: (): React.CSSProperties => ({ fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }),
  btn: (primary = false): React.CSSProperties => ({ padding: '6px 14px', fontSize: 'var(--text-xs)', fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font-sans)', borderRadius: 'var(--radius-md)', border: primary ? 'none' : '0.5px solid var(--border)', background: primary ? 'var(--accent)' : 'var(--bg-tertiary)', color: primary ? 'white' : 'var(--text-secondary)' }),
}

// ─── Block action buttons ─────────────────────────────────────────────────────

// A block that is off is dimmed once, by the outermost block that is switched off.
function useBlockOff(action: BuilderAction) {
  const inside = useContext(InsideOffContext)
  return { off: inside || Boolean(action.disabled), dim: action.disabled && !inside ? 'wb-off' : undefined }
}

function OffBadge() {
  return <span className="wb-badge" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, padding: '1px 6px', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--border-strong)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', flexShrink: 0 }}>Off</span>
}

function BlockControls({ action, onUpdate, onMoveUp, onMoveDown, onClone, onDelete, dragHandleProps }: {
  action: BuilderAction; onUpdate: (u: BuilderAction) => void
  onMoveUp: () => void; onMoveDown: () => void; onClone: () => void; onDelete: () => void
  dragHandleProps?: Record<string, unknown>
}) {
  return (
    <div className="wb-ctl" style={{ display: 'flex', gap: 2, marginLeft: 'auto', alignItems: 'center' }}>
      {dragHandleProps && (
        <div {...dragHandleProps} style={{ cursor: 'grab', padding: '5px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: 24, minHeight: 24 }} title="Drag to reorder">
          <GripVertical size={16} />
        </div>
      )}
      <button onClick={() => onUpdate({ ...action, disabled: action.disabled ? undefined : true })} aria-label="Block on" aria-pressed={!action.disabled} style={S.iconBtn()} title={action.disabled ? 'Switch on' : 'Switch off'}><Power size={15} /></button>
      <button onClick={onMoveUp} style={S.iconBtn()} title="Move up"><ChevronUp size={16} /></button>
      <button onClick={onMoveDown} style={S.iconBtn()} title="Move down"><ChevronDown size={16} /></button>
      <button onClick={onClone} style={S.iconBtn()} title="Clone"><CopyIcon size={15} /></button>
      <button onClick={onDelete} style={S.iconBtn(true)} title="Delete"><Trash2 size={16} /></button>
    </div>
  )
}

// ─── Block Components ─────────────────────────────────────────────────────────

function ActionBlock({ action, onUpdate, onDelete, onMoveUp, onMoveDown, onClone, classId, keyPressLen, dragHandleProps, blockIndex }: {
  action: BuilderAction; onUpdate: (u: BuilderAction) => void
  onDelete: () => void; onMoveUp: () => void; onMoveDown: () => void; onClone: () => void
  classId: number; keyPressLen: number; dragHandleProps?: Record<string, unknown>; blockIndex?: number
}) {
  const stepLen = macroLength(action.macro || '')
  const compiled = useContext(StepLengthContext).get(action.id)
  const conditionLen = compiled ? compiled.length - stepLen : 0
  const total = stepLen + conditionLen + keyPressLen
  const { off, dim } = useBlockOff(action)
  const overMessage = off ? null : overLimitMessage(stepLen + conditionLen, keyPressLen)
  const overLimit = overMessage !== null
  const nearLimit = !off && total > 200

  return (
    <div data-wb-block className={dim} style={S.blockContainer('action')}>
      <div className="wb-bh" style={S.blockHeader('action')}>
        <span className="wb-badge" style={S.badge(BLOCK_COLORS.action.badge)}>{blockIndex !== undefined ? `Step ${blockIndex + 1}` : 'Step'}</span>
        {action.disabled && <OffBadge />}
        <input placeholder="Name (optional)" value={action.name || ''} onChange={e => onUpdate({ ...action, name: e.target.value })} style={{ ...S.input(), width: 110, fontSize: 'var(--text-xs)' }} />
        <input placeholder="Label" value={action.label || ''} onChange={e => onUpdate({ ...action, label: e.target.value })} style={{ ...S.input(), width: 80, fontSize: 'var(--text-xs)' }} />
        <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={Boolean(action.interval)} onChange={e => onUpdate({ ...action, interval: e.target.checked ? 2 : undefined })} style={{ margin: 0 }} />
          Every
        </label>
        {action.interval !== undefined && <>
          <input type="number" min={1} max={50} value={action.interval} onChange={e => onUpdate({ ...action, interval: Math.min(50, Math.max(1, Number(e.target.value))) })} style={{ ...S.input(), width: 42 }} />
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>steps</span>
        </>}
        <BlockControls action={action} onUpdate={onUpdate} onMoveUp={onMoveUp} onMoveDown={onMoveDown} onClone={onClone} onDelete={onDelete} dragHandleProps={dragHandleProps} />
      </div>
      <div style={{ padding: '8px 10px' }}>
        <MacroTextarea value={action.macro || ''} onChange={v => onUpdate({ ...action, macro: v })} placeholder="/cast Spell Name" rows={3} classId={classId} style={{ ...S.textarea(), minHeight: 56, borderColor: overLimit ? '#c0392b' : undefined }} />
        <div style={{ fontSize: 'var(--text-xs)', color: overLimit ? '#c0392b' : nearLimit ? '#c8960c' : 'var(--text-muted)', textAlign: 'right', marginTop: 4, lineHeight: 1.4 }}>
          {off ? 'Off right now, so its characters count for nothing.' : <>{total} / 255 characters · {stepLen} from step{compiled?.joined ? ` · ${conditionLen} from the If joining Then and Else into one line` : conditionLen > 0 ? ` · ${conditionLen} from the If condition` : ''}{keyPressLen > 0 ? ` · ${keyPressLen} from Key Press and Release` : ''}</>}
        </div>
        {overMessage && <div data-wb-problem style={{ fontSize: 'var(--text-xs)', color: '#c0392b', marginTop: 4, lineHeight: 1.4 }}>{overMessage} <GuideLink to="building-sequences#the-keypress-field-and-what-it-is-for">The 255 limit in the guide</GuideLink></div>}
        {!off && <StepNotes id={action.id} text={action.macro || ''} />}
      </div>
    </div>
  )
}

function PauseBlock({ action, onUpdate, onDelete, onMoveUp, onMoveDown, onClone, dragHandleProps, blockIndex }: {
  action: BuilderAction; onUpdate: (u: BuilderAction) => void
  onDelete: () => void; onMoveUp: () => void; onMoveDown: () => void; onClone: () => void
  dragHandleProps?: Record<string, unknown>; blockIndex?: number
}) {
  const length = pauseLength({ ...action })
  const unit = length.gcd !== undefined ? 'gcd' : length.ms !== undefined ? 'ms' : 'clicks'
  const setLength = (next: PauseLength) => onUpdate({ ...action, clicks: undefined, ms: undefined, gcd: undefined, ...next })
  const { off, dim } = useBlockOff(action)
  return (
    <div className={dim} style={S.blockContainer('pause')}>
      <div className="wb-bh" style={S.blockHeader('pause')}>
        <span className="wb-badge" style={S.badge(BLOCK_COLORS.pause.badge)}>{blockIndex !== undefined ? `Pause ${blockIndex + 1}` : 'Pause'}</span>
        {action.disabled && <OffBadge />}
        <input aria-label="Pause length" type="number" min={1} max={unit === 'ms' ? 99999 : 20} step="any" value={length[unit] ?? 1} onChange={e => setLength({ [unit]: Math.max(1, Number(e.target.value)) })} style={{ ...S.input(), width: unit === 'ms' ? 72 : 48 }} />
        <select aria-label="Pause unit" value={unit} onChange={e => setLength(e.target.value === 'ms' ? { ms: 250 } : e.target.value === 'gcd' ? { gcd: 1 } : { clicks: 1 })} style={{ ...S.select(), fontSize: 'var(--text-xs)' }}>
          <option value="clicks">presses</option>
          <option value="ms">milliseconds</option>
          <option value="gcd">global cooldowns</option>
        </select>
        <BlockControls action={action} onUpdate={onUpdate} onMoveUp={onMoveUp} onMoveDown={onMoveDown} onClone={onClone} onDelete={onDelete} dragHandleProps={dragHandleProps} />
      </div>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '6px 10px' }}>{off ? 'Off right now, so it waits for nothing.' : unit === 'clicks' ? 'Waits, doing nothing, for this many key presses.' : `Waits, doing nothing, for this long. GRIP-EMS counts it in presses from your click rate${unit === 'gcd' ? ' and haste' : ''}: ${pausePresses({ ...action })} at 250 ms${unit === 'gcd' ? ' without haste' : ''}.`}</div>
    </div>
  )
}

function EmbedBlock({ action, onUpdate, onDelete, onMoveUp, onMoveDown, onClone, dragHandleProps, blockIndex }: {
  action: BuilderAction; onUpdate: (u: BuilderAction) => void
  onDelete: () => void; onMoveUp: () => void; onMoveDown: () => void; onClone: () => void
  dragHandleProps?: Record<string, unknown>; blockIndex?: number
}) {
  const { dim } = useBlockOff(action)
  return (
    <div className={dim} style={S.blockContainer('embed')}>
      <div className="wb-bh" style={S.blockHeader('embed')}>
        <span className="wb-badge" style={S.badge(BLOCK_COLORS.embed.badge)}>{blockIndex !== undefined ? `Embed ${blockIndex + 1}` : 'Embed'}</span>
        {action.disabled && <OffBadge />}
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>(plays another sequence)</span>
        <input placeholder="Sequence name" value={action.sequence || ''} onChange={e => onUpdate({ ...action, sequence: e.target.value })} style={{ ...S.input(), flex: 1, minWidth: 120 }} />
        <BlockControls action={action} onUpdate={onUpdate} onMoveUp={onMoveUp} onMoveDown={onMoveDown} onClone={onClone} onDelete={onDelete} dragHandleProps={dragHandleProps} />
      </div>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '6px 10px' }}>Plays another of your sequences at this spot. Type its name exactly.</div>
    </div>
  )
}

function LoopBlock({ action, onUpdate, onDelete, onMoveUp, onMoveDown, onClone, depth, classId, keyPressLen, droppableId = 'root', dragHandleProps, blockIndex }: {
  action: BuilderAction; onUpdate: (u: BuilderAction) => void
  onDelete: () => void; onMoveUp: () => void; onMoveDown: () => void; onClone: () => void
  depth: number; classId: number; keyPressLen: number; droppableId?: string; dragHandleProps?: Record<string, unknown>; blockIndex?: number
}) {
  function updateChild(i: number, u: BuilderAction) { const c = [...(action.children || [])]; c[i] = u; onUpdate({ ...action, children: c }) }
  function deleteChild(i: number) { if (okToDelete(blockHasContent((action.children || [])[i]), 'this block')) onUpdate({ ...action, children: (action.children || []).filter((_, j) => j !== i) }) }
  function moveChild(i: number, dir: -1 | 1) { const c = [...(action.children || [])]; const t = i + dir; if (t < 0 || t >= c.length) return; [c[i], c[t]] = [c[t], c[i]]; onUpdate({ ...action, children: c }) }
  function cloneChild(i: number) { const c = [...(action.children || [])]; c.splice(i + 1, 0, deepCloneAction(c[i])); onUpdate({ ...action, children: c }) }
  function addChild(type: BuilderAction['type']) {
    const child: BuilderAction = type === 'action' ? { id: nid(), type: 'action', macro: '' } : type === 'pause' ? { id: nid(), type: 'pause', clicks: 1 } : type === 'embed' ? { id: nid(), type: 'embed', sequence: '' } : type === 'loop' ? { id: nid(), type: 'loop', stepFunction: 'Sequential', repeat: 1, children: [] } : { id: nid(), type: 'if', variable: '', then: [], else: [] }
    onUpdate({ ...action, children: [...(action.children || []), child] })
  }
  const { off, dim } = useBlockOff(action)
  const stepFunction = action.stepFunction || 'Sequential'
  const help = (action.legacyOrder && MARKED_LOOP_HELP[stepFunction])
    || `Repeats the steps inside it as many times as you set. ${stepFunction}: ${STEP_FUNCTION_HELP[stepFunction]}`
  return (
    <div className={dim} style={S.blockContainer('loop')}>
      <div className="wb-bh" style={S.blockHeader('loop')}>
        <span className="wb-badge" style={S.badge(BLOCK_COLORS.loop.badge)}>{blockIndex !== undefined ? `Loop ${blockIndex + 1}` : 'Loop'}</span>
        {action.disabled && <OffBadge />}
        <input placeholder="Name" value={action.name || ''} onChange={e => onUpdate({ ...action, name: e.target.value })} style={{ ...S.input(), width: 100, fontSize: 'var(--text-xs)' }} />
        <input placeholder="Label" value={action.label || ''} onChange={e => onUpdate({ ...action, label: e.target.value })} style={{ ...S.input(), width: 80, fontSize: 'var(--text-xs)' }} />
        <select value={action.stepFunction || 'Sequential'} onChange={e => onUpdate({ ...action, stepFunction: e.target.value as StepFunction })} style={{ ...S.select(), fontSize: 'var(--text-xs)' }}>
          {STEP_FUNCTIONS.map(sf => <option key={sf} value={sf}>{sf}</option>)}
        </select>
        <input type="number" min={1} max={50} value={action.repeat ?? 1} onChange={e => onUpdate({ ...action, repeat: Math.min(50, Math.max(1, Number(e.target.value))) })} style={{ ...S.input(), width: 42 }} />
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>times</span>
        <BlockControls action={action} onUpdate={onUpdate} onMoveUp={onMoveUp} onMoveDown={onMoveDown} onClone={onClone} onDelete={onDelete} dragHandleProps={dragHandleProps} />
      </div>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '6px 10px 0' }}>{help}</div>
      <div style={{ padding: '8px 10px' }}>
        <InsideOffContext.Provider value={off}>
          <BlockList actions={action.children || []} onUpdate={updateChild} onDelete={deleteChild} onMove={moveChild} onClone={cloneChild} depth={depth + 1} classId={classId} keyPressLen={keyPressLen} droppableId={droppableId} />
        </InsideOffContext.Provider>
        <AddBlockBar onAdd={addChild} />
      </div>
    </div>
  )
}

function IfBlock({ action, onUpdate, onDelete, onMoveUp, onMoveDown, onClone, depth, classId, keyPressLen, droppableThenId, droppableElseId, dragHandleProps, blockIndex }: {
  action: BuilderAction; onUpdate: (u: BuilderAction) => void
  onDelete: () => void; onMoveUp: () => void; onMoveDown: () => void; onClone: () => void
  depth: number; classId: number; keyPressLen: number; droppableThenId?: string; droppableElseId?: string; dragHandleProps?: Record<string, unknown>; blockIndex?: number
}) {
  function updateBranch(branch: 'then' | 'else', i: number, u: BuilderAction) { const a = [...(action[branch] || [])]; a[i] = u; onUpdate({ ...action, [branch]: a }) }
  function deleteBranch(branch: 'then' | 'else', i: number) { if (okToDelete(blockHasContent((action[branch] || [])[i]), 'this block')) onUpdate({ ...action, [branch]: (action[branch] || []).filter((_, j) => j !== i) }) }
  function moveBranch(branch: 'then' | 'else', i: number, dir: -1 | 1) { const a = [...(action[branch] || [])]; const t = i + dir; if (t < 0 || t >= a.length) return; [a[i], a[t]] = [a[t], a[i]]; onUpdate({ ...action, [branch]: a }) }
  function cloneBranch(branch: 'then' | 'else', i: number) { const a = [...(action[branch] || [])]; a.splice(i + 1, 0, deepCloneAction(a[i])); onUpdate({ ...action, [branch]: a }) }
  const { off, dim } = useBlockOff(action)
  return (
    <div data-wb-block className={dim} style={S.blockContainer('if')}>
      <div className="wb-bh" style={S.blockHeader('if')}>
        <span className="wb-badge" style={S.badge(BLOCK_COLORS.if.badge)}>{blockIndex !== undefined ? `If ${blockIndex + 1}` : 'If'}</span>
        {action.disabled && <OffBadge />}
        <input aria-label="Condition" placeholder="Condition, like combat or mod:shift" value={action.variable || ''} onChange={e => onUpdate({ ...action, variable: e.target.value })} style={{ ...S.input(), flex: 1, minWidth: 100, fontSize: 'var(--text-xs)' }} />
        <BlockControls action={action} onUpdate={onUpdate} onMoveUp={onMoveUp} onMoveDown={onMoveDown} onClone={onClone} onDelete={onDelete} dragHandleProps={dragHandleProps} />
      </div>
      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '6px 10px 0' }}>Then runs when this is true, Else when it isn't. Leave it blank and only Then runs.</div>
      {!off && checkIfCondition(action.variable || '').map(note => note.tier === 'note' ? (
        <div key={note.text} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '4px 10px 0', lineHeight: 1.4 }}>Note: {note.text}</div>
      ) : (
        <div key={note.text} data-wb-problem style={{ fontSize: 'var(--text-xs)', color: '#c8960c', border: '0.5px solid #c8960c', background: 'rgba(200,150,12,0.08)', borderRadius: 'var(--radius-sm)', padding: '4px 8px', margin: '6px 10px 0', lineHeight: 1.4 }}>Warning: {note.text}</div>
      ))}
      <InsideOffContext.Provider value={off}>
      <div className="wb-stack" style={{ padding: '8px 10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {(['then', 'else'] as const).map(branch => (
          <div key={branch}>
            <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{branch}</div>
            <BlockList actions={action[branch] || []} onUpdate={(i, u) => updateBranch(branch, i, u)} onDelete={i => deleteBranch(branch, i)} onMove={(i, d) => moveBranch(branch, i, d)} onClone={i => cloneBranch(branch, i)} depth={depth + 1} classId={classId} keyPressLen={keyPressLen} droppableId={branch === 'then' ? (droppableThenId || `if-then:${action.id}`) : (droppableElseId || `if-else:${action.id}`)} />
            <button onClick={() => onUpdate({ ...action, [branch]: [...(action[branch] || []), { id: nid(), type: 'action' as const, macro: '' }] })} style={{ ...S.btn(), fontSize: 'var(--text-xs)', marginTop: 4 }}><Plus size={10} style={{ marginRight: 3 }} /> Step</button>
          </div>
        ))}
      </div>
      </InsideOffContext.Provider>
    </div>
  )
}

function BlockList({ actions, onUpdate, onDelete, onMove, onClone, depth = 0, classId, keyPressLen, droppableId = 'root' }: {
  actions: BuilderAction[]; onUpdate: (i: number, u: BuilderAction) => void
  onDelete: (i: number) => void; onMove: (i: number, dir: -1 | 1) => void; onClone: (i: number) => void
  depth?: number; classId: number; keyPressLen: number; droppableId?: string
}) {
  return (
    <Droppable droppableId={droppableId} type={`BLOCK_${droppableId}`}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.droppableProps}
          style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 32, background: snapshot.isDraggingOver ? 'rgba(29,158,117,0.05)' : 'transparent', borderRadius: 'var(--radius-sm)', transition: 'background 0.15s' }}
        >
          {actions.length === 0 && !snapshot.isDraggingOver && (
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '8px 0', fontStyle: 'italic' }}>{droppableId === 'root' ? 'Nothing here yet. Press + Step to add your first spell.' : 'Nothing here yet. Press + Step, or drag a block in.'}</div>
          )}
          {actions.map((action, i) => {
            const typeIndex = actions.slice(0, i).filter(a => a.type === action.type).length
            const props = { action, onUpdate: (u: BuilderAction) => onUpdate(i, u), onDelete: () => onDelete(i), onMoveUp: () => onMove(i, -1), onMoveDown: () => onMove(i, 1), onClone: () => onClone(i), depth, classId, keyPressLen, blockIndex: typeIndex }
            return (
              <Draggable key={action.id} draggableId={action.id} index={i}>
                {(dragProvided, dragSnapshot) => (
                  <div
                    ref={dragProvided.innerRef}
                    {...dragProvided.draggableProps}
                    style={{ ...dragProvided.draggableProps.style, opacity: dragSnapshot.isDragging ? 0.85 : 1 }}
                  >
                    {action.type === 'action' && <ActionBlock {...props} dragHandleProps={dragProvided.dragHandleProps as unknown as Record<string, unknown>} />}
                    {action.type === 'loop' && <LoopBlock {...props} droppableId={`loop:${action.id}`} dragHandleProps={dragProvided.dragHandleProps as unknown as Record<string, unknown>} />}
                    {action.type === 'pause' && <PauseBlock {...props} dragHandleProps={dragProvided.dragHandleProps as unknown as Record<string, unknown>} />}
                    {action.type === 'if' && <IfBlock {...props} droppableThenId={`if-then:${action.id}`} droppableElseId={`if-else:${action.id}`} dragHandleProps={dragProvided.dragHandleProps as unknown as Record<string, unknown>} />}
                    {action.type === 'embed' && <EmbedBlock {...props} dragHandleProps={dragProvided.dragHandleProps as unknown as Record<string, unknown>} />}
                  </div>
                )}
              </Draggable>
            )
          })}
          {provided.placeholder}
        </div>
      )}
    </Droppable>
  )
}

function collectMacroActions(actions: BuilderAction[]): BuilderAction[] {
  const macros: BuilderAction[] = []
  for (const a of actions) {
    if (a.type === 'action' && (a.macro || '').trim()) macros.push(a)
    if (a.type === 'loop' && a.children) macros.push(...collectMacroActions(a.children))
    if (a.type === 'if') {
      if (a.then) macros.push(...collectMacroActions(a.then))
      if (a.else) macros.push(...collectMacroActions(a.else))
    }
  }
  return macros
}

type ConvertedMacros = Map<string, { sent?: string; macro: string; spellIds?: Record<string, number[]> }>

// Goes by the id of a block, because blocks can move while the answer is on its way. A text that
// is no longer the one that was sent was changed in the wait, and stays.
function applyConvertedMacros(actions: BuilderAction[], converted: ConvertedMacros): BuilderAction[] {
  return actions.map(a => {
    const answer = converted.get(a.id)
    if (answer && answer.sent === a.macro) return { ...a, macro: answer.macro, spellIds: answer.spellIds }
    if (a.type === 'loop' && a.children) return { ...a, children: applyConvertedMacros(a.children, converted) }
    if (a.type === 'if') {
      const updated = { ...a }
      if (a.then) updated.then = applyConvertedMacros(a.then, converted)
      if (a.else) updated.else = applyConvertedMacros(a.else, converted)
      return updated
    }
    return a
  })
}

function AddBlockBar({ onAdd, useSpellIds, onToggleSpellIds }: {
  onAdd: (type: BuilderAction['type']) => void
  useSpellIds?: boolean
  onToggleSpellIds?: (v: boolean) => void
}) {
  return (
    <div className="wb-addbar" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
      {([['action', '+ Step', BLOCK_COLORS.action.badge], ['loop', '+ Loop', BLOCK_COLORS.loop.badge], ['pause', '+ Pause', BLOCK_COLORS.pause.badge], ['if', '+ If', BLOCK_COLORS.if.badge], ['embed', '+ Embed', BLOCK_COLORS.embed.badge]] as const).map(([type, label, color]) => (
        <button key={type} onClick={() => onAdd(type)} style={{ padding: '5px 12px', fontSize: 'var(--text-xs)', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-sans)', borderRadius: 'var(--radius-md)', border: 'none', background: color, color: 'white' }}>{label}</button>
      ))}
      {onToggleSpellIds !== undefined && (
        <label className="wb-spellids" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginLeft: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={Boolean(useSpellIds)} onChange={e => onToggleSpellIds(e.target.checked)} style={{ margin: 0 }} />
          Use Spell IDs
        </label>
      )}
    </div>
  )
}

// ─── Reset Modifier Panel ──────────────────────────────────────────────────────

function ResetModifierPanel({ resetModifiers, onChange }: { resetModifiers: GripResetModifiers | null; onChange: (m: GripResetModifiers | null) => void }) {
  const [open, setOpen] = useState(false)
  const active = resetModifiers || {}
  const activeCount = Object.values(active).filter(Boolean).length

  function toggle(key: string, checked: boolean) {
    const base = resetModifiers ? { ...resetModifiers } : (createEmptyResetModifiers() as GripResetModifiers)
    base[key] = checked
    const anySet = Object.values(base).some(Boolean)
    onChange(anySet ? base : null)
  }

  return (
    <div>
      <button className="wb-wrapbtn" onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: 6, width: '100%', textAlign: 'left' }}>
        <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)' }}>{open ? '▼' : '▶'} Modifier reset overrides</span>
        {activeCount > 0 && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--accent)', fontWeight: 600 }}>{activeCount} set</span>}
      </button>
      {open && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginBottom: 8 }}>Override which held modifier keys cause GRIP to reset this sequence. Leave all unchecked to use the game-exported defaults.</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {RESET_MODIFIER_GROUPS.map((group, gi) => (
              <div key={gi} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {group.mods.map(key => (
                  <label key={key} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                    <input type="checkbox" checked={Boolean(active[key])} onChange={e => toggle(key, e.target.checked)} style={{ margin: 0 }} />
                    {RESET_MODIFIER_LABELS[key] || key}
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Variables Panel ──────────────────────────────────────────────────────────

function VariablesPanel({ variables, onChange }: { variables: GripVariable[]; onChange: (v: GripVariable[]) => void }) {
  function addVariable() { onChange([...variables, { id: varid(), name: 'varname', description: '', type: 'function', value: '', function: 'function()\n    return true\nend' }]) }
  function updateVariable(id: string, updated: GripVariable) { onChange(variables.map(v => v.id === id ? updated : v)) }
  function deleteVariable(id: string) { onChange(variables.filter(v => v.id !== id)) }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>Variables</div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>Manage variables used in this sequence. Variables use <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--bg-tertiary)', padding: '1px 4px', borderRadius: 'var(--radius-sm)' }}>~varname~</code> syntax and get substituted at runtime.</div>
        </div>
        <button onClick={addVariable} style={{ ...S.btn(true), fontSize: 'var(--text-xs)', flexShrink: 0 }}><Plus size={10} style={{ marginRight: 3 }} /> Variable</button>
      </div>
      {variables.length === 0 ? (
        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '8px 0' }}>
          No variables yet. Reference them in macro text as <code style={{ fontFamily: 'var(--font-mono)' }}>~varname~</code>.
        </div>
      ) : variables.map(v => (
        <div key={v.id} style={{ border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '10px 12px', marginBottom: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 8 }}>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Name</label>
              <CopyField text={v.name} label="Copy variable name"><input value={v.name} onChange={e => updateVariable(v.id, { ...v, name: e.target.value })} style={{ ...S.input(), width: '100%', fontFamily: 'var(--font-mono)' }} /></CopyField>
            </div>
            <button onClick={() => deleteVariable(v.id)} style={S.iconBtn(true)}><Trash2 size={15} /></button>
          </div>
          <div className="wb-stack" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Type</label>
              <select value={v.type} onChange={e => updateVariable(v.id, { ...v, type: e.target.value as 'text' | 'function' })} style={{ ...S.select(), width: '100%' }}>
                <option value="text">Plain text</option>
                <option value="function">Lua function</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Description</label>
              <CopyField text={v.description} label="Copy variable description"><input value={v.description} onChange={e => updateVariable(v.id, { ...v, description: e.target.value })} placeholder="Optional" style={{ ...S.input(), width: '100%' }} /></CopyField>
            </div>
          </div>
          {v.type === 'text' ? (
            <div>
              <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Value</label>
              <div style={{ position: 'relative' }}>
                <textarea value={v.value} onChange={e => updateVariable(v.id, { ...v, value: e.target.value })} rows={2} spellCheck={false} style={{ ...S.textarea(), paddingRight: 40 }} />
                <CopyButton text={v.value} label="Copy variable value" style={{ position: 'absolute', top: 6, right: 6 }} />
              </div>
            </div>
          ) : (
            <div>
              <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Function</label>
              <div style={{ position: 'relative' }}>
                <textarea value={v.function} onChange={e => updateVariable(v.id, { ...v, function: e.target.value })} rows={4} spellCheck={false} style={{ ...S.textarea(), fontFamily: 'var(--font-mono)', paddingRight: 40 }} />
                <CopyButton text={v.function} label="Copy variable function" style={{ position: 'absolute', top: 6, right: 6 }} />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ─── Standalone Macros Panel ──────────────────────────────────────────────────

function StandaloneMacrosPanel({ macros, onChange, classId }: { macros: StandaloneMacro[]; onChange: (m: StandaloneMacro[]) => void; classId: number }) {
  function addMacro() { onChange([...macros, { id: macroid(), name: 'MACRO_NAME', macro: '' }]) }
  function updateMacro(id: string, updated: StandaloneMacro) { onChange(macros.map(m => m.id === id ? updated : m)) }
  function deleteMacro(id: string) { onChange(macros.filter(m => m.id !== id)) }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>Standalone Macros</div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>Named macro bodies bundled with the export.</div>
        </div>
        <button onClick={addMacro} style={{ ...S.btn(true), fontSize: 'var(--text-xs)', flexShrink: 0 }}><Plus size={10} style={{ marginRight: 3 }} /> Macro</button>
      </div>
      {macros.length === 0 ? (
        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', padding: '8px 0' }}>No standalone macros yet.</div>
      ) : macros.map(m => (
        <div key={m.id} style={{ border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '10px 12px', marginBottom: 8 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 8 }}>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Name</label>
              <CopyField text={m.name} label="Copy macro name"><input value={m.name} onChange={e => updateMacro(m.id, { ...m, name: e.target.value })} style={{ ...S.input(), width: '100%', fontFamily: 'var(--font-mono)' }} /></CopyField>
            </div>
            <button onClick={() => deleteMacro(m.id)} style={S.iconBtn(true)}><Trash2 size={15} /></button>
          </div>
          <div>
            <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Macro Text</label>
            <MacroTextarea value={m.macro} onChange={v => updateMacro(m.id, { ...m, macro: v })} rows={3} classId={classId} style={S.textarea()} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Version Panel ────────────────────────────────────────────────────────────

function reorderInList<T>(list: T[], from: number, to: number): T[] {
  const result = [...list]
  const [removed] = result.splice(from, 1)
  result.splice(to, 0, removed)
  return result
}

function applyReorderToActions(actions: BuilderAction[], sourceId: string, sourceIndex: number, destId: string, destIndex: number): BuilderAction[] {
  if (sourceId === destId) {
    if (sourceId === 'root') return reorderInList(actions, sourceIndex, destIndex)
    return actions.map(a => {
      if (sourceId === `loop:${a.id}` && a.children) return { ...a, children: reorderInList(a.children, sourceIndex, destIndex) }
      if (sourceId === `if-then:${a.id}` && a.then) return { ...a, then: reorderInList(a.then, sourceIndex, destIndex) }
      if (sourceId === `if-else:${a.id}` && a.else) return { ...a, else: reorderInList(a.else, sourceIndex, destIndex) }
      return a
    })
  }
  return actions
}

type VersionChange = (now: BuilderVersion) => BuilderVersion

// startLateUpdate is for an answer that comes later: call it before the wait, and what it returns
// after the wait, with a function that changes the version as it is by then.
function VersionPanel({ version, onUpdate, startLateUpdate, classId }: { version: BuilderVersion; onUpdate: (v: BuilderVersion) => void; startLateUpdate: () => (change: VersionChange) => void; classId: number }) {
  const wowPatch = useContext(PatchContext)
  const keyPressLen = keyLinesLength(version.keyPress || '', version.keyRelease || '')
  const [moreOpen, setMoreOpen] = useState(false)
  const inUse = optionsInUse(version)
  const stepNotes = useStepNotes(version.actions, { classId, wowPatch, keyPress: version.keyPress || '', keyRelease: version.keyRelease || '' })

  function updateActions(actions: BuilderAction[]) { onUpdate({ ...version, actions }) }
  function updateAction(i: number, u: BuilderAction) { const a = [...version.actions]; a[i] = u; updateActions(a) }
  function deleteAction(i: number) { if (okToDelete(blockHasContent(version.actions[i]), 'this block')) updateActions(version.actions.filter((_, j) => j !== i)) }
  function moveAction(i: number, dir: -1 | 1) { const a = [...version.actions]; const t = i + dir; if (t < 0 || t >= a.length) return; [a[i], a[t]] = [a[t], a[i]]; updateActions(a) }
  function cloneAction(i: number) { const a = [...version.actions]; a.splice(i + 1, 0, deepCloneAction(a[i])); updateActions(a) }
  function addAction(type: BuilderAction['type']) {
    const node: BuilderAction = type === 'action' ? { id: nid(), type: 'action', macro: '' } : type === 'pause' ? { id: nid(), type: 'pause', clicks: 1 } : type === 'embed' ? { id: nid(), type: 'embed', sequence: '' } : type === 'loop' ? { id: nid(), type: 'loop', stepFunction: 'Sequential', repeat: 1, children: [] } : { id: nid(), type: 'if', variable: '', then: [], else: [] }
    updateActions([...version.actions, node])
  }

  function onDragEnd(result: DropResult) {
    if (!result.destination) return
    const sourceId = result.source.droppableId
    const destId = result.destination.droppableId
    const sourceIndex = result.source.index
    const destIndex = result.destination.index
    if (sourceId === destId && sourceIndex === destIndex) return
    updateActions(applyReorderToActions(version.actions, sourceId, sourceIndex, destId, destIndex))
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="wb-sf" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
            Step Function
            <select value={version.stepFunction} onChange={e => onUpdate({ ...version, stepFunction: e.target.value as StepFunction })} style={S.select()}>
              {STEP_FUNCTIONS.map(sf => <option key={sf} value={sf}>{sf}</option>)}
            </select>
          </label>
        </div>
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '-4px 0 0' }}>{version.stepFunction}: {STEP_FUNCTION_HELP[version.stepFunction]}</p>
        <div>
          <button type="button" className="wb-wrapbtn" aria-expanded={moreOpen} onClick={() => setMoreOpen(o => !o)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left', fontFamily: 'var(--font-sans)', fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            <span style={{ fontWeight: 600, color: 'var(--accent)', fontSize: 'var(--text-sm)' }}>{moreOpen ? '▼' : '▶'} More options</span> Key Press, Key Release and reset settings. You can skip these on your first go.{inUse && <>{' '}<span style={{ display: 'inline-block', background: '#2563eb', color: 'white', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-md)' }}>Already set: {inUse}</span></>}
          </button>
          {moreOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
              <div className="wb-reset" style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-muted)', marginRight: 4 }}>RESET ON:</span>
                {([['resetOnCombat', 'Combat'], ['resetOnTarget', 'Target'], ['resetOnGear', 'Gear'], ['resetOnSpec', 'Spec']] as const).map(([field, label]) => (
                  <label key={field} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', marginRight: 8 }}>
                    <input type="checkbox" checked={Boolean(version[field])} onChange={e => onUpdate({ ...version, [field]: e.target.checked })} />{label}
                  </label>
                ))}
                <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  Idle <input type="number" min={0} value={version.resetTimer} onChange={e => onUpdate({ ...version, resetTimer: Math.max(0, Number(e.target.value)) })} style={{ ...S.input(), width: 52 }} /> sec
                </label>
                <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4, marginLeft: 8 }}>
                  Repeat <input type="number" min={1} max={50} value={version.repeatCount} onChange={e => onUpdate({ ...version, repeatCount: Math.min(50, Math.max(1, Number(e.target.value) || 1)) })} style={{ ...S.input(), width: 48 }} /> ×
                </label>
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '-8px 0 0', lineHeight: 1.5 }}>Reset on sends you back to step 1: when you leave combat, change target out of combat, swap gear out of combat, change spec, or stop pressing for the Idle number of seconds. <GuideLink to="features-and-behavior#reset-conditions">Reset conditions in the guide</GuideLink></p>
              <div className="wb-stack" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label style={S.label()}>Key Press</label>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '0 0 6px', lineHeight: 1.5, flex: 1 }}>Optional. These lines go out in front of every step. The one already there picks a new enemy when you don&apos;t have a live one. <GuideLink to="building-sequences#the-keypress-field-and-what-it-is-for">Key Press in the guide</GuideLink></p>
                  <MacroTextarea value={version.keyPress} onChange={v => onUpdate({ ...version, keyPress: v })} rows={3} classId={classId} style={S.textarea()} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <label style={S.label()}>Key Release</label>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '0 0 6px', lineHeight: 1.5, flex: 1 }}>Optional, and most people leave it empty. These lines go on the end of every step, and like Key Press they count toward the 255.</p>
                  <MacroTextarea value={version.keyRelease} onChange={v => onUpdate({ ...version, keyRelease: v })} placeholder="Optional" rows={3} classId={classId} style={S.textarea()} />
                </div>
              </div>
              <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 10 }}>
                <ResetModifierPanel resetModifiers={version.resetModifiers} onChange={rm => onUpdate({ ...version, resetModifiers: rm })} />
              </div>
            </div>
          )}
        </div>
        <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 12 }}>
          <div className="wb-actbar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <AddBlockBar onAdd={addAction} useSpellIds={Boolean(version.useSpellIds)} onToggleSpellIds={async (toIds) => {
              const nodes = collectMacroActions(version.actions)
              if (!nodes.length) { onUpdate({ ...version, useSpellIds: toIds }); return }
              const changeLater = startLateUpdate()
              const converted: ConvertedMacros = new Map()
              try {
                const res = await fetch('/api/workshop/convert-spell-texts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ direction: toIds ? 'toids' : 'tonames', texts: nodes.map(n => n.macro), spellIds: nodes.map(n => n.spellIds), wowPatch, classId }) })
                const data = await res.json()
                if (res.ok && data.texts) nodes.forEach((n, i) => converted.set(n.id, { sent: n.macro, macro: data.texts[i], spellIds: data.spellIds?.[i] ?? undefined }))
              } catch { /* The box follows all the same, and the texts stay. */ }
              changeLater(v => ({ ...v, actions: applyConvertedMacros(v.actions, converted), useSpellIds: toIds }))
            }} />
            <button className="wb-resetall" onClick={() => { if (okToDelete(version.actions.length > 0, 'every block in this version')) onUpdate({ ...version, actions: [] }) }} style={{ ...S.btn(), fontSize: 'var(--text-xs)', display: 'flex', alignItems: 'center', gap: 4 }} title="Reset all blocks">
              <RotateCcw size={11} /> Reset all
            </button>
          </div>
          {version.actions.length > 0 && (
            <details style={{ margin: '0 0 10px', border: '2px solid #2563eb', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'rgba(37,99,235,0.14)', '--wb-link': 'var(--text-primary)' } as React.CSSProperties}>
              <summary style={{ padding: '8px 14px', background: '#2563eb', color: 'white', fontWeight: 700, fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <CircleHelp size={18} style={{ display: 'inline', verticalAlign: '-4px', margin: '0 6px 0 2px' }} /> Help: what do these mean? Notes, Name, Label and Every
              </summary>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-primary)', margin: 0, padding: '10px 14px' }}>As you build, notes show up under a step, and you click one to read what it means and how to fix it. <span style={{ color: '#c0392b' }}>Error</span> wants fixing, <span style={{ color: '#c8960c' }}>Warning</span> is worth checking, and Note is just a heads up. None of them lock anything. The Name and Label boxes are optional and never change what gets cast: Name is what GRIP-EMS calls the block in its editor, and Label is a short tag it shows beside the step. Tick Every on a step to have it dropped in again every so many steps, which suits buffs and cooldowns. <GuideLink to="features-and-behavior#interleave-weave">What Every does, in the guide</GuideLink></p>
            </details>
          )}
          {version.useSpellIds && (
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '0 0 10px', lineHeight: 1.5 }}>Some spell names have more than one ID (different specs or ranks), so they stay as names and the game picks the right one. To pin a particular one, pick it from the suggestion list and its ID goes in.</p>
          )}
          <SpellIdsContext.Provider value={Boolean(version.useSpellIds)}>
          <StepLengthContext.Provider value={compiledStepLengths(version.actions)}>
          <StepNotesContext.Provider value={stepNotes}>
            <BlockList actions={version.actions} onUpdate={updateAction} onDelete={deleteAction} onMove={moveAction} onClone={cloneAction} classId={classId} keyPressLen={keyPressLen} droppableId="root" />
          </StepNotesContext.Provider>
          </StepLengthContext.Provider>
          </SpellIdsContext.Provider>
        </div>
      </div>
    </DragDropContext>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

// The back button can't be stopped, so work is held here while the tab stays
// open on the site, and picked up again on the way back. A refresh clears it,
// which is what the leave warning is for.
let kept: { model: BuilderModel; seqId: string; verId: string } | null = null

export default function WorkshopBuildPage() {
  const [loading, setLoading] = useState(true)
  const [model, setModel] = useState<BuilderModel>(() => kept?.model ?? defaultModel())
  const [activeSeqId, setActiveSeqId] = useState<string>(() => kept?.seqId ?? '')
  const [activeVerId, setActiveVerId] = useState<string>(() => kept?.verId ?? '')
  const [exportCode, setExportCode] = useState('')
  const [warnings, setWarnings] = useState<string[]>([])
  const [copied, setCopied] = useState(false)
  const [importInput, setImportInput] = useState('')
  const [importOpen, setImportOpen] = useState(false)
  const [importError, setImportError] = useState('')
  const [configOpen, setConfigOpen] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [ownName, setOwnName] = useState('')
  const router = useRouter()
  const buildTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastPayload = useRef('')
  const modelRef = useRef<BuilderModel>(model)
  // Counts the imports and resets. Each numbers its ids from 1 again, so an answer that was asked
  // for before one would find the same ids in other work.
  const modelLoads = useRef(0)

  useEffect(() => { modelRef.current = model }, [model])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null)
      setLoading(false)
      const pending = sessionStorage.getItem('workshop_build_import')
      if (pending) {
        sessionStorage.removeItem('workshop_build_import')
        const forever = sessionStorage.getItem('workshop_build_import_game') === 'forever'
        sessionStorage.removeItem('workshop_build_import_game')
        setTimeout(async () => {
          try {
            const res = await fetch('/api/workshop/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: pending, wowPatch: forever ? FOREVER_PATCH : undefined }) })
            const data = await res.json()
            if (res.ok && data.model) {
              _nodeId = 1; _seqId = 1; _verId = 1; _varId = 1; _macroId = 1
              modelLoads.current++
              setModel(data.model)
              setActiveSeqId(data.model.sequences[0].id)
              setActiveVerId(data.model.sequences[0].versions[0].id)
              setWarnings(data.warnings || [])
              return
            }
          } catch { /* fall through to default */ }
          const m = defaultModel()
          setModel(m)
          setActiveSeqId(m.sequences[0].id)
          setActiveVerId(m.sequences[0].versions[0].id)
        }, 0)
      }
    })
  }, [router])

  // Anything that differs from a blank builder is worth a warning before it goes.
  const blank = useRef('')
  function hasWork(): boolean {
    if (!blank.current) blank.current = fingerprint(defaultModel())
    return fingerprint(modelRef.current) !== blank.current
  }

  const warnBeforeUnload = useEffectEvent((e: BeforeUnloadEvent) => { if (hasWork()) { e.preventDefault(); e.returnValue = '' } })
  // Links inside the site change page without unloading it, so they are asked here.
  const askBeforeLink = useEffectEvent((e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a || !leavesBuilder(e, { href: a.href, target: a.target, download: a.hasAttribute('download') }, window.location.href)) return
    if (hasWork() && !window.confirm(LOSE_WORK)) { e.preventDefault(); e.stopPropagation() }
  })
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => warnBeforeUnload(e)
    const click = (e: MouseEvent) => askBeforeLink(e)
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', click, true)
    return () => {
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('click', click, true)
    }
  }, [])

  async function buildExport() {
    const currentModel = modelRef.current
    const serialized = JSON.stringify(currentModel)
    if (serialized === lastPayload.current) return
    // Set before the request, so an answer that comes after a newer change is not used.
    lastPayload.current = serialized
    const hasContent = currentModel.sequences.some(s => s.versions.some(v => hasTypedStep(v.actions)))
    if (!hasContent) { setExportCode(''); setWarnings([]); return }
    try {
      const res = await fetch('/api/workshop/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: serialized })
      const data = await res.json()
      if (lastPayload.current !== serialized) return
      if (!res.ok) { setWarnings([data.error || 'Unable to build export.']); return }
      setExportCode(data.export || '')
      setWarnings((data.warnings || []).filter(Boolean))
    } catch {
      if (lastPayload.current !== serialized) return
      lastPayload.current = ''
      setWarnings(['Network error. Please try again.'])
    }
  }

  // An Effect Event: the effect below calls it, and only a change to model re-runs
  // that effect, as before. A plain function here would be a new dependency on
  // every render.
  const scheduleBuild = useEffectEvent((delay = 450) => { if (buildTimer.current) clearTimeout(buildTimer.current); buildTimer.current = setTimeout(buildExport, delay) })
  useEffect(() => { scheduleBuild() }, [model])

  // The export carries the signed-in name, so it is rebuilt once someone signs in.
  const rebuildForName = useEffectEvent(() => { lastPayload.current = ''; scheduleBuild(0) })
  useEffect(() => {
    if (!user) return
    createClient().from('profiles').select('username').eq('id', user.id).single().then(({ data }) => {
      setOwnName(data?.username || '')
      rebuildForName()
    })
  }, [user])

  const keepWork = useEffectEvent(() => { kept = hasWork() ? { model: modelRef.current, seqId: activeSeqId, verId: activeVerId } : null })
  useEffect(() => () => keepWork(), [])

  const activeSeq = model.sequences.find(s => s.id === activeSeqId) || model.sequences[0]
  const activeVer = activeSeq?.versions.find(v => v.id === activeVerId) || activeSeq?.versions[0]

  function updateSeq(updated: BuilderSequence) { setModel(m => ({ ...m, sequences: m.sequences.map(s => s.id === updated.id ? updated : s) })) }
  // Works on the model as it is at that moment, so nothing that changed since the last render is lost.
  function changeVer(seqId: string, verId: string, change: VersionChange) {
    setModel(m => ({ ...m, sequences: m.sequences.map(s => s.id !== seqId ? s : { ...s, versions: s.versions.map(v => v.id === verId ? change(v) : v) }) }))
  }
  function updateVer(updated: BuilderVersion) { changeVer(activeSeq.id, updated.id, () => updated) }
  function startLateUpdate() {
    const seqId = activeSeq.id, verId = activeVer.id, asked = modelLoads.current
    return (change: VersionChange) => { if (asked === modelLoads.current) changeVer(seqId, verId, change) }
  }

  function addSequence() { const seq = defaultSequence(); setModel(m => ({ ...m, sequences: [...m.sequences, seq] })); setActiveSeqId(seq.id); setActiveVerId(seq.versions[0].id) }
  function cloneSequence(id: string) {
    const src = model.sequences.find(s => s.id === id)
    if (!src) return
    const cloned: BuilderSequence = { ...src, id: sid(), name: src.name + '_COPY', versions: src.versions.map(v => ({ ...v, id: vid(), actions: v.actions.map(deepCloneAction) })) }
    setModel(m => ({ ...m, sequences: [...m.sequences, cloned] }))
    setActiveSeqId(cloned.id); setActiveVerId(cloned.versions[0].id)
  }
  function deleteSequence(id: string) {
    const remaining = model.sequences.filter(s => s.id !== id)
    if (!remaining.length) return
    const doomed = model.sequences.find(s => s.id === id)
    if (!okToDelete(Boolean(doomed?.versions.some(v => v.actions.length)), 'this sequence')) return
    setModel(m => ({ ...m, sequences: remaining }))
    if (activeSeqId === id) { setActiveSeqId(remaining[0].id); setActiveVerId(remaining[0].versions[0].id) }
  }

  function addVersion() { const ver = defaultVersion(); updateSeq({ ...activeSeq, versions: [...activeSeq.versions, ver] }); setActiveVerId(ver.id) }
  function cloneVersion(id: string) {
    const src = activeSeq.versions.find(v => v.id === id)
    if (!src) return
    const cloned: BuilderVersion = { ...src, id: vid(), name: src.name + ' Copy', actions: src.actions.map(deepCloneAction) }
    updateSeq({ ...activeSeq, versions: [...activeSeq.versions, cloned] })
    setActiveVerId(cloned.id)
  }
  function deleteVersion(id: string) {
    if (activeSeq.versions.length <= 1) return
    if (!okToDelete(Boolean(activeSeq.versions.find(v => v.id === id)?.actions.length), 'this version')) return
    const remaining = activeSeq.versions.filter(v => v.id !== id)
    // These name a version by its number, so the numbers above the deleted one move down.
    const deleted = activeSeq.versions.findIndex(v => v.id === id) + 1
    updateSeq({
      ...activeSeq,
      versions: remaining,
      defaultVersion: defaultVersionAfterVersionDelete(activeSeq.defaultVersion, deleted),
      contextOverrides: adjustContextOverridesAfterVersionDelete(activeSeq.contextOverrides, deleted),
      levelVersions: adjustLevelVersionsAfterVersionDelete(activeSeq.levelVersions, deleted),
      specVersions: adjustSpecVersionsAfterVersionDelete(activeSeq.specVersions, deleted),
    })
    if (activeVerId === id) setActiveVerId(remaining[0].id)
  }

  async function importIntoBuilder() {
    if (!importInput.trim()) { setImportError('Paste a GRIP export or macro text to import.'); return }
    if (hasWork() && !window.confirm("Importing replaces what you've built here. Carry on?")) return
    try {
      const res = await fetch('/api/workshop/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: importInput.trim() }) })
      const data = await res.json()
      if (!res.ok) { setImportError(data.error || 'Unable to import.'); return }
      const imported = data.model as BuilderModel
      _nodeId = 1; _seqId = 1; _verId = 1; _varId = 1; _macroId = 1
      modelLoads.current++
      setModel(imported)
      setActiveSeqId(imported.sequences[0].id)
      setActiveVerId(imported.sequences[0].versions[0].id)
      setImportInput(''); setImportOpen(false); setImportError('')
      setWarnings(data.warnings || [])
      lastPayload.current = ''
    } catch { setImportError('Network error. Please try again.') }
  }

  async function copyExport() {
    if (!exportCode) return
    if (!(await copyToClipboard(exportCode))) return
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }

  const debugWarnings = getDebugWarnings(model)
  const specVersions = summarizeSpecVersions(activeSeq.specVersions, activeSeq.versions.map(v => v.name))
  const levelVersions = summarizeLevelVersions(activeSeq.levelVersions, activeSeq.versions.map(v => v.name))

  // One choice drives both the spell catalog (through the patch) and the game
  // version carried to /post. See GAME_VERSIONS in wow-data.
  const gameVersion = isForeverPatch(model.exportMeta.wowPatch) ? 'forever' : 'retail'

  function setGameVersion(next: string) {
    if (next === gameVersion) return
    const wowPatch = next === 'forever' ? FOREVER_PATCH : LATEST_PATCH
    setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, wowPatch } }))
  }

  if (loading) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>Loading...</span></div>

  return (
    <PatchContext.Provider value={model.exportMeta.wowPatch || ''}>
    <div className="wb-root" style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px' }}>
      <style>{`
        /* Phone layout. The builder is a desktop tool first, but the two-column panels were
           forcing the page about 200px wider than a phone screen, so below 700px they stack,
           the edge padding shrinks, and the toolbars are allowed to wrap. */
        /* The global reset makes every svg display:block, which put the plus icon on its own
           line above the label of plain buttons such as New Sequence, Add Version and the
           Step buttons inside an If. Inside a builder button the icon sits inline again. */
        .wb-root button > svg { display: inline-block; vertical-align: -1px; }
        /* A switched-off block. It is drawn in full while its text is edited, because the spell
           list opens inside it and would be see-through and under the next block. */
        .wb-off { opacity: 0.6; }
        .wb-off:has(textarea:focus) { opacity: 1; }
        @media (max-width: 700px) {
          .wb-root { padding: 16px 12px !important; }
          .wb-stack { grid-template-columns: 1fr !important; }
          /* Fields: 16px stops iOS zooming the page on focus, 40px is a usable touch height. */
          .wb-root input:not([type=checkbox]), .wb-root select, .wb-root textarea { max-width: 100%; font-size: 16px !important; }
          .wb-root input:not([type=checkbox]), .wb-root select { min-height: 40px; }
          .wb-root input[type=number] { width: 64px !important; }
          .wb-root input[type=checkbox] { width: 20px; height: 20px; flex-shrink: 0; }
          /* Buttons never wrap their own label (that was the stacked "Reset all" and
             "+ New Sequence"), and icon-only buttons get a 36px target. */
          .wb-root button { white-space: nowrap; min-height: 40px; }
          .wb-root button[title] { min-width: 36px; min-height: 36px; }
          .wb-root button[aria-label="Close"] { min-height: 40px; }
          /* Block header: badge on the left and the move/clone/delete controls on the right of
             the first row, then the Name and Label fields share the next row. */
          .wb-bh { gap: 8px !important; padding: 8px 10px !important; }
          .wb-bh > * { order: 3; }
          .wb-bh > .wb-badge { order: 1; }
          .wb-bh > .wb-ctl { order: 2; margin-left: auto; gap: 0; }
          .wb-bh > input:not([type=checkbox]):not([type=number]), .wb-bh > select { flex: 1 1 120px !important; width: auto !important; min-width: 0 !important; }
          .wb-bh > input[placeholder^="Name"]:not([type=checkbox]):not([type=number]) { flex-basis: 100% !important; }
          .wb-sf { flex-wrap: wrap; width: 100%; }
          .wb-sf select { flex: 1 1 140px; min-width: 0; }
          .wb-root button.wb-wrapbtn { white-space: normal; }
          .wb-ctl > div[title] { min-width: 36px; min-height: 36px; }
          /* Add-block buttons sit in an even grid; Use Spell IDs takes its own row. */
          .wb-addbar { display: grid !important; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 8px !important; width: 100%; }
          .wb-addbar button { min-height: 44px; }
          .wb-spellids { grid-column: 1 / -1; margin-left: 0 !important; min-height: 36px; }
          .wb-actbar { flex-direction: column; align-items: stretch !important; gap: 10px; }
          .wb-resetall { align-self: flex-end; }
          /* Reset-on options become a two column grid instead of a ragged wrapped line. */
          .wb-reset { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px !important; width: 100%; }
          .wb-reset > span { grid-column: 1 / -1; }
          .wb-reset > label { margin: 0 !important; min-height: 36px; }
          .wb-reset > label input[type=number] { flex: 1 1 auto; min-width: 0; }
          /* Sign-in dialog opened from Sign in to export. */
          .wb-modal { padding: 8px !important; }
          .wb-modal-close { display: flex !important; }
        }
      `}</style>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Link href="/workshop" style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', textDecoration: 'none' }}>← Workshop</Link>
        <span style={{ color: 'var(--border)' }}>/</span>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>Build Sequence</span>
      </div>

      {/* Export bar */}
<div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, padding: '8px 12px', marginBottom: 12, background: 'var(--bg-secondary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
  <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--accent)', flexShrink: 0, letterSpacing: '0.04em' }}>!GRIP1!</span>
  <input readOnly value={exportCode} placeholder="Export updates automatically as you edit..." style={{ flex: 1, padding: '5px 8px', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)', background: 'var(--bg-primary)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)' }} />
  <button onClick={copyExport} disabled={!exportCode} style={{ ...S.btn(true), display: 'flex', alignItems: 'center', gap: 5, opacity: exportCode ? 1 : 0.4 }}>
    {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
  </button>
  <select
      aria-label="Game version"
      value={gameVersion}
      onChange={e => setGameVersion(e.target.value)}
      style={{ padding: '5px 8px', fontSize: 'var(--text-xs)', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '0.5px solid var(--border-strong)', borderRadius: 'var(--radius-md)' }}
    >
      {GAME_VERSIONS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
    </select>
  {user ? (
    <Link href={`/post?new=1&gv=${gameVersion}`} target="_blank" style={{ ...S.btn(), display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' as const, textDecoration: 'none' }}>
      Share on LazyGrip
    </Link>
  ) : (
    <button onClick={() => setShowAuthModal(true)} style={{ ...S.btn(), display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' as const }}>
      Sign in to share
    </button>
  )}
  <button onClick={() => {
    if (!window.confirm('Reset everything and start from scratch?')) return
    _nodeId = 1; _seqId = 1; _verId = 1; _varId = 1; _macroId = 1
    const m = defaultModel()
    modelLoads.current++
    setModel(m)
    setActiveSeqId(m.sequences[0].id)
    setActiveVerId(m.sequences[0].versions[0].id)
    setExportCode('')
    setWarnings([])
    lastPayload.current = ''
  }} style={{ ...S.btn(), display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }} title="Reset builder to blank state">
    <RotateCcw size={12} /> Reset Builder
  </button>
</div>

      {exportCode && (
        <div role="region" aria-label="Help: what to do next" style={{ marginBottom: 12, border: '2px solid #2563eb', borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'rgba(37,99,235,0.14)', color: 'var(--text-primary)', fontSize: 'var(--text-sm)', lineHeight: 1.6, '--wb-link': 'var(--text-primary)' } as React.CSSProperties}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', background: '#2563eb', color: 'white', fontWeight: 700 }}>
            <CircleHelp size={18} style={{ flexShrink: 0 }} /> Help: what to do next
          </div>
          <div style={{ padding: '10px 14px' }}>
            <ol style={{ margin: 0, paddingLeft: 20, listStyle: 'decimal' }}>
              <li>Click Copy up above.</li>
              <li>In game, type <code>/gems import</code>, paste it in and import.</li>
              <li>Open the sequence in the GRIP-EMS editor, go to the Keybind tab and press the key you want. That key plays it.</li>
            </ol>
            <p style={{ margin: '8px 0 0' }}>Sharing it too? Copy it first and paste it into the share page, which opens in a new tab so your build stays put.</p>
            <p style={{ margin: '8px 0 0', display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
              <GuideLink to="features-and-behavior#importing-sequences-and-macro-name-collisions">How importing works</GuideLink>
              <GuideLink to="installation#binding-a-key">How to bind a key</GuideLink>
            </p>
          </div>
        </div>
      )}

      {/* Import bar */}
      <div style={{ marginBottom: 12, border: '0.5px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
        <button onClick={() => setImportOpen(o => !o)} style={{ width: '100%', padding: '8px 14px', background: 'var(--bg-secondary)', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)' }}>
          {importOpen ? '▼' : '▶'} Import macro or export
        </button>
        {importOpen && (
          <div style={{ padding: '12px 14px', background: 'var(--bg-primary)', borderTop: '0.5px solid var(--border)' }}>
            <textarea value={importInput} onChange={e => setImportInput(e.target.value)} placeholder="Paste !GRIP1! or !EMS1! export, a !GSE3! export, a plain macro, or raw /cast lines..." rows={4} spellCheck={false} style={{ ...S.textarea(), marginBottom: 8 }} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button onClick={importIntoBuilder} style={S.btn(true)}>Import into builder</button>
              <button onClick={() => { setImportInput(''); setImportError('') }} style={S.btn()}>Clear</button>
              {importError && <span style={{ fontSize: 'var(--text-xs)', color: '#c0392b' }}>{importError}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Sequence tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 0, flexWrap: 'wrap' }}>
        {model.sequences.map(seq => (
          <div key={seq.id} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 10px', background: seq.id === activeSeqId ? 'var(--bg-secondary)' : 'var(--bg-primary)', border: `0.5px solid ${seq.id === activeSeqId ? 'var(--border-strong)' : 'var(--border)'}`, borderBottom: seq.id === activeSeqId ? '0.5px solid var(--bg-secondary)' : '0.5px solid var(--border)', borderRadius: 'var(--radius-md) var(--radius-md) 0 0', cursor: 'pointer' }} onClick={() => { setActiveSeqId(seq.id); setActiveVerId(seq.versions[0].id) }}>
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 500, color: seq.id === activeSeqId ? 'var(--text-primary)' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{seq.name || 'Untitled'}</span>
            <button onClick={e => { e.stopPropagation(); cloneSequence(seq.id) }} style={S.iconBtn()} title="Clone sequence"><CopyIcon size={14} /></button>
            {model.sequences.length > 1 && <button onClick={e => { e.stopPropagation(); deleteSequence(seq.id) }} style={S.iconBtn(true)} title="Delete sequence"><Trash2 size={14} /></button>}
          </div>
        ))}
        <button onClick={addSequence} style={{ ...S.btn(), fontSize: 'var(--text-xs)', borderRadius: 'var(--radius-md) var(--radius-md) 0 0' }}><Plus size={11} style={{ marginRight: 3 }} /> New Sequence</button>
      </div>

      {/* Sequence workspace */}
      <div style={{ background: 'var(--bg-secondary)', border: '0.5px solid var(--border)', borderRadius: '0 var(--radius-lg) var(--radius-lg) var(--radius-lg)', padding: '16px' }}>

        {/* The three things to set first, out in the open */}
        <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '0 0 8px' }}>Start here. Name your sequence and pick your class, so the spell list knows what you play.</p>
        <div className="wb-stack" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 12, marginBottom: 16 }}>
          <div>
            <label style={S.label()}>Sequence name</label>
            <CopyField text={activeSeq.name} label="Copy sequence name"><input aria-label="Sequence name" value={activeSeq.name} onChange={e => updateSeq({ ...activeSeq, name: e.target.value })} style={{ ...S.input(), width: '100%', fontFamily: 'var(--font-mono)' }} /></CopyField>
          </div>
          <div>
            <label style={S.label()}>Class</label>
            <select aria-label="Class" value={activeSeq.classId} onChange={e => updateSeq({ ...activeSeq, classId: Number(e.target.value), specId: null })} style={{ ...S.select(), width: '100%' }}>
              {CLASS_OPTIONS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label()}>Spec</label>
            <select aria-label="Spec" value={activeSeq.specId ?? ''} onChange={e => updateSeq({ ...activeSeq, specId: e.target.value ? Number(e.target.value) : null })} style={{ ...S.select(), width: '100%' }} disabled={!activeSeq.classId}>
              <option value="">Any / unknown</option>
              {(getClassById(activeSeq.classId)?.specs || []).map(spec => <option key={spec.id} value={spec.id}>{spec.name}</option>)}
            </select>
          </div>
        </div>

        {/* Config panel */}
        <div style={{ marginBottom: 16 }}>
          <button onClick={() => setConfigOpen(o => !o)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--accent)', fontFamily: 'var(--font-sans)', display: 'flex', alignItems: 'center', gap: 6, padding: 0 }}>
            {configOpen ? '▼' : '▶'} Configuration
          </button>
          {configOpen && (
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, alignItems: 'start' }}>
                <div>
                  <label style={S.label()}>Author</label>
                  <CopyField text={model.exportMeta.authorLocked ? model.exportMeta.author || '' : model.exportMeta.signAsMe ? ownName : ''} label="Copy author"><input readOnly value={model.exportMeta.authorLocked ? model.exportMeta.author || '' : model.exportMeta.signAsMe ? ownName : ''} placeholder={!model.exportMeta.signAsMe ? 'No author on this import' : user ? '' : 'Sign in to add your name'} style={{ ...S.input(), width: '100%' }} /></CopyField>
                  {model.exportMeta.authorLocked && model.exportMeta.originalAuthor && (
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span>Originally created by <strong style={{ color: 'var(--text-primary)' }}>{model.exportMeta.originalAuthor}</strong>{model.exportMeta.originalAuthorRealm ? ` (${model.exportMeta.originalAuthorRealm})` : ''}</span>
                    </div>
                  )}
                </div>
                <div>
                  <label style={S.label()}>Privacy</label>
                  <select value={model.exportMeta.privacyMode || 'public'} onChange={e => setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, privacyMode: e.target.value } }))} style={S.select()}>
                    <option value="public">Public</option>
                    <option value="pseudonymous">Pseudonymous</option>
                    <option value="private">Private</option>
                  </select>
                </div>
              </div>
              {model.exportMeta.privacyMode === 'pseudonymous' ? (
                <div>
                  <label style={S.label()}>Pseudonym</label>
                  <CopyField text={model.exportMeta.pseudonym || ''} label="Copy pseudonym"><input value={model.exportMeta.pseudonym || ''} onChange={e => setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, pseudonym: e.target.value } }))} placeholder="Shown instead of your real name" style={{ ...S.input(), width: '100%' }} /></CopyField>
                </div>
              ) : model.exportMeta.privacyMode === 'private' ? null : (
                <div className="wb-stack" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={S.label()}>Realm</label>
                    <CopyField text={model.exportMeta.exporterRealm || ''} label="Copy realm"><input value={model.exportMeta.exporterRealm || ''} onChange={e => setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, exporterRealm: e.target.value } }))} placeholder="Optional" style={{ ...S.input(), width: '100%' }} /></CopyField>
                  </div>
                  <div>
                    <label style={S.label()}>Region</label>
                    <CopyField text={model.exportMeta.region || ''} label="Copy region"><input value={model.exportMeta.region || ''} onChange={e => setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, region: e.target.value } }))} placeholder="Optional, e.g. US, EU" style={{ ...S.input(), width: '100%' }} /></CopyField>
                  </div>
                </div>
              )}
              <div>
                <label style={S.label()}>WoW patch</label>
                <CopyField text={model.exportMeta.wowPatch || ''} label="Copy WoW patch" width={200}><input value={model.exportMeta.wowPatch || ''} onChange={e => setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, wowPatch: e.target.value } }))} placeholder="Optional, e.g. 12.1.7" style={{ ...S.input(), width: '100%' }} /></CopyField>
              </div>
              <div>
                <label style={S.label()}>Talent string (collection-wide)</label>
                <div style={{ position: 'relative' }}>
                  <input value={model.exportMeta.talentString || ''} onChange={e => setModel(m => ({ ...m, exportMeta: { ...m.exportMeta, talentString: e.target.value } }))} placeholder="Optional, applies to all sequences unless overridden below" style={{ ...S.input(), width: '100%', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', paddingRight: 44 }} />
                  <CopyButton text={model.exportMeta.talentString || ''} label="Copy collection talent string" size={12} style={{ position: 'absolute', top: '50%', right: 4, transform: 'translateY(-50%)' }} />
                </div>
              </div>
              <div>
                <label style={S.label()}>Description</label>
                <CopyField text={activeSeq.description} label="Copy description"><input value={activeSeq.description} onChange={e => updateSeq({ ...activeSeq, description: e.target.value })} placeholder="Optional" style={{ ...S.input(), width: '100%' }} /></CopyField>
              </div>
              <div className="wb-stack" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={S.label()}>Talent string (this sequence only)</label>
                  <div style={{ position: 'relative' }}>
                    <input value={activeSeq.talentString} onChange={e => updateSeq({ ...activeSeq, talentString: e.target.value })} placeholder="Optional, per-sequence" style={{ ...S.input(), width: '100%', fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)', paddingRight: 44 }} />
                    <CopyButton text={activeSeq.talentString} label="Copy sequence talent string" size={12} style={{ position: 'absolute', top: '50%', right: 4, transform: 'translateY(-50%)' }} />
                  </div>
                </div>
                <div>
                  <label style={S.label()}>WarcraftLogs / author URL</label>
                  <CopyField text={activeSeq.url} label="Copy URL"><input value={activeSeq.url} onChange={e => updateSeq({ ...activeSeq, url: e.target.value })} placeholder="Optional" style={{ ...S.input(), width: '100%' }} /></CopyField>
                </div>
              </div>
              <div>
                <label style={S.label()}>Content types</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {CONTENT_TYPES.map(ct => {
                    const checked = activeSeq.contentTypes.includes(ct.value)
                    return (
                      <label key={ct.value} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 'var(--text-xs)', color: checked ? 'var(--text-primary)' : 'var(--text-muted)', padding: '3px 8px', border: `0.5px solid ${checked ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 'var(--radius-md)', cursor: 'pointer', background: checked ? 'var(--bg-tertiary)' : 'transparent' }}>
                        <input type="checkbox" checked={checked} onChange={e => {
                          const next = e.target.checked
                            ? [...activeSeq.contentTypes, ct.value]
                            : activeSeq.contentTypes.filter(v => v !== ct.value)
                          updateSeq({ ...activeSeq, contentTypes: next })
                        }} style={{ margin: 0 }} />
                        {ct.label}
                      </label>
                    )
                  })}
                </div>
              </div>
              <div>
                <label style={S.label()}>Help text</label>
                <CopyField text={activeSeq.comments} label="Copy help text" multiline><textarea value={activeSeq.comments} onChange={e => updateSeq({ ...activeSeq, comments: e.target.value })} placeholder="Optional guidance shown in-addon" rows={2} spellCheck={false} style={{ ...S.textarea(), minHeight: 44 }} /></CopyField>
              </div>
              <div>
                <label style={S.label()}>Changelog</label>
                <CopyField text={activeSeq.changelog} label="Copy changelog" multiline><textarea value={activeSeq.changelog} onChange={e => updateSeq({ ...activeSeq, changelog: e.target.value })} placeholder="Optional" rows={2} spellCheck={false} style={{ ...S.textarea(), minHeight: 44 }} /></CopyField>
              </div>
              <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 12 }}>
                <VariablesPanel variables={model.variables} onChange={vars => setModel(m => ({ ...m, variables: vars }))} />
              </div>
              <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 12 }}>
                <StandaloneMacrosPanel macros={model.standaloneMacros} onChange={macros => setModel(m => ({ ...m, standaloneMacros: macros }))} classId={activeSeq.classId} />
              </div>
            </div>
          )}
        </div>

        {/* Version selector */}
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <label style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>Default version</label>
          <select value={activeSeq.defaultVersion} onChange={e => updateSeq({ ...activeSeq, defaultVersion: Number(e.target.value) })} style={S.select()}>
            {activeSeq.versions.map((v, i) => <option key={v.id} value={i + 1}>{v.name || `Version ${i + 1}`}</option>)}
          </select>
          <button onClick={addVersion} style={{ ...S.btn(true), fontSize: 'var(--text-xs)' }}><Plus size={11} style={{ marginRight: 3 }} /> Add Version</button>
        </div>
        {specVersions && <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '0 0 12px' }}>Version per spec, kept from your import: {specVersions}</p>}
        {levelVersions && <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', margin: '0 0 12px' }}>Version per level, kept from your import: {levelVersions}</p>}

        {/* Version tabs — click to switch, separate name field */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 0, flexWrap: 'wrap' }}>
          {activeSeq.versions.map((ver) => (
            <div key={ver.id} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', background: ver.id === activeVerId ? 'var(--bg-primary)' : 'var(--bg-tertiary)', border: `0.5px solid ${ver.id === activeVerId ? 'var(--accent)' : 'var(--border)'}`, borderBottom: ver.id === activeVerId ? '0.5px solid var(--bg-primary)' : undefined, borderRadius: 'var(--radius-sm) var(--radius-sm) 0 0', cursor: 'pointer' }} onClick={() => setActiveVerId(ver.id)}>
              {ver.id === activeVerId
                ? <input value={ver.name} onChange={e => { updateVer({ ...ver, name: e.target.value }) }} onClick={e => e.stopPropagation()} title="Rename" style={{ ...S.input(), fontSize: 'var(--text-xs)', padding: '2px 6px', width: Math.max(60, ver.name.length * 7 + 16), background: 'transparent' }} />
                : <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)' }}>{ver.name || 'Version'}</span>
              }
              <button onClick={e => { e.stopPropagation(); cloneVersion(ver.id) }} style={S.iconBtn()} title="Clone version"><CopyIcon size={14} /></button>
              {activeSeq.versions.length > 1 && <button onClick={e => { e.stopPropagation(); deleteVersion(ver.id) }} style={S.iconBtn(true)} title="Delete version"><Trash2 size={14} /></button>}
            </div>
          ))}
        </div>

        {activeVer && (
          <div style={{ border: '0.5px solid var(--accent)', borderRadius: '0 var(--radius-md) var(--radius-md) var(--radius-md)', padding: '14px' }}>
            <PatchContext.Provider value={patchForSequence(activeSeq, model.exportMeta.wowPatch)}>
              <VersionPanel version={activeVer} onUpdate={updateVer} startLateUpdate={startLateUpdate} classId={activeSeq.classId} />
            </PatchContext.Provider>
          </div>
        )}
      </div>

      <ProblemBar />

      {/* Build warnings */}
      {warnings.length > 0 && (
        <div data-wb-problem="list" style={{ marginTop: 12, padding: '12px 16px', background: 'rgba(255,180,0,0.07)', border: '0.5px solid rgba(255,180,0,0.25)', borderRadius: 'var(--radius-lg)' }}>
          <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: '#c8960c', marginBottom: 6 }}>Check these before you copy</p>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 6 }}>These update as you build. Each one is something that won&apos;t come through in your export the way you see it on screen.</p>
          {warnings.map((w, i) => <p key={i} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>• {typeof w === 'string' ? w : (w as any).message || JSON.stringify(w)}</p>)}
        </div>
      )}

      {/* Debug warnings */}
      {debugWarnings.length > 0 && (
        <div style={{ marginTop: 12, padding: '12px 16px', background: 'rgba(192,57,43,0.07)', border: '0.5px solid rgba(192,57,43,0.3)', borderRadius: 'var(--radius-lg)' }}>
          <p style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: '#c0392b', marginBottom: 6 }}>Character limit issues</p>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 6 }}>A step can hold 255 characters, and your Key Press, Key Release and any If condition around it all count. Shorten whatever is listed here.</p>
          {debugWarnings.map((w, i) => (
            <p key={i} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <span style={{ color: '#c0392b', fontWeight: 500 }}>• {w.path}</span>: {w.message}
            </p>
          ))}
        </div>
      )}
{showAuthModal && (
        <div onClick={() => setShowAuthModal(false)} className="wb-modal" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 24, overflowY: 'auto' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 400, margin: 'auto', background: 'var(--bg-primary)', borderRadius: 'var(--radius-xl)', overflow: 'hidden', position: 'relative' }}>
            <button className="wb-modal-close" onClick={() => setShowAuthModal(false)} aria-label="Close" style={{ position: 'absolute', top: 8, right: 8, zIndex: 2, display: 'none', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: '50%', border: '0.5px solid var(--border-strong)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: 18, cursor: 'pointer' }}>&times;</button>
            <AuthForm mode="login" onSuccess={(u: any) => { setUser(u); setShowAuthModal(false) }} />
          </div>
        </div>
      )}
    </div>
    </PatchContext.Provider>
  )
}
