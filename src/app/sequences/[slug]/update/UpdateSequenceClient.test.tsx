import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The update form, driven without a browser in the way of src/app/post/page.test.tsx:
// the state is kept in a list, so the test can call the form, use the handlers of the
// elements it returns, and read what it sends to the database.
const hooks = vi.hoisted(() => {
  const cells: any[] = []
  let at = 0
  return {
    reset: () => { cells.length = 0 },
    render<T>(form: () => T): T {
      at = 0
      return form()
    },
    useState(initial: unknown) {
      const i = at++
      if (!(i in cells)) cells[i] = typeof initial === 'function' ? initial() : initial
      return [cells[i], (next: unknown) => { cells[i] = typeof next === 'function' ? next(cells[i]) : next }]
    },
    useRef(initial: unknown) {
      const i = at++
      return (cells[i] ??= { current: initial })
    },
  }
})
vi.mock('react', async original => ({
  ...await original<typeof import('react')>(), useState: hooks.useState, useRef: hooks.useRef,
}))

const rpc = vi.hoisted(() => vi.fn(async (..._call: [string, Record<string, any>]) => ({ error: null })))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc }) }))
vi.mock('next/navigation', () => ({ useParams: () => ({ slug: 'bear' }), useRouter: () => ({ push: () => {} }) }))
vi.mock('@/lib/useUsernameGate', () => ({ useUsernameGate: () => ({ checkGate: async () => ({ ok: true }) }) }))
vi.mock('@/lib/notify-discord', () => ({ notifyDiscord: () => {} }))

const { default: UpdateSequenceClient } = await import('./UpdateSequenceClient')

function find(node: any, match: (element: any) => boolean): any {
  if (Array.isArray(node)) return node.map(child => find(child, match)).find(Boolean)
  if (!node?.props) return undefined
  return match(node) ? node : find(node.props.children, match)
}
const defaults = {
  versionLabel: 'v2', gripString: '', heroTalent: '', contentType: 'raid', stepFunction: 'Sequential', gripVersion: '',
  talentString: '', warcraftlogsUrl: '', performanceNotes: '', isCollection: false, collectionEntries: null,
}
const form = () => hooks.render(() => UpdateSequenceClient({
  initial: { sequence: { id: 's', title: 'Bear' }, currentVersion: { version_number: 1, version_label: 'v1' } } as any,
  user: { id: 'u' },
  defaults,
}))
const box = (placeholder: string) => find(form(), element => element.type === 'textarea' && element.props.placeholder.startsWith(placeholder))
const stepsBox = () => box('/targetenemy')
const button = (label: string) => find(form(), element => element.type === 'button' && element.props.children === label)
const type = (element: any, value: string) => element.props.onChange({ target: { value } })
const publish = async () => {
  type(box('e.g. Replaced'), 'New steps')
  await button('Publish version').props.onClick()
  const [name, sent] = rpc.mock.lastCall!
  expect(name).toBe('publish_sequence_version')
  return { steps: sent.p_raw_steps, actions: sent.p_actions }
}

const steps = [
  { number: 1, text: '#showtooltip\n/use 13\n/cast One', chars: 30 },
  { number: 2, text: '/cast Off', chars: 9, disabled: true },
  { number: 3, text: '/cast Two', chars: 9 },
]
const actions = [{ index: 1, kind: 'Step', depth: 0, label: 'Step', text: '/cast One' }]
const decoded = { name: 'Bear', steps, versions: [{ actions }] }
const answer = (sequences: unknown[]) => vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ sequences }) }))

const decodeOne = async () => {
  answer([decoded])
  type(box('Paste your GRIP'), '!GRIP1!x')
  await vi.advanceTimersByTimeAsync(800)
}
const pickOne = async () => {
  answer([{ name: 'Cat', steps: [] }, decoded])
  type(box('Paste your GRIP'), '!GRIP1!x')
  await vi.advanceTimersByTimeAsync(800)
  button('Bear').props.onClick()
  await vi.advanceTimersByTimeAsync(0)
}

