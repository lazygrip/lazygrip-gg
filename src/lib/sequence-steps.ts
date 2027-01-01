import type { SequenceStep } from '@/types'

// The flat step list of a decoded sequence. The decoders keep a switched-off step
// in it, marked `disabled`, so what is stored still says what the author switched
// off. The game skips such a step, so a list, a text or a count that stands for
// what the sequence plays goes through playedSteps first.
export function playedSteps<T>(steps: readonly T[]): T[] {
  // A list stored long ago can hold plain texts, which have no mark.
  return steps.filter(step => !(step as { disabled?: boolean } | null)?.disabled)
}

/** One step of the decode response in the shape that raw_steps stores. */
export function toSequenceStep(step: { number: number; text: string; chars: number; disabled?: boolean }): SequenceStep {
  return {
    index: step.number,
    text: step.text,
    char_count: step.chars,
    ...(step.disabled ? { disabled: true } : {}),
  }
}

/** The length of a stored step. A collection posted before January 2027 has it under the decoder's own name, chars. */
export function stepLength(step: unknown): number {
  const { char_count, chars } = (step ?? {}) as { char_count?: number; chars?: number }
  return char_count ?? chars ?? 0
}

/**
 * The text of the steps box: the steps that play, one below the other. The first line of a step
 * stands as it is and each further line gets a + in front. So every line says for itself where
 * it belongs, and a line that the author adds, moves or takes away never changes the steps
 * further down. textToSteps reads the text back.
 */
export function stepsToText(steps: readonly (SequenceStep | string)[]): string {
  return playedSteps(steps)
    .map(step => (typeof step === 'string' ? step : step.text || '').replace(/\r\n?|\n/g, '\n+ '))
    .join('\n')
}

/**
 * The steps of a text that stepsToText made or that an author typed, or null when it holds
 * none. A line is a step, and a line that starts with + goes with the step above it. An empty
 * line and a line "---" are left out. Some stored steps hold a "---" from an earlier edit, and
 * lose it with the next.
 */
export function textToSteps(text: string): SequenceStep[] | null {
  const texts: string[] = []
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.trim().replace(/^\d+\.\s*/, '')
    const further = line.startsWith('+')
    const body = further ? line.slice(1).trim() : line
    if (!body || body === '---') continue
    if (further && texts.length) texts[texts.length - 1] += `\n${body}`
    else texts.push(body)
  }
  if (!texts.length) return null
  return texts.map((step, i) => ({ index: i + 1, text: step, char_count: step.length }))
}
