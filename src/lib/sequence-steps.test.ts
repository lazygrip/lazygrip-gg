import { describe, expect, it } from 'vitest'
import { stepsToText, textToSteps, stepLength } from './sequence-steps'

const list = (...texts: string[]) => texts.map((text, i) => ({ index: i + 1, text, char_count: text.length }))

describe('steps to the text of the box and back', () => {
  it.each([
    ['steps of one line', ['/cast A', '/cast B'], '/cast A\n/cast B'],
    ['steps of one line, one with no mark in front', ['/cast A', 'Kill Command', '/cast B'], '/cast A\nKill Command\n/cast B'],
    ['the first step has several lines', ['/use 13\n/cast A', '/cast B', '/cast C'], '/use 13\n+ /cast A\n/cast B\n/cast C'],
    ['a step in the middle has several lines', ['/cast A', '/use 13\n/cast B', '/cast C'], '/cast A\n/use 13\n+ /cast B\n/cast C'],
    ['the last step has several lines', ['/cast A', '/cast B', '/use 13\n/cast C'], '/cast A\n/cast B\n/use 13\n+ /cast C'],
    ['one step of several lines', ['/use 13\n/cast A'], '/use 13\n+ /cast A'],
    ['two steps of several lines side by side', ['/use 13\n/cast A', '/cast B\n/cast C'], '/use 13\n+ /cast A\n/cast B\n+ /cast C'],
    ['#showtooltip above two lines in one step', ['#showtooltip\n/use 13\n/cast A', '/cast B'], '#showtooltip\n+ /use 13\n+ /cast A\n/cast B'],
    ['a # line in the middle of a step', ['/cast A\n#one\n/cast B', '/cast C'], '/cast A\n+ #one\n+ /cast B\n/cast C'],
    ['a # line at the end of a step', ['/cast A\n#one', '/cast B'], '/cast A\n+ #one\n/cast B'],
    ['a step of # lines alone', ['#one\n#two', '/cast A'], '#one\n+ #two\n/cast A'],
    ['one step of one line', ['/cast A'], '/cast A'],
    ['a further line with a number or a + of its own', ['/cast A\n1. B\n+ C', '/cast D'], '/cast A\n+ 1. B\n+ + C\n/cast D'],
  ])('%s', (_name, texts, text) => {
    expect(stepsToText(list(...texts))).toBe(text)
    expect(textToSteps(text)).toEqual(list(...texts))
  })

  it('leaves out a switched-off step', () => {
    const [one, off, two] = list('/say one', '/say off', '/say two')
    const text = stepsToText([one, { ...off, disabled: true }, two])
    expect(text).toBe('/say one\n/say two')
    expect(textToSteps(text)).toEqual(list('/say one', '/say two'))
  })

  it('takes a list of plain texts and a step without a text', () => {
    expect(stepsToText(['/say one', '/say two'])).toBe('/say one\n/say two')
    expect(textToSteps(stepsToText([{ index: 1 } as any, ...list('/say two')]))).toEqual(list('/say two'))
    expect(stepsToText([])).toBe('')
  })

  it.each([
    ['a space at the end of a step', ['/cast A ', '/cast B'], '/cast A \n/cast B', ['/cast A', '/cast B']],
    ['a step with no text', ['/cast A', '', '/cast B'], '/cast A\n\n/cast B', ['/cast A', '/cast B']],
    ['a step of spaces alone', ['/cast A', '  ', '/cast B'], '/cast A\n  \n/cast B', ['/cast A', '/cast B']],
    ['spaces at the end of the lines of a step', ['/use 13 \n/cast A ', '/cast B'], '/use 13 \n+ /cast A \n/cast B', ['/use 13\n/cast A', '/cast B']],
    ['an empty line in a step', ['/use 13\n\n/cast A', '/cast B'], '/use 13\n+ \n+ /cast A\n/cast B', ['/use 13\n/cast A', '/cast B']],
  ])('shows what is stored and reads it without spaces and empty lines: %s', (_name, stored, text, read) => {
    expect(stepsToText(list(...stored))).toBe(text)
    expect(textToSteps(text)).toEqual(list(...read))
  })

  it.each([
    ['at the end of a step', ['/use 13\n---', '/cast A\n---', '/cast B'], '/use 13\n+ ---\n/cast A\n+ ---\n/cast B', ['/use 13', '/cast A', '/cast B']],
    ['between the lines of a step', ['/use 13\n---\n/cast A', '/cast B'], '/use 13\n+ ---\n+ /cast A\n/cast B', ['/use 13\n/cast A', '/cast B']],
    ['with spaces and a Windows line end', ['/use 13\r\n --- \r\n', '/cast B'], '/use 13\n+  --- \n+ \n/cast B', ['/use 13', '/cast B']],
    ['and nothing else', ['---', '/cast B'], '---\n/cast B', ['/cast B']],
  ])('shows a line "---" that is stored in a step and does not read it: %s', (_name, stored, text, read) => {
    expect(stepsToText(list(...stored))).toBe(text)
    expect(textToSteps(text)).toEqual(list(...read))
  })
})

