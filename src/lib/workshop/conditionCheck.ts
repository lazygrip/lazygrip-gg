import rulesFile from "@/data/macro-check-rules.json";

// Condition words, for the macro checker (server) and the builder's If box
// (browser). No Node imports here.

const VALID = rulesFile.conditions.valid.map((c) => c.toLowerCase());
const VALID_SET = new Set(VALID);
const NOT_CONDITIONALS = new Set(rulesFile.conditions.notConditionals.map((c) => c.toLowerCase()));
const REMOVED = rulesFile.conditions.removed as Record<string, string>;
const CANDIDATES = [...VALID, ...VALID.map((c) => `no${c}`)];

const MOD_KEYS = ["shift", "ctrl", "alt"];
const MOD_ARGS = new Set([...MOD_KEYS, "lshift", "rshift", "lctrl", "rctrl", "lalt", "ralt", "selfcast", "focuscast"]);

// Edit distance where two swapped neighbouring letters count as one slip.
function distance(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2][j - 2] + 1);
      }
      row.push(best);
    }
    rows.push(row);
  }
  return rows[a.length][b.length];
}

export function isKnownCondition(word: string): boolean {
  const base = word.startsWith("no") && word.length > 2 ? word.slice(2) : word;
  return VALID_SET.has(word) || VALID_SET.has(base);
}

// What a mistyped word was probably meant to be. Empty when nothing is close
// enough, or the word is a real one or a known non-condition such as "buff".
// Two equally close words are both returned ("ncombat": combat or nocombat).
export function typoSuggestions(word: string): string[] {
  const base = word.startsWith("no") && word.length > 2 ? word.slice(2) : word;
  if (word.length < 3 || word.length > 24 || isKnownCondition(word)) return [];
  if (NOT_CONDITIONALS.has(word) || NOT_CONDITIONALS.has(base) || REMOVED[word] || REMOVED[base]) return [];
  const limit = word.length >= 8 ? 2 : 1;
  let best = limit + 1;
  let found: string[] = [];
  for (const candidate of CANDIDATES) {
    if (Math.abs(candidate.length - word.length) > limit) continue;
    const d = distance(word, candidate);
    if (d < best) {
      best = d;
      found = [candidate];
    } else if (d === best) {
      found.push(candidate);
    }
  }
  return best <= limit ? found.slice(0, 2) : [];
}

// A mistyped key after mod: ("mod:shfit"). `token` is one comma separated part.
export function modKeyTypo(token: string): { word: string; suggestion: string } | null {
  const match = token.trim().toLowerCase().match(/^(?:no)?(?:mod|modifier):(.+)$/);
  if (!match) return null;
  for (const arg of match[1].split("/")) {
    if (MOD_ARGS.has(arg) || arg.length < 2 || arg.length > 8) continue;
    const near = MOD_KEYS.find((key) => distance(arg, key) === 1);
    if (near) return { word: arg, suggestion: near };
  }
  return null;
}

export function typoSentence(word: string, suggestions: string[]): string {
  return `"${word}" looks like a typo for ${suggestions.map((s) => `"${s}"`).join(" or ")}`;
}

// The condition shapes EMS refuses to read (MS.ParseCondBoxInput, v2.4.31). It
// leaves the whole If out in game without saying so, so the builder says it.
export function conditionEmsCannotRead(condition: string): boolean {
  if (condition.includes(";")) return true;
  if (!condition.startsWith("[")) return /[[\]]/.test(condition);
  return !/^(\[\s*[^\]\s][^\]]*\]\s*)+$/.test(condition);
}

// A fixed value or a variable, which EMS decides when it compiles.
export function isVarCondition(condition: string): boolean {
  return /^=\s*(true|false)$/.test(condition) || /^~\w+~$/.test(condition);
}

export interface ConditionNote {
  tier: "warning" | "note";
  text: string;
}

// What to say under the If box.
export function checkIfCondition(value: string): ConditionNote[] {
  const condition = value.trim();
  if (!condition || isVarCondition(condition)) return [];
  if (conditionEmsCannotRead(condition)) {
    return [{ tier: "warning", text: "GRIP-EMS can't read this, so it'd leave the whole If out in game. Check for a semicolon or a missing or empty bracket." }];
  }
  const groups = condition.startsWith("[")
    ? [...condition.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1])
    : [condition];
  const notes: ConditionNote[] = [];
  const seen = new Set<string>();
  for (const group of groups) {
    for (const raw of group.split(",")) {
      const token = raw.trim().toLowerCase();
      if (!token || token.startsWith("@") || token.startsWith("target=") || token.includes("~") || token.includes("{")) continue;
      const word = token.split(/[:=]/)[0].trim();
      const mod = modKeyTypo(token);
      if (mod && !seen.has(mod.word)) {
        seen.add(mod.word);
        notes.push({ tier: "warning", text: `${typoSentence(mod.word, [mod.suggestion])}. As written it won't do what you meant.` });
      }
      if (!word || seen.has(word) || isKnownCondition(word)) continue;
      seen.add(word);
      const base = word.startsWith("no") && word.length > 2 ? word.slice(2) : word;
      const removed = REMOVED[word] || REMOVED[base];
      const suggestions = typoSuggestions(word);
      if (removed) {
        notes.push({ tier: "warning", text: `"${word}" won't work. ${removed}` });
      } else if (NOT_CONDITIONALS.has(word) || NOT_CONDITIONALS.has(base)) {
        notes.push({ tier: "warning", text: `"${word}" isn't a macro condition, so as written it won't do what you meant. Macros can't check that.` });
      } else if (suggestions.length) {
        notes.push({ tier: "warning", text: `${typoSentence(word, suggestions)}. As written it won't do what you meant.` });
      } else {
        // Only a note: the list can lag behind the game, so this may be a real one.
        notes.push({ tier: "note", text: `"${word}" is not on the list of macro conditions.` });
      }
    }
  }
  return notes;
}
