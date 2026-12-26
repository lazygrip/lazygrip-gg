import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The edit path of the post form, driven without a browser. React's hooks are replaced
// here by a small version that keeps the state in a list, so the test can call the form,
// use the handlers of the elements it returns, and read what it sends to the database.
// As in React, every render makes new functions that see the state of that render.
const hooks = vi.hoisted(() => {
  const cells: any[] = []
  let at = 0
  let changed = false
  let effects: Array<() => unknown> = []
  return {
    reset: () => { cells.length = 0 },
    render<T>(form: () => T): T {
      let output: T
      do {
        at = 0
        changed = false
        effects = []
        output = form()
        effects.forEach(run => run())
      } while (changed)
      return output
    },
    useState(initial: unknown) {
      const i = at++
      if (!(i in cells)) cells[i] = typeof initial === 'function' ? initial() : initial
      return [cells[i], (next: unknown) => {
        const value = typeof next === 'function' ? next(cells[i]) : next
        changed ||= !Object.is(value, cells[i])
        cells[i] = value
      }]
    },
    useRef(initial: unknown) {
      const i = at++
      return (cells[i] ??= { current: initial })
    },
    useEffect(run: () => unknown, deps: unknown[]) {
      const i = at++
      if (!cells[i] || deps.some((dep, n) => !Object.is(dep, cells[i][n]))) effects.push(run)
      cells[i] = deps
    },
  }
})
vi.mock('react', async original => ({
  ...await original<typeof import('react')>(), useState: hooks.useState, useRef: hooks.useRef, useEffect: hooks.useEffect,
}))

const row = {
  id: 's', slug: 'bear', title: 'Bear', class_id: 11, spec_name: 'Guardian', content_type: 'raid', grip_string: '!GRIP1!x',
  raw_steps: [
    { index: 1, text: '/say one', char_count: 8 },
    { index: 2, text: '/say off', char_count: 8, disabled: true },
  ],
  actions: [
    { index: 1, kind: 'Step', depth: 0, label: 'Step', text: '/say one' },
    { index: 2, kind: 'Step', depth: 0, label: 'Step', text: '/say off', disabled: true },
  ],
}
const { supabase, rpc } = vi.hoisted(() => {
  const rpc = vi.fn(async (..._call: [string, Record<string, any>]) => ({ data: null, error: null }))
  const query: any = { select: () => query, eq: () => query, order: async () => ({ data: [row], error: null }), single: async () => ({ data: row, error: null }) }
  return { rpc, supabase: { rpc, from: () => query, auth: { getUser: async () => ({ data: { user: { id: 'u' } } }) } } }
})
vi.mock('@/lib/supabase/client', () => ({ createClient: () => supabase }))
const address = vi.hoisted(() => ({ query: 'edit=s&mode=edit' }))
vi.mock('next/navigation', () => {
  const router = { push: () => {} }
  return { useRouter: () => router, useSearchParams: () => new URLSearchParams(address.query) }
})
vi.mock('@/lib/useUsernameGate', () => ({ useUsernameGate: () => ({ checkGate: async () => ({ ok: true }) }) }))
vi.mock('@/lib/notify-discord', () => ({ notifyDiscord: () => {} }))
vi.mock('@/components/editor/TiptapEditor', () => ({ default: () => null }))

const { default: PostPage } = await import('./page')
// PostPage holds the form in a Suspense and in a component that gives it a key.
const PostForm = ((PostPage() as any).props.children.type() as any).type as () => any

function find(node: any, match: (element: any) => boolean): any {
  if (Array.isArray(node)) return node.map(child => find(child, match)).find(Boolean)
  if (!node?.props) return undefined
  return match(node) ? node : find(node.props.children, match)
}
const form = () => hooks.render(PostForm)
const stepsBox = () => find(form(), element => element.type === 'textarea' && element.props.rows === 8)
const titleBox = () => find(form(), element => element.type === 'input' && element.props.required)
const written = () => {
  const [name, sent] = rpc.mock.calls.findLast(call => 'p_raw_steps' in call[1])!
  return { name, steps: JSON.parse(sent.p_raw_steps), actions: JSON.parse(sent.p_actions), count: sent.p_step_count }
}
const autosave = () => vi.advanceTimersByTimeAsync(800)
const saveChanges = () => find(form(), element => element.type === 'form').props.onSubmit()

describe('the edit form of a published sequence', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
    form()
    await vi.advanceTimersByTimeAsync(0)
  })
  afterEach(() => { vi.useRealTimers() })

  it.each([['autosave', autosave], ['Save changes', saveChanges]])('keeps the switched-off step and the tree when the steps text is not changed: %s', async (_name, save) => {
    expect(stepsBox().props.value).toBe('/say one')
    titleBox().props.onChange({ target: { value: 'Bear two' } })
    form()
    await save()
    expect(rpc.mock.lastCall![1].p_title).toBe('Bear two')
    expect(written()).toEqual({ name: 'update_sequence_metadata', steps: row.raw_steps, actions: row.actions, count: 1 })
  })

  it.each([['autosave', autosave], ['Save changes', saveChanges]])('writes the typed steps without a tree after one change of the steps text: %s', async (_name, save) => {
    stepsBox().props.onChange({ target: { value: '/say typed\n/say more' } })
    form()
    await save()
    expect(written()).toEqual({
      name: 'update_sequence_metadata',
      steps: [{ index: 1, text: '/say typed', char_count: 10 }, { index: 2, text: '/say more', char_count: 9 }],
      actions: null,
      count: 2,
    })
  })
})

describe('a draft that is opened again', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    address.query = ''
    hooks.reset()
    rpc.mockClear()
    form()
    await vi.advanceTimersByTimeAsync(0)
  })
  afterEach(() => { vi.useRealTimers(); address.query = 'edit=s&mode=edit' })

  it('saves the typed steps after one change of the steps text', async () => {
    expect(stepsBox().props.value).toBe('/say one')
    stepsBox().props.onChange({ target: { value: '/say typed' } })
    form()
    await autosave()
    expect(written()).toEqual({
      name: 'update_draft_sequence',
      steps: [{ index: 1, text: '/say typed', char_count: 10 }],
      actions: null,
      count: 1,
    })
  })
})