describe('one change at every place of a box', () => {
  const steps = [
    ['/cast A'],
    ['/use 13', '/cast B', '/cast C'],
    ['/cast D'],
    ['#showtooltip', '/use 14', '/cast E'],
    ['/cast F', '/cast G'],
    ['/cast H'],
  ]
  const stepsOf = (groups: string[][]) => list(...groups.map(lines => lines.join('\n')))
  const box = stepsToText(stepsOf(steps)).split('\n')
  // For each line of the box: its step, and its place in that step.
  const lines = steps.flatMap((step, s) => step.map((_line, at) => ({ s, at })))
  const read = (changed: string[]) => textToSteps(changed.join('\n'))

  it('has one line in the box for each line of a step', () => {
    expect(box).toHaveLength(lines.length)
  })

  it('changes no step when a "---" is put in', () => {
    for (let place = 0; place <= box.length; place++) {
      expect(read(box.toSpliced(place, 0, '---')), `place ${place}`).toEqual(stepsOf(steps))
    }
  })

  it('makes a new line one more step and leaves the other steps as they are', () => {
    for (let place = 0; place <= box.length; place++) {
      const { s, at } = lines[place] ?? { s: steps.length, at: 0 }
      const step = steps[s] ?? []
      const above = step.slice(0, at)
      const below = ['/say new', ...step.slice(at)]
      const expected = at === 0
        ? steps.toSpliced(s, 0, ['/say new'])
        : steps.toSpliced(s, 1, above, below)
      expect(read(box.toSpliced(place, 0, '/say new')), `place ${place}`).toEqual(stepsOf(expected))
    }
  })

  it('changes one step alone when a line is taken away', () => {
    lines.forEach(({ s, at }, place) => {
      const rest = steps[s].toSpliced(at, 1)
      const expected = at === 0
        // What was below the first line of a step goes to the step above.
        ? steps.toSpliced(s - 1, 2, [...(steps[s - 1] ?? []), ...rest])
        : steps.toSpliced(s, 1, rest)
      expect(read(box.toSpliced(place, 1)), `place ${place}`).toEqual(stepsOf(s === 0 ? steps.slice(1) : expected))
    })
  })
})

describe('the steps of a typed text', () => {
  it.each([
    ['one step per line', '/cast A\n/cast B', ['/cast A', '/cast B']],
    ['a line that begins with no mark', '/cast A\nmore\n/cast B', ['/cast A', 'more', '/cast B']],
    ['spaces and empty lines', '\n  /cast A  \n\n/cast B\n\n', ['/cast A', '/cast B']],
    ['#showtooltip above a line with no +', '#showtooltip\n/cast A\n/cast B', ['#showtooltip', '/cast A', '/cast B']],
    ['+ with no space behind it', '/use 13\n+/cast A\n/cast B', ['/use 13\n/cast A', '/cast B']],
    ['spaces around a +', '/use 13\n  +   /cast A  \n/cast B', ['/use 13\n/cast A', '/cast B']],
    ['+ below an empty line', '/use 13\n\n+ /cast A\n/cast B', ['/use 13\n/cast A', '/cast B']],
    ['+ in the first line', '+ /cast A\n/cast B', ['/cast A', '/cast B']],
    ['+ alone', '/cast A\n+\n/cast B\n + \n+ /cast C', ['/cast A', '/cast B\n/cast C']],
    ['numbers in front', '1. /cast A\n2. /cast B', ['/cast A', '/cast B']],
    ['numbers in front, with and without a +', '1. /use 13\n+ 2. /cast A\n3. /cast B', ['/use 13\n2. /cast A', '/cast B']],
    ['a number in front of a +', '1. /use 13\n2. + /cast A\n3. /cast B', ['/use 13\n/cast A', '/cast B']],
    ['--- at the start', '---\n/cast A\n/cast B', ['/cast A', '/cast B']],
    ['--- in the middle', '/cast A\n/cast B\n---\n/cast C\n/cast D', ['/cast A', '/cast B', '/cast C', '/cast D']],
    ['--- at the end', '/cast A\n/cast B\n---', ['/cast A', '/cast B']],
    ['--- between two lines of a step', '/use 13\n --- \n+ /cast A\n/cast B', ['/use 13\n/cast A', '/cast B']],
    ['--- above and below two lines', '---\n/cast A\n/cast B\n---\n/cast C', ['/cast A', '/cast B', '/cast C']],
    ['--- behind a + or a number', '/cast A\n+ ---\n2. ---\n/cast B', ['/cast A', '/cast B']],
    ['a line that only begins with ---', '/cast A\n--- B\n/cast C', ['/cast A', '--- B', '/cast C']],
    ['Windows line ends', '#showtooltip\r\n+ /use 13\r\n+ /cast A\r\n---\r\n\r\n/cast B\r\n', ['#showtooltip\n/use 13\n/cast A', '/cast B']],
  ])('%s', (_name, text, texts) => {
    expect(textToSteps(text)).toEqual(list(...texts))
  })

  it.each(['', ' \r\n\t\n', '---', '---\n---', '+', '+\n---'])('gives null when no step is in it: %j', text => {
    expect(textToSteps(text)).toBeNull()
  })
})

describe('stepLength', () => {
  it('reads the length of a stored step, also of a collection with the names of the decoder', () => {
    expect([{ index: 1, text: '/cast One', char_count: 9 }, { number: 1, text: '/cast One', chars: 9 }, '/cast One', null].map(stepLength)).toEqual([9, 9, 0, 0])
  })
})
