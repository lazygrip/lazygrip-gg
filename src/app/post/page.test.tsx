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
// What the database gives back. A test can put another row, or more drafts, in its place.
let stored: Array<Record<string, unknown>> = [row]
const { supabase, rpc } = vi.hoisted(() => {
  const rpc = vi.fn(async (..._call: [string, Record<string, any>]) => ({ data: null, error: null }))
  const query: any = { select: () => query, eq: () => query, order: async () => ({ data: stored, error: null }), single: async () => ({ data: stored[0], error: null }) }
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

describe('a collection that is decoded in the edit form', () => {
  it('stores the steps of each tab with the names that the sequence page reads', async () => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
    form()
    await vi.advanceTimersByTimeAsync(0)
    const steps = [{ number: 1, text: '/cast One', chars: 9 }, { number: 2, text: '/cast Off', chars: 9, disabled: true }]
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ sequences: [{ name: 'Bear', steps }, { name: 'Cat', steps }] }) }))
    find(form(), element => element.type === 'textarea' && element.props.placeholder.startsWith('Paste your GRIP1')).props.onChange({ target: { value: '!GRIP1!new' } })
    form()
    await vi.advanceTimersByTimeAsync(800)
    await saveChanges()
    const stored = [{ index: 1, text: '/cast One', char_count: 9 }, { index: 2, text: '/cast Off', char_count: 9, disabled: true }]
    expect(JSON.parse(rpc.mock.lastCall![1].p_collection_sequences).map((s: any) => [s.name, s.steps])).toEqual([['Bear', stored], ['Cat', stored]])
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
})

describe('one changed letter in a box with steps of several lines', () => {
  const stored = row.raw_steps
  const lines = [
    { index: 1, text: '#showtooltip\n/use 13\n/say one', char_count: 29 },
    { index: 2, text: '/say off', char_count: 8, disabled: true },
    { index: 3, text: '/say two', char_count: 8 },
  ]
  const open = async () => {
    hooks.reset()
    form()
    await vi.advanceTimersByTimeAsync(0)
  }
  beforeEach(() => {
    vi.useFakeTimers()
    rpc.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    row.raw_steps = stored
    address.query = 'edit=s&mode=edit'
  })

  const changeOneLetter = async (save: () => unknown) => {
    expect(stepsBox().props.value).toBe('#showtooltip\n+ /use 13\n+ /say one\n/say two')
    stepsBox().props.onChange({ target: { value: stepsBox().props.value.replace('two', 'twa') } })
    form()
    await save()
    const { steps, actions, count } = written()
    expect({ steps, actions, count }).toEqual({
      steps: [lines[0], { index: 2, text: '/say twa', char_count: 8 }],
      actions: null,
      count: 2,
    })
  }

  it.each([['autosave', autosave], ['Save changes', saveChanges]])('keeps the steps of a decoded string: %s', async (_name, save) => {
    await open()
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({
      sequences: [{ name: 'Bear', steps: lines.map(({ index, char_count, ...step }) => ({ ...step, number: index, chars: char_count })) }],
    }) }))
    find(form(), element => element.type === 'textarea' && element.props.placeholder.startsWith('Paste your GRIP1')).props.onChange({ target: { value: '!GRIP1!y' } })
    form()
    await vi.advanceTimersByTimeAsync(800)
    await changeOneLetter(save)
  })

  it.each([['autosave', autosave], ['Save changes', saveChanges]])('stores the decoded steps when nobody types in the box: %s', async (_name, save) => {
    await open()
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({
      sequences: [{ name: 'Bear', steps: lines.map(({ index, char_count, ...step }) => ({ ...step, number: index, chars: char_count })) }],
    }) }))
    find(form(), element => element.type === 'textarea' && element.props.placeholder.startsWith('Paste your GRIP1')).props.onChange({ target: { value: '!GRIP1!y' } })
    form()
    await vi.advanceTimersByTimeAsync(800)
    form()
    rpc.mockClear()
    await save()
    expect(written().steps).toEqual(lines)
  })

  it.each([['autosave', autosave], ['Save changes', saveChanges]])('keeps the steps of a post that is opened for an edit: %s', async (_name, save) => {
    row.raw_steps = lines
    await open()
    await changeOneLetter(save)
  })

  it('keeps the steps of a draft that is opened again', async () => {
    row.raw_steps = lines
    address.query = ''
    await open()
    await changeOneLetter(autosave)
  })
})

