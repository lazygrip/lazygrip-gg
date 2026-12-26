// What is already set behind "More options", so a closed panel hides nothing
// from someone who imported a sequence or changed a setting earlier.

interface Settings {
  keyPress?: string; keyRelease?: string
  resetOnCombat?: boolean; resetOnTarget?: boolean; resetOnGear?: boolean; resetOnSpec?: boolean
  resetTimer?: number; repeatCount?: number; resetModifiers?: Record<string, boolean | undefined> | null
}

export function optionsInUse(v: Settings): string {
  const resets = [v.resetOnCombat && 'combat', v.resetOnTarget && 'target', v.resetOnGear && 'gear', v.resetOnSpec && 'spec', (v.resetTimer || 0) > 0 && 'idle time'].filter(Boolean)
  return [
    v.keyPress?.trim() && 'Key Press',
    v.keyRelease?.trim() && 'Key Release',
    resets.length > 0 && `reset on ${resets.join(', ')}`,
    (v.repeatCount || 1) > 1 && `repeat ${v.repeatCount} times`,
    Object.values(v.resetModifiers || {}).some(Boolean) && 'modifier resets',
  ].filter(Boolean).join(', ')
}
