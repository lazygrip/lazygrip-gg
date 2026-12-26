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