describe('steps that hold a line --- from an earlier edit', () => {
  const stored = row.raw_steps
  beforeEach(() => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
    row.raw_steps = [
      { index: 1, text: '/use 13\n---', char_count: 11 },
      { index: 2, text: '/say two', char_count: 8 },
    ]
  })
  afterEach(() => {
    vi.useRealTimers()
    row.raw_steps = stored
    address.query = 'edit=s&mode=edit'
  })

  it.each([
    ['a post, autosave', 'edit=s&mode=edit', autosave],
    ['a post, Save changes', 'edit=s&mode=edit', saveChanges],
    ['a draft, autosave', '', autosave],
  ])('lose it with the next change in the box: %s', async (_name, query, save) => {
    address.query = query
    form()
    await vi.advanceTimersByTimeAsync(0)
    expect(stepsBox().props.value).toBe('/use 13\n+ ---\n/say two')
    stepsBox().props.onChange({ target: { value: stepsBox().props.value.replace('two', 'twa') } })
    form()
    await save()
    const { steps, count } = written()
    expect({ steps, count }).toEqual({
      steps: [{ index: 1, text: '/use 13', char_count: 7 }, { index: 2, text: '/say twa', char_count: 8 }],
      count: 2,
    })
  })
})

describe('a line typed below steps of one line', () => {
  const stored = row.raw_steps
  const open = async (query: string) => {
    address.query = query
    form()
    await vi.advanceTimersByTimeAsync(0)
  }
  beforeEach(() => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
    row.raw_steps = [...stored, { index: 3, text: '/say two', char_count: 8 }]
  })
  afterEach(() => {
    vi.useRealTimers()
    row.raw_steps = stored
    address.query = 'edit=s&mode=edit'
  })

  it.each([
    ['a post, autosave', 'edit=s&mode=edit', autosave, 'update_sequence_metadata'],
    ['a post, Save changes', 'edit=s&mode=edit', saveChanges, 'update_sequence_metadata'],
    ['a draft, autosave', '', autosave, 'update_draft_sequence'],
  ])('is saved as one more step: %s', async (_name, query, save, name) => {
    await open(query)
    expect(stepsBox().props.value).toBe('/say one\n/say two')
    stepsBox().props.onChange({ target: { value: `${stepsBox().props.value}\n/say three` } })
    form()
    await save()
    expect(written()).toEqual({
      name,
      steps: [
        { index: 1, text: '/say one', char_count: 8 },
        { index: 2, text: '/say two', char_count: 8 },
        { index: 3, text: '/say three', char_count: 10 },
      ],
      actions: null,
      count: 3,
    })
  })
})

