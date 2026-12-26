import rulesFile from "@/data/macro-check-rules.json";

// How EMS counts a macro. Shared by the macro checker (server) and the builder's
// character counter (browser), so the two can never disagree. No Node imports here.

// EMS's own D.TextLength takes the UTF-8 bytes of the text and drops the
// continuation bytes (0x80 to 0xBF), so a letter outside ASCII is one character,
// not two or three. Measured in EMS v2.4.30, Data/Defaults.lua.
export function macroLength(text: string): number {
  let length = 0;
  for (const byte of new TextEncoder().encode(text)) {
    if (byte < 0x80 || byte > 0xbf) {
      length += 1;
    }
  }
  return length;
}

// What Key Press and Key Release add to every step: each one's length plus one
// for its line break, and nothing for one that is empty.
export function keyLinesLength(keyPress: string, keyRelease: string): number {
  const extra = Number(rulesFile.limits.keyLineExtra) || 0;
  return [keyPress, keyRelease].reduce((sum, line) => {
    const length = macroLength(line);
    return sum + (length > 0 ? length + extra : 0);
  }, 0);
}
