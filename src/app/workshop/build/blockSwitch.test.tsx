import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import { encodeEMSExport } from '@/lib/workshop/emsEncoder'
import { decodeExport } from '@/lib/workshop/exportDecode'

// These click the buttons of the real builder page. The repo has no browser test library, so
// the page is rendered to HTML and the few hooks it uses are kept here between two renders.
// The build and import requests are answered by the real builder and the real importer.

const hooks = vi.hoisted(() => ({
  slots: [] as any[],
  at: 0,
  dirty: false,
  effects: [] as Array<() => void>,
  elements: [] as Array<{ type: string; props: any }>,
}))

vi.mock('react', async original => {
  const slot = (make: () => any) => {
    const i = hooks.at++
    return (hooks.slots[i] ??= make())
  }
  return {
    ...(await original<typeof import('react')>()),
    useState: (first: any) => {
      const cell = slot(() => ({ value: typeof first === 'function' ? first() : first }))
      return [cell.value, (next: any) => { cell.value = typeof next === 'function' ? next(cell.value) : next; hooks.dirty = true }]
    },
    useRef: (first: any) => slot(() => ({ current: first })),
    useEffectEvent: (fn: any) => fn,
    useEffect: (run: () => any, deps?: any[]) => {
      const cell = slot(() => ({}))
      if (cell.deps && deps && deps.every((d, i) => Object.is(d, cell.deps[i]))) return
      cell.deps = deps
      hooks.effects.push(() => { cell.stop?.(); cell.stop = run() })
    },
  }
})
vi.mock('react/jsx-dev-runtime', async original => {
  const real = await original<any>()
  return {
    ...real,
    jsxDEV: (type: any, props: any, ...rest: any[]) => {
      if (typeof type === 'string') hooks.elements.push({ type, props })
      return real.jsxDEV(type, props, ...rest)
    },
  }
})
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }))
vi.mock('@/components/auth/AuthForm', () => ({ default: () => null }))
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => true, getClientIp: () => '' }))
// It measures the screen. What it counts is the data-wb-problem marks, and those are read below.
vi.mock('./ProblemBar', () => ({ default: () => null }))

vi.stubEnv('LAZYGRIP_AUTHOR_LOCK_SECRET', 'test-secret-for-block-switch')
const { buildGripFromModel } = await import('@/lib/workshop/gripBuilder')
const { POST: importRoute } = await import('@/app/api/workshop/import/route')
const { default: WorkshopBuildPage } = await import('./page')

type Raw = Record<string, unknown>
const step = (macro: string, more: Raw = {}): Raw => ({ type: 'action', macro, ...more })
const loop = (children: Raw[], more: Raw = {}): Raw => ({ type: 'loop', stepFunction: 'Sequential', repeat: 1, children, ...more })
const when = (yes: Raw[], no: Raw[], more: Raw = {}): Raw => ({ type: 'if', variable: 'combat', children: [yes, no], ...more })
const pause = (more: Raw = {}): Raw => ({ type: 'pause', clicks: 3, ...more })
const embed = (more: Raw = {}): Raw => ({ type: 'embed', sequence: 'OTHER', ...more })
const off = { disabled: true }
const LONG = `/cast ${'a'.repeat(260)}`

const importAnswer = async (body: any) => (await importRoute({ headers: new Headers(), json: async () => body } as any)).json()

let html = ''
let pageSlots = 0
let answerBuild: (body: any) => Promise<any>
let answerConvert: (body: any) => Promise<any>

function render() {
  for (let i = 0; i === 0 || hooks.dirty; i++) {
    if (i > 20) throw new Error('The page keeps changing.')
    hooks.at = 0
    hooks.dirty = false
    hooks.elements = []
    html = renderToStaticMarkup(<WorkshopBuildPage />)
    hooks.effects.splice(0).forEach(run => run())
  }
}
// Long enough for the build (450 ms) and for the check of the step texts (700 ms).
async function settle(ms = 1000) {
  render()
  await vi.advanceTimersByTimeAsync(ms)
  render()
}
// Blocks came or went, so what the old ones kept is dropped. The page keeps its own.
function forgetBlocks() { hooks.slots.length = pageSlots }