describe('a line typed below steps of which one has several lines', () => {
  const stored = row.raw_steps
  const middle = [
    { index: 1, text: '/say one', char_count: 8 },
    { index: 2, text: '/use 13\n/say two', char_count: 16 },
    { index: 3, text: '/say three', char_count: 10 },
  ]
  const open = async (query: string) => {
    address.query = query
    row.raw_steps = middle
    form()
    await vi.advanceTimersByTimeAsync(0)
  }
  const decode = async () => {
    form()
    await vi.advanceTimersByTimeAsync(0)
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({
      sequences: [{ name: 'Bear', steps: middle.map(({ index, text, char_count }) => ({ number: index, text, chars: char_count })) }],
    }) }))
    find(form(), element => element.type === 'textarea' && element.props.placeholder.startsWith('Paste your GRIP1')).props.onChange({ target: { value: '!GRIP1!y' } })
    form()
    await vi.advanceTimersByTimeAsync(800)
  }
  beforeEach(() => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    row.raw_steps = stored
    address.query = 'edit=s&mode=edit'
  })

  it.each([
    ['a post, autosave', () => open('edit=s&mode=edit'), autosave, 'update_sequence_metadata'],
    ['a post, Save changes', () => open('edit=s&mode=edit'), saveChanges, 'update_sequence_metadata'],
    ['a draft, autosave', () => open(''), autosave, 'update_draft_sequence'],
    ['a decoded string, autosave', decode, autosave, 'update_sequence_metadata'],
    ['a decoded string, Save changes', decode, saveChanges, 'update_sequence_metadata'],
  ])('is saved as one more step: %s', async (_name, fill, save, name) => {
    await fill()
    expect(stepsBox().props.value).toBe('/say one\n/use 13\n+ /say two\n/say three')
    stepsBox().props.onChange({ target: { value: `${stepsBox().props.value}\n/say new` } })
    form()
    await save()
    expect(written()).toEqual({ name, steps: [...middle, { index: 4, text: '/say new', char_count: 8 }], actions: null, count: 4 })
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

const heroSelect = () => find(form(), element => element.props.label === 'Hero talent').props.children
const heroOptions = () => heroSelect().props.children.flat().filter(Boolean).map((option: any) => [option.props.value, option.props.children])
const empty = ['', 'Select hero talent...']
const own = (name: string) => [name, name]

describe.each([
  ['the edit of a published sequence, autosave', 'edit=s&mode=edit', 1, 'update_sequence_metadata', autosave],
  ['the edit of a published sequence, Save changes', 'edit=s&mode=edit', 1, 'update_sequence_metadata', saveChanges],
  ['the only draft', '', 1, 'update_draft_sequence', autosave],
  ['a draft from its link', 'draftId=s', 1, 'update_draft_sequence', autosave],
  ['a draft from the list of drafts', '', 2, 'update_draft_sequence', autosave],
])('the saved hero talent in the form: %s', (_name, query, rows, call, save) => {
  async function load(changes: Record<string, unknown>) {
    const saved = { ...row, class_id: 3, spec_name: 'Survival', ...changes }
    stored = rows === 1 ? [saved] : [saved, { ...saved, id: 't' }]
    form()
    await vi.advanceTimersByTimeAsync(0)
    if (rows > 1) await find(form(), element => element.type === 'button' && element.props.children === 'Resume').props.onClick()
  }
  // The save of a draft sends the game version in a call of its own after this one.
  async function saved() {
    form()
    await save()
    const [name, sent] = rpc.mock.calls.findLast(sending => 'p_hero_talent' in sending[1])!
    return { name, title: sent.p_title, talent: sent.p_hero_talent }
  }
  beforeEach(() => {
    vi.useFakeTimers()
    address.query = query
    hooks.reset()
    rpc.mockClear()
  })
  afterEach(() => { vi.useRealTimers(); address.query = 'edit=s&mode=edit'; stored = [row] })

  it('shows and saves one that the spec does not have', async () => {
    await load({ hero_talent: 'Dark Ranger' })
    expect(heroSelect().props.value).toBe('Dark Ranger')
    expect(heroOptions()).toEqual([empty, own('Dark Ranger'), own('Pack Leader'), own('Sentinel')])
    titleBox().props.onChange({ target: { value: 'Bear two' } })
    expect(await saved()).toEqual({ name: call, title: 'Bear two', talent: 'Dark Ranger' })
  })

  it('drops it from the list when the author picks another one', async () => {
    await load({ hero_talent: 'Dark Ranger' })
    expect(heroOptions()).toContainEqual(own('Dark Ranger'))
    heroSelect().props.onChange({ target: { value: 'Sentinel' } })
    expect(heroSelect().props.value).toBe('Sentinel')
    expect(heroOptions()).toEqual([empty, own('Pack Leader'), own('Sentinel')])
    expect(await saved()).toEqual({ name: call, title: 'Bear', talent: 'Sentinel' })
  })

  it('has one of the spec only once', async () => {
    await load({ hero_talent: 'Pack Leader' })
    expect(heroSelect().props.value).toBe('Pack Leader')
    expect(heroOptions()).toEqual([empty, own('Pack Leader'), own('Sentinel')])
  })

  it('shows a text of the update form whole', async () => {
    await load({ hero_talent: 'Sentinel for raid' })
    expect(heroSelect().props.value).toBe('Sentinel for raid')
    expect(heroOptions()).toEqual([empty, own('Sentinel for raid'), own('Pack Leader'), own('Sentinel')])
  })

  it('shows it in the disabled select when there is no spec', async () => {
    await load({ spec_name: null, hero_talent: 'Dark Ranger' })
    expect(heroSelect().props.disabled).toBe(true)
    expect(heroSelect().props.value).toBe('Dark Ranger')
    expect(heroOptions()).toEqual([['', 'Select a spec first...'], own('Dark Ranger')])
  })
})