describe('the steps box of the update form', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  const ways: [string, () => Promise<void>][] = [['a decoded string', decodeOne], ['a sequence picked from several', pickOne]]

  it.each(ways)('publishes the steps that the box shows after one changed letter: %s', async (_name, fill) => {
    await fill()
    expect(stepsBox().props.value).toBe('#showtooltip\n+ /use 13\n+ /cast One\n/cast Two')
    type(stepsBox(), stepsBox().props.value.replace('Two', 'Twa'))
    expect(await publish()).toEqual({
      steps: [
        { index: 1, text: '#showtooltip\n/use 13\n/cast One', char_count: 30 },
        { index: 2, text: '/cast Twa', char_count: 9 },
      ],
      actions: null,
    })
  })

  it.each(ways)('publishes the decoded steps and their tree when nobody types in the box: %s', async (_name, fill) => {
    await fill()
    expect(await publish()).toEqual({ steps, actions })
  })

  const oneLine = { name: 'Bear', steps: [{ number: 1, text: '/cast One', chars: 9 }, steps[1], steps[2]], versions: [{ actions }] }
  it.each([['a decoded string', [oneLine]], ['a sequence picked from several', [{ name: 'Cat', steps: [] }, oneLine]]])('publishes a line typed below steps of one line as one more step: %s', async (_name, sequences) => {
    answer(sequences)
    type(box('Paste your GRIP'), '!GRIP1!x')
    await vi.advanceTimersByTimeAsync(800)
    if (sequences.length > 1) button('Bear').props.onClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(stepsBox().props.value).toBe('/cast One\n/cast Two')
    type(stepsBox(), `${stepsBox().props.value}\n/cast Three`)
    expect(await publish()).toEqual({
      steps: [
        { index: 1, text: '/cast One', char_count: 9 },
        { index: 2, text: '/cast Two', char_count: 9 },
        { index: 3, text: '/cast Three', char_count: 11 },
      ],
      actions: null,
    })
  })

  const middle = { name: 'Bear', steps: [
    { number: 1, text: '/cast One', chars: 9 },
    { number: 2, text: '/use 13\n/cast Two', chars: 17 },
    { number: 3, text: '/cast Three', chars: 11 },
  ], versions: [{ actions }] }
  it.each([['a decoded string', [middle]], ['a sequence picked from several', [{ name: 'Cat', steps: [] }, middle]]])('publishes a line typed below the last step as one more step when a step in the middle has several lines: %s', async (_name, sequences) => {
    answer(sequences)
    type(box('Paste your GRIP'), '!GRIP1!x')
    await vi.advanceTimersByTimeAsync(800)
    if (sequences.length > 1) button('Bear').props.onClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(stepsBox().props.value).toBe('/cast One\n/use 13\n+ /cast Two\n/cast Three')
    type(stepsBox(), `${stepsBox().props.value}\n/cast Four`)
    expect(await publish()).toEqual({
      steps: [
        { index: 1, text: '/cast One', char_count: 9 },
        { index: 2, text: '/use 13\n/cast Two', char_count: 17 },
        { index: 3, text: '/cast Three', char_count: 11 },
        { index: 4, text: '/cast Four', char_count: 10 },
      ],
      actions: null,
    })
  })

  it('publishes each typed line as a step, also one with no mark in front', async () => {
    type(box('Paste your GRIP'), 'x')
    type(stepsBox(), '/cast One\nKill Command\n/cast Two')
    expect((await publish()).steps).toEqual([
      { index: 1, text: '/cast One', char_count: 9 },
      { index: 2, text: 'Kill Command', char_count: 12 },
      { index: 3, text: '/cast Two', char_count: 9 },
    ])
  })

  it('publishes no steps for an empty box', async () => {
    type(box('Paste your GRIP'), 'x')
    expect((await publish()).steps).toBeNull()
  })

  it('numbers typed lines from 1', async () => {
    type(box('Paste your GRIP'), 'x')
    type(stepsBox(), '/cast One\n/cast Two')
    expect((await publish()).steps).toEqual([
      { index: 1, text: '/cast One', char_count: 9 },
      { index: 2, text: '/cast Two', char_count: 9 },
    ])
  })
})

describe('a new version of a collection', () => {
  const before = { ...defaults }
  beforeEach(() => {
    vi.useFakeTimers()
    hooks.reset()
    rpc.mockClear()
    Object.assign(defaults, { isCollection: true, collectionEntries: [{ name: 'Old', steps: [], actions: null, stepFunction: 'Sequential', talent_string: '', checked: true }] })
  })
  afterEach(() => {
    Object.assign(defaults, before)
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('stores the steps of each tab with the names that the sequence page reads', async () => {
    answer([decoded, { ...decoded, name: 'Cat' }])
    type(box('Paste'), '!GRIP1!x')
    await vi.advanceTimersByTimeAsync(800)
    await publish()
    expect(JSON.parse(rpc.mock.lastCall![1].p_collection_sequences).map((s: any) => [s.name, s.steps])).toEqual(['Bear', 'Cat'].map(name => [name, [
      { index: 1, text: '#showtooltip\n/use 13\n/cast One', char_count: 30 },
      { index: 2, text: '/cast Off', char_count: 9, disabled: true },
      { index: 3, text: '/cast Two', char_count: 9 },
    ]]))
  })
})