const all = (type: string, test: (props: any) => boolean) => hooks.elements.filter(e => e.type === type && test(e.props)).map(e => e.props)
const buttons = (title: string) => all('button', p => p.title === title)
const switches = () => all('button', p => p['aria-label'] === 'Block on')
const states = () => switches().map(p => p['aria-pressed'])
const flip = (i: number) => { switches()[i].onClick(); render() }
const words = () => html.replace(/<style>[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const times = (text: string, part: string) => text.split(part).length - 1
const dimmed = () => times(html, 'class="wb-off"')
const badges = () => times(html, '>Off</span>')
const problems = () => times(html, 'data-wb-problem')
const exported = () => all('input', p => String(p.placeholder).startsWith('Export updates'))[0].value as string
const wire = () => (decodeExport(exported()).sequences[0] as any).versions[0].source.actions as any[]

async function paste(code: string) {
  if (!all('textarea', p => String(p.placeholder).startsWith('Paste')).length) {
    all('button', p => Array.isArray(p.children) && p.children.includes(' Import macro or export'))[0].onClick()
    forgetBlocks()
    render()
  }
  all('textarea', p => String(p.placeholder).startsWith('Paste'))[0].onChange({ target: { value: code } })
  render()
  await all('button', p => p.children === 'Import into builder')[0].onClick()
  forgetBlocks()
  await settle()
}
const show = (...actions: Raw[]) => paste(encodeEMSExport({ format: 'GRIP-EMS', version: 5, name: 'T', sequence: { versions: [{ actions }] } }, '!GRIP1!'))

beforeEach(async () => {
  vi.useFakeTimers()
  hooks.slots = []
  const page = { addEventListener() {}, removeEventListener() {}, confirm: () => true, location: { href: 'https://lazygrip.net/workshop/build' } }
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', page)
  vi.stubGlobal('sessionStorage', { getItem: () => null, removeItem() {} })
  answerBuild = async body => buildGripFromModel(body)
  vi.stubGlobal('fetch', async (url: string, init: any) => {
    const body = JSON.parse(init.body)
    if (url.endsWith('/convert-spell-texts')) return answerConvert(body)
    try {
      const data = url.endsWith('/build') ? await answerBuild(body)
        : url.endsWith('/import') ? await importAnswer(body)
          : { results: body.steps.map((text: string) => (text.includes('nosuch') ? [{ rule: 'condition-unknown', tier: 'error', title: 'Unknown condition', detail: text, why: '', fix: '', tested: true }] : [])) }
      return { ok: true, json: async () => data }
    } catch (error) {
      return { ok: false, json: async () => ({ error: (error as Error).message }) }
    }
  })
  hooks.at = 0
  renderToStaticMarkup(<WorkshopBuildPage />)
  pageSlots = hooks.at
  hooks.effects.splice(0)
  hooks.slots = []
  await settle()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('the switch of a block', () => {
  const kinds: Array<[string, Raw]> = [
    ['Step', step('/say x')], ['Loop', loop([step('/say x')])], ['Pause', pause()], ['If', when([step('/say x')], [])], ['Embed', embed()],
  ]
  const places: Array<[string, (block: Raw) => Raw, (actions: any[]) => any]> = [
    ['the sequence', block => block, a => a[1]],
    ['a loop', block => loop([block]), a => a[1].children[0]],
    ['Then', block => when([block], []), a => a[1].children[0][0]],
    ['Else', block => when([], [block]), a => a[1].children[1][0]],
  ]
  it.each(kinds.flatMap(([kind, block]) => places.map(([place, put, take]) => ({ kind, block, place, put, take }))))('turns a $kind in $place off and on again', async ({ block, place, put, take }) => {
    await show(step('/say first'), put(block))
    const before = wire()
    const at = place === 'the sequence' ? 1 : 2
    expect(states().every(Boolean)).toBe(true)
    expect([dimmed(), badges()]).toEqual([0, 0])

    flip(at)
    expect(states().map((on, i) => (on ? -1 : i)).filter(i => i >= 0)).toEqual([at])
    expect(switches()[at].title).toBe('Switch on')
    expect([dimmed(), badges()]).toEqual([1, 1])
    await settle()
    expect(take(wire()).disabled).toBe(true)

    flip(at)
    expect([dimmed(), badges()]).toEqual([0, 0])
    await settle()
    expect(wire()).toEqual(before)
    expect(JSON.stringify(wire())).not.toContain('disabled')
  })

  it('keeps the own state of a step in a loop that is off, and dims them once', async () => {
    await show(loop([step('/say a'), step('/say b')]))
    flip(2)
    flip(0)
    expect(states()).toEqual([false, true, false])
    expect([dimmed(), badges()]).toEqual([1, 2])
    expect(times(words(), 'its characters count for nothing')).toBe(2)
    flip(0)
    expect(states()).toEqual([true, true, false])
    expect([dimmed(), badges()]).toEqual([1, 1])
    await settle()
    expect(wire()[0].children.map((c: any) => c.disabled)).toEqual([undefined, true])
  })

  it('copies the state to a clone, and each has its own switch after that', async () => {
    await show(step('/say a', off))
    buttons('Clone')[0].onClick()
    forgetBlocks()
    render()
    expect(states()).toEqual([false, false])
    flip(1)
    expect(states()).toEqual([false, true])
    await settle()
    expect(wire().map(a => a.disabled)).toEqual([true, undefined])
  })

  it('leaves the text of a switched-off step open to change', async () => {
    await show(step('/say a', off), step('/say b'))
    all('textarea', p => p.value === '/say a')[0].onChange({ target: { value: '/say changed', selectionStart: 12 } })
    await settle()
    expect(wire()[0]).toMatchObject({ macro: '/say changed', disabled: true })
  })

  it('switches an imported block on, and the export imports again with it on', async () => {
    await show(step('/say a', off), loop([step('/say b', off)], off))
    expect(states()).toEqual([false, false, false])
    flip(1)
    await settle()
    await paste(exported())
    expect(states()).toEqual([false, true, false])
  })
})

describe('an import', () => {
  it('shares no block id with a clone made after it', async () => {
    await show(step('/say a'), step('/say b'), step('/say c'))
    buttons('Clone')[0].onClick()
    forgetBlocks()
    render()
    const ids = [...html.matchAll(/data-rfd-draggable-id="([^"]+)"/g)].map(m => m[1])
    expect(ids).toHaveLength(4)
    expect(new Set(ids).size).toBe(4)
  })
})

describe('what follows the switch at once', () => {
  it.each<[string, Raw, number]>([
    ['the step', step(LONG), 1], ['a loop around it', loop([step(LONG)]), 1], ['an If around it', when([step(LONG)], []), 1],
  ])('the 255 limit goes away with %s', async (_name, block) => {
    await show(step('/say a'), block)
    expect(problems()).toBeGreaterThan(0)
    expect(words()).toContain('Character limit issues')
    flip(1)
    expect(problems()).toBe(0)
    expect(words()).not.toContain('Character limit issues')
    flip(1)
    expect(problems()).toBeGreaterThan(0)
  })

  it('a step note goes away, also when no other step is left to check', async () => {
    await show(step('/cast [nosuch] Fireball'))
    expect(words()).toContain('Unknown condition')
    flip(0)
    expect(words()).not.toContain('Unknown condition')
    flip(0)
    expect(words()).toContain('Unknown condition')
  })

  it('the warning about an If condition goes away with the If or the loop around it', async () => {
    await show(step('/say a'), loop([when([step('/say b')], [], { variable: 'combat;' })]))
    expect(problems()).toBeGreaterThan(0)
    for (const at of [1, 2]) {
      flip(at)
      expect(times(html, 'data-wb-problem=""') + times(html, 'data-wb-problem="true"')).toBe(0)
      await settle()
      expect(problems()).toBe(0)
      flip(at)
      await settle()
      expect(problems()).toBeGreaterThan(0)
    }
  })

  it('the length of the other branch follows a switched-off step', async () => {
    await show(when([step('/cast Mangle')], [step('/cast Thrash')]))
    expect(words()).toContain('joining Then and Else')
    flip(2)
    expect(words()).not.toContain('joining Then and Else')
    expect(words()).toContain('from the If condition')
  })

  it('a Pause counts its presses only while it plays', async () => {
    await show(step('/say a'), loop([{ type: 'pause', ms: 1000 }]))
    expect(words()).toContain('4 at 250 ms')
    for (const at of [1, 2]) {
      flip(at)
      expect(words()).not.toContain('at 250 ms')
      expect(words()).toContain('so it waits for nothing')
      expect(words()).not.toContain('in GRIP-EMS.')
      flip(at)
      expect(words()).toContain('4 at 250 ms')
    }
  })
})

describe('the sentence under the header of a loop', () => {
  const kept = 'This loop comes from a GSE string and keeps the order it had there.'
  const marked = { legacyOrder: true, repeat: 3 }
  it.each<[string, Raw, string, string]>([
    ['ReversePriority', marked, 'plays step 1, then 2 1, then 3 2 1 and so on, so the top steps come up most.', 'the bottom steps come up most'],
    ['Random', marked, 'plays the steps inside it once, in one mixed order that stays the same, whatever number of times you set.', 'picks any step'],
  ])('says how a marked %s loop plays, and the export keeps the mark', async (stepFunction, more, says, not) => {
    await show(loop([step('/say a'), step('/say b')], { stepFunction, ...more }))
    expect(words()).toContain(`${says} ${kept}`)
    expect(words()).not.toContain(not)
    expect(wire()[0]).toMatchObject({ stepFunction, legacyOrder: true, repeat: 3 })
  })

  it.each([
    ['ReversePriority', 'like Priority turned upside down, so the bottom steps come up most.'],
    ['Random', 'picks any step on each key press.'],
  ])('is the usual one for a %s loop without the mark', async (stepFunction, says) => {
    await show(loop([step('/say a'), step('/say b')], { stepFunction }))
    expect(words()).toContain(`Repeats the steps inside it as many times as you set. ${stepFunction}: ${says}`)
    expect(words()).not.toContain('GSE string')
    expect(wire()[0]).not.toHaveProperty('legacyOrder')
  })
})

describe('a sequence in which every block is off', () => {
  it('says that GRIP-EMS imports it and that the key does nothing', async () => {
    await show(step('/say a'), loop([step('/say b')]))
    expect(words()).not.toContain('Nothing here plays')
    flip(0)
    flip(1)
    await settle()
    expect(words()).toContain('GRIP-EMS still imports it, but the key does nothing until you switch a block on.')
    expect(wire().map(a => a.disabled)).toEqual([true, true])
    flip(0)
    await settle()
    expect(words()).not.toContain('Nothing here plays')
  })
})

describe('Use Spell IDs, while the answer is on its way', () => {
  const box = () => all('label', p => p.className === 'wb-spellids')[0].children[0].props
  const steps = () => all('textarea', p => p.placeholder === '/cast Spell Name').map(p => p.value)
  const type = (i: number, value: string) => {
    all('textarea', p => p.placeholder === '/cast Spell Name')[i].onChange({ target: { value, selectionStart: value.length } })
    render()
  }
  // For a click after which there are other blocks on the page.
  const press = (click: () => void) => { click(); forgetBlocks(); render() }
  const press1 = (title: string, i: number) => press(buttons(title)[i].onClick)
  const nameField = () => all('input', p => p['aria-label'] === 'Sequence name')[0]
  const openVersion = (name: string) => press(all('div', p => p.onClick && p.children?.[0]?.props?.children === name)[0].onClick)
  const names = () => all('option', p => typeof p.children === 'string').map(p => p.children)
  const showVersions = (versions: Raw[], more: Raw = {}) =>
    paste(encodeEMSExport({ format: 'GRIP-EMS', version: 5, name: 'T', sequence: { versions, ...more } }, '!GRIP1!'))

  const good = (body: any) => ({ ok: true, json: async () => ({ texts: body.texts.map((t: string) => t.replace('/cast ', '/cast id:')), spellIds: body.texts.map(() => null) }) })
  const refused = () => ({ ok: false, json: async () => ({ error: 'No.' }) })
  const offline = () => { throw new Error('offline') }

  // Ticks the box and holds the answer back. What it returns lets the answer through.
  function tick(answer: (body: any) => any = good) {
    let release = () => {}
    const held = new Promise<void>(done => { release = done })
    answerConvert = async body => { await held; return answer(body) }
    const done = box().onChange({ target: { checked: true } })
    return async () => { release(); await done; forgetBlocks(); await settle() }
  }

  it.each<[string, (body: any) => any, string]>([
    ['is good', good, '/cast id:'], ['is an error', refused, '/cast '], ['never comes', offline, '/cast '],
  ])('keeps what changed in the wait when the answer %s', async (_name, answer, cast) => {
    await show(step('/cast Keep'), step('/cast Typed'), step('/cast Off'), step('/cast Moved'), step('/cast Gone'))
    const arrive = tick(answer)
    type(1, '/cast Other')
    flip(2)
    press(all('button', p => p.children === '+ Step')[0].onClick)
    type(5, '/cast Keep')
    press1('Move up', 3)
    press1('Delete', 4)
    nameField().onChange({ target: { value: 'RENAMED' } })
    render()
    const stands = () => {
      expect(states()).toEqual([true, true, true, false, true])
      expect(nameField().value).toBe('RENAMED')
    }
    stands()
    expect(steps()).toEqual(['/cast Keep', '/cast Other', '/cast Moved', '/cast Off', '/cast Keep'])

    await arrive()
    stands()
    expect(steps()).toEqual([`${cast}Keep`, '/cast Other', `${cast}Moved`, `${cast}Off`, '/cast Keep'])
    expect(box().checked).toBe(true)
  })

  it('finds a step in a loop and under Then after the blocks around it moved', async () => {
    await show(loop([step('/cast A'), step('/cast B')]), when([step('/cast C'), step('/cast D')], [step('/cast E')]))
    const arrive = tick()
    type(1, '/cast Typed')
    press1('Move down', 1)
    type(3, '/cast Typed too')
    press1('Move up', 3)
    expect(steps()).toEqual(['/cast C', '/cast Typed too', '/cast E', '/cast Typed', '/cast A'])

    await arrive()
    expect(steps()).toEqual(['/cast id:C', '/cast Typed too', '/cast id:E', '/cast Typed', '/cast id:A'])
    expect(box().checked).toBe(true)
  })

  it('converts the version it was ticked in, and leaves the one that is open alone', async () => {
    await showVersions([{ name: 'First', actions: [step('/cast A')] }, { name: 'Second', actions: [step('/cast A')] }])
    const arrive = tick()
    openVersion('Second')
    press(all('button', p => p.children === '+ Step')[0].onClick)
    type(1, '/cast New')

    await arrive()
    expect(steps()).toEqual(['/cast A', '/cast New'])
    expect(box().checked).toBe(false)
    openVersion('First')
    expect(steps()).toEqual(['/cast id:A'])
    expect(box().checked).toBe(true)
  })

  it('brings no deleted version back', async () => {
    await showVersions([{ name: 'First', actions: [step('/cast A')] }, { name: 'Second', actions: [step('/cast B')] }])
    const arrive = tick()
    press(() => buttons('Delete version')[0].onClick({ stopPropagation() {} }))
    await arrive()
    expect(names()).not.toContain('First')
    expect(steps()).toEqual(['/cast B'])
    expect(box().checked).toBe(false)
  })

  it('brings no deleted sequence back', async () => {
    await show(step('/cast A'))
    const arrive = tick()
    press(all('button', p => p.children?.[1] === ' New Sequence')[0].onClick)
    press(() => buttons('Delete sequence')[0].onClick({ stopPropagation() {} }))
    await arrive()
    expect(buttons('Clone sequence')).toHaveLength(1)
    expect(nameField().value).toBe('NEW_SEQUENCE')
    expect(box().checked).toBe(false)
  })

  // Every import numbers its ids from 1, so the next one has the same ids.
  it('leaves an import made in the wait alone', async () => {
    await show(step('/cast A'))
    const arrive = tick()
    await show(step('/cast A'), step('/cast B'))
    await arrive()
    expect(steps()).toEqual(['/cast A', '/cast B'])
    expect(box().checked).toBe(false)
  })

  it('leaves a builder that was reset in the wait alone', async () => {
    const reset = () => press(buttons('Reset builder to blank state')[0].onClick)
    const addStep = () => { press(all('button', p => p.children === '+ Step')[0].onClick); type(0, '/cast A') }
    reset()
    addStep()
    const arrive = tick()
    reset()
    addStep()
    await arrive()
    expect(steps()).toEqual(['/cast A'])
    expect(box().checked).toBe(false)
  })

  it('shows the versions per level of an import, and no line without them', async () => {
    const versions = [{ name: 'Leveling', actions: [step('/cast A')] }, { name: 'Raid', actions: [step('/cast B')] }]
    await showVersions(versions, { levelVersions: [{ min: 10, version: 1 }, { min: 40, version: 2, spell: 133 }] })
    expect(words()).toContain('Version per level, kept from your import: from level 10: Leveling, from level 40, once spell 133 is known: Raid ')
    await showVersions(versions)
    expect(words()).not.toContain('Version per level')
  })
})

describe('the automatic export', () => {
  it('drops the error of a build when the switch goes back', async () => {
    await show(step('/say a'), step('/say b', off))
    const before = wire()
    answerBuild = async body => {
      if (body.sequences[0].versions[0].actions[1].disabled) return buildGripFromModel(body)
      throw new Error('That build produces too many steps')
    }
    flip(1)
    await settle()
    expect(words()).toContain('too many steps')
    flip(1)
    await settle()
    expect(words()).not.toContain('too many steps')
    expect(wire()).toEqual(before)
  })

  it('does not use an answer that a later flip made old', async () => {
    await show(step('/say a'), step('/say b'))
    const before = wire()
    answerBuild = async body => {
      const slow = Boolean(body.sequences[0].versions[0].actions[1].disabled)
      if (slow) await new Promise(done => setTimeout(done, 3000))
      return buildGripFromModel(body)
    }
    flip(1)
    await settle(500)
    flip(1)
    await settle(5000)
    expect(wire()).toEqual(before)
  })
})
