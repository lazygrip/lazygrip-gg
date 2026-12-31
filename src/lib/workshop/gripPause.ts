/** How long a Pause waits. GRIP-EMS reads one of the three: presses, milliseconds, or a number of global cooldowns. */
export interface PauseLength {
  clicks?: number;
  ms?: number;
  gcd?: number;
  /** The mark of a Pause that came from another addon's string: there, a time of one press or less waits nothing. */
  legacyOrder?: true;
}

// The click rate EMS uses when the player set none.
const DEFAULT_CLICK_RATE = 250;
// The most presses EMS waits for a time, or for the presses of a marked Pause.
const MAX_PRESSES = 1000;

function readAmount(value: unknown): number | null {
  const text = typeof value === "number" || typeof value === "string" ? String(value).trim() : "";
  const amount = Number(text);
  return text && Number.isFinite(amount) ? amount : null;
}

/** The mark of a block that keeps the order or timing of its GSE string. As in EMS, only true itself is the mark. */
export function legacyMark(node: Record<string, unknown>): { legacyOrder?: true } {
  return node.legacyOrder === true ? { legacyOrder: true } : {};
}

/** True for a Random loop with that mark, which EMS plays once whatever its repeat says. */
export function playsOnce(loop: { legacyOrder?: unknown; stepFunction?: unknown }): boolean {
  return loop.legacyOrder === true && String(loop.stepFunction || "").trim().toLowerCase() === "random";
}

// EMS takes the global cooldowns first, then the milliseconds, then the presses. A time of
// zero or less waits one press there, so it is one press here. With the mark it waits nothing
// there, so it stays a time here.
export function pauseLength(node: Record<string, unknown>): PauseLength {
  const mark = legacyMark(node);
  const gcd = readAmount(node.gcd);
  const ms = readAmount(node.ms);
  if (gcd !== null) {
    return gcd > 0 || mark.legacyOrder ? { gcd, ...mark } : { clicks: 1 };
  }
  if (ms !== null) {
    return ms > 0 || mark.legacyOrder ? { ms, ...mark } : { clicks: 1 };
  }
  return { clicks: Math.max(1, Math.floor(readAmount(node.clicks ?? node.Clicks) ?? 1)), ...mark };
}

/**
 * The presses a Pause lasts at the default click rate and without haste, as EMS works them out. A switched-off Pause
 * lasts none, and neither does a marked one whose time is one press or less.
 */
export function pausePresses(node: Record<string, unknown>): number {
  if (node.disabled || node.Disabled) {
    return 0;
  }
  const { clicks, ms, gcd, legacyOrder } = pauseLength(node);
  if (clicks !== undefined) {
    return legacyOrder ? Math.min(clicks, MAX_PRESSES) : clicks;
  }
  const presses = gcd !== undefined ? Math.floor(gcd * 1500 / DEFAULT_CLICK_RATE) : Math.ceil((ms ?? 0) / DEFAULT_CLICK_RATE);
  return presses > 1 ? Math.min(presses, MAX_PRESSES) : legacyOrder ? 0 : 1;
}

/** A Pause as a line of the flat step list. */
export function pauseStepText(node: Record<string, unknown>): string {
  const { clicks, ms, gcd } = pauseLength(node);
  return gcd !== undefined ? `/pause ${gcd} gcd` : ms !== undefined ? `/pause ${ms}ms` : `/pause ${clicks} clicks`;
}
