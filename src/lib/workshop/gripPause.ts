/** How long a Pause waits. GRIP-EMS reads one of the three: presses, milliseconds, or a number of global cooldowns. */
export interface PauseLength {
  clicks?: number;
  ms?: number;
  gcd?: number;
}

// The click rate EMS uses when the player set none.
const DEFAULT_CLICK_RATE = 250;

function readAmount(value: unknown): number | null {
  const text = typeof value === "number" || typeof value === "string" ? String(value).trim() : "";
  const amount = Number(text);
  return text && Number.isFinite(amount) ? amount : null;
}

// EMS takes the global cooldowns first, then the milliseconds, then the presses. A time of
// zero or less waits one press there, so it is one press here.
export function pauseLength(node: Record<string, unknown>): PauseLength {
  const gcd = readAmount(node.gcd);
  const ms = readAmount(node.ms);
  if (gcd !== null) {
    return gcd > 0 ? { gcd } : { clicks: 1 };
  }
  if (ms !== null) {
    return ms > 0 ? { ms } : { clicks: 1 };
  }
  return { clicks: Math.max(1, Math.floor(readAmount(node.clicks ?? node.Clicks) ?? 1)) };
}

/** The presses a Pause lasts at the default click rate and without haste, as EMS works them out. */
export function pausePresses(node: Record<string, unknown>): number {
  const { clicks, ms, gcd } = pauseLength(node);
  const presses = gcd !== undefined ? Math.floor(gcd * 1500 / DEFAULT_CLICK_RATE)
    : ms !== undefined ? Math.ceil(ms / DEFAULT_CLICK_RATE)
    : clicks;
  return Math.max(1, presses ?? 1);
}

/** A Pause as a line of the flat step list. */
export function pauseStepText(node: Record<string, unknown>): string {
  const { clicks, ms, gcd } = pauseLength(node);
  return gcd !== undefined ? `/pause ${gcd} gcd` : ms !== undefined ? `/pause ${ms}ms` : `/pause ${clicks} clicks`;
}
