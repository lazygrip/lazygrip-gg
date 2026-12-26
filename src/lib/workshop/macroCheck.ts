import rulesFile from "@/data/macro-check-rules.json";
import { playedSteps } from "@/lib/sequence-steps";
import { keyLinesLength, macroLength } from "./macroLength";
import { isKnownCondition, modKeyTypo, typoSentence, typoSuggestions } from "./conditionCheck";
import {
  catalogFlavourForPatch,
  classIdToCatalogKey,
  classKeysForSpellName,
  getSpellIdByName,
  type CatalogFlavour
} from "./spellCatalog";

// The macro checker. It reads what decodeExport already produced (or plain macro
// lines) and reports what will not work as written, in three tiers: error,
// warning and note. The rules, wording and numbers live in
// src/data/macro-check-rules.json so they can change without touching this file.

export type CheckTier = "error" | "warning" | "note";

export interface CheckFinding {
  rule: string;
  tier: CheckTier;
  title: string;
  why: string;
  fix: string;
  source: string;
  tested: string | null;
  where: string;
  detail: string;
  /** For a step that is too long: the same lines cut into steps that fit, when that can be done safely. */
  suggestion?: string[];
  /** The macro line this finding is about, shortened to one line, so a person can find it without counting steps. */
  quote?: string;
}

export interface CheckReport {
  flavour: CatalogFlavour;
  sequences: number;
  steps: number;
  findings: CheckFinding[];
  counts: Record<CheckTier, number>;
}

interface Rule {
  tier: CheckTier;
  title: string;
  why: string;
  fix: string;
  source: string;
  tested: string | null;
}

const RULES = rulesFile.rules as unknown as Record<string, Rule>;
const LIMITS = rulesFile.limits;
const CONDITIONS = rulesFile.conditions;
const NOT_CONDITIONALS = new Set(CONDITIONS.notConditionals.map((c) => c.toLowerCase()));
const REMOVED_CONDITIONS = CONDITIONS.removed as Record<string, string>;

// Slash commands whose [brackets] are macro conditions. /run, /script and the chat
// commands are left out, since their brackets are text.
const CONDITION_COMMANDS = new Set([
  "cast", "castsequence", "castrandom", "castglobal", "use", "userandom", "stopmacro", "stopcasting",
  "click", "target", "focus", "assist", "startattack", "petattack", "cancelaura", "cancelform",
  "dismount", "equip", "equipslot"
]);

type Loose = Record<string, unknown>;

interface StepRef {
  text: string;
  label: string;
}

// The text inside each [..] group of a line, found in one pass. A [ with no ]
// after it ends the search, since nothing later can close either. The regex this
// replaces, /\[([^\]]*)\]/g, took quadratic time on a line of unclosed brackets
// (20,000 of them cost 0.6 s in testing).
function bracketGroups(text: string): Array<{ start: number; end: number; inner: string }> {
  const groups: Array<{ start: number; end: number; inner: string }> = [];
  let at = 0;
  while (at < text.length) {
    const open = text.indexOf("[", at);
    if (open === -1) {
      break;
    }
    const close = text.indexOf("]", open + 1);
    if (close === -1) {
      break;
    }
    groups.push({ start: open, end: close + 1, inner: text.slice(open + 1, close) });
    at = close + 1;
  }
  return groups;
}

function withoutBracketGroups(text: string): string {
  let result = "";
  let last = 0;
  for (const group of bracketGroups(text)) {
    result += text.slice(last, group.start);
    last = group.end;
  }
  // A [ that never closes is a condition still being typed or one that lost its ].
  // Nothing after it is a spell name, so cut it off here and let brackets-unbalanced
  // say what is wrong, instead of reporting the half-written condition as a spell.
  const tail = text.slice(last);
  const stray = tail.indexOf("[");
  return result + (stray === -1 ? tail : tail.slice(0, stray));
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

// Every step of a version that plays, in order, found by walking loops and If branches.
// A switched-off block does not play, and neither does anything inside it. The tree on
// the page gives those no number, so the step numbers here agree with it.
function collectSteps(nodes: unknown[], prefix: string, out: StepRef[]): void {
  nodes.forEach((raw, i) => {
    if (!raw || typeof raw !== "object") {
      return;
    }
    const node = raw as Loose;
    if (node.disabled) {
      return;
    }
    const kind = String(node.kind || node.type || "");
    const here = `${prefix}${out.length + 1}`;
    if ((kind === "Action" || kind === "Step" || kind === "Repeat" || kind === "action") && typeof node.text === "string" && node.text.trim()) {
      out.push({ text: node.text, label: `step ${out.length + 1}` });
      return;
    }
    if (typeof node.macro === "string" && node.macro.trim()) {
      out.push({ text: node.macro, label: `step ${out.length + 1}` });
      return;
    }
    for (const key of ["children", "then", "else"]) {
      collectSteps(asArray(node[key]), prefix, out);
    }
    void here;
    void i;
  });
}

// The spell names a step casts: /cast and /castsequence lines (and /castrandom),
// with conditions and the ! prefix taken off.
export function spellNamesInStep(text: string): string[] {
  const names: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = line.match(/^\/(cast|castsequence|castrandom|use)\b\s*(.*)$/i);
    if (!match) {
      continue;
    }
    const command = match[1].toLowerCase();
    if (command === "use") {
      continue; // items and trinket slots, not spells
    }
    let rest = match[2];
    if (command === "castsequence") {
      rest = rest.replace(/reset=[^\s]+/gi, "");
    }
    // Conditions come off first: their commas are not separators. Then ; splits
    // /cast alternatives, and , splits the spells of a /castsequence.
    const bare = withoutBracketGroups(rest);
    const parts = bare.split(command === "castsequence" ? /[;,]/ : /;/);
    for (let part of parts) {
      part = part.replace(/^\s*!/, "").trim();
      // null is a real /castsequence entry: a step that casts nothing, used to pace a sequence.
      if (!part || /^\d+$/.test(part) || /^~.*~$/.test(part) || /^\{.*\}$/.test(part) || (command === "castsequence" && part.toLowerCase() === "null")) {
        continue;
      }
      names.push(part);
    }
  }
  return names;
}

// Spell IDs written where a spell name belongs: a bare number of four or more digits as a
// /cast, /castsequence or /castrandom argument. Shorter numbers are inventory slots such
// as 13 and 14 for trinkets, which /cast does accept.
export function spellIdsInStep(text: string): string[] {
  const ids: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const match = rawLine.trim().match(/^\/(cast|castsequence|castrandom)\b\s*(.*)$/i);
    if (!match) {
      continue;
    }
    const command = match[1].toLowerCase();
    let rest = match[2];
    if (command === "castsequence") {
      rest = rest.replace(/reset=[^\s]+/gi, "");
    }
    for (const part of withoutBracketGroups(rest).split(command === "castsequence" ? /[;,]/ : /;/)) {
      const bare = part.replace(/^\s*!/, "").trim();
      if (/^\d{4,}$/.test(bare)) {
        ids.push(bare);
      }
    }
  }
  return ids;
}

// The spells a step casts on plain /cast lines: one spell name, no [conditions], no
// semicolon alternatives. Two different ones in a step means the second sits behind the
// first one's global cooldown. Conditioned lines are left out on purpose, because the
// usual way to write them is as alternatives that never fire together.
export function plainCastNamesInStep(text: string): string[] {
  const names = new Map<string, string>();
  for (const rawLine of text.split(/\r?\n/)) {
    const match = rawLine.trim().match(/^\/cast\b\s*(.*)$/i);
    if (!match || /[\[;]/.test(match[1])) {
      continue;
    }
    const name = match[1].replace(/^\s*!/, "").trim();
    if (!name || /^\d+$/.test(name) || /^~.*~$/.test(name) || /^\{.*\}$/.test(name)) {
      continue;
    }
    if (!names.has(name.toLowerCase())) {
      names.set(name.toLowerCase(), name);
    }
  }
  return [...names.values()];
}

function finding(rule: string, where: string, detail: string, quote?: string): CheckFinding {
  const r = RULES[rule];
  const found: CheckFinding = { rule, tier: r.tier, title: r.title, why: r.why, fix: r.fix, source: r.source, tested: r.tested, where, detail };
  if (quote) {
    found.quote = quote;
  }
  return found;
}

// One line of a step, cut short for showing to a person. With a needle it picks the
// first line that contains it (a spell name or a condition word), otherwise the first line.
function quoteOf(text: string, needle?: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lower = needle ? needle.toLowerCase() : "";
  const hit = (lower ? lines.find((l) => l.toLowerCase().includes(lower)) : undefined) ?? lines[0] ?? "";
  return hit.length > 70 ? `${hit.slice(0, 67).trimEnd()}...` : hit;
}

// One version's steps checked for length, with Key Press and Key Release counted
// the way EMS counts them: each one's length plus one for its line break.
// The same macro lines cut into pieces that each fit in `budget` bytes, or null
// when that cannot be done without guessing. Lines are never reordered or
// rewritten: whole lines are packed together first, and a single line that is
// too long on its own is cut at its semicolons, the way EMS's own Repair does it,
// each later piece starting with the same slash command. /castsequence is never
// cut, because its order is the whole point.
export function splitStep(text: string, budget: number): string[] | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const units: string[] = [];
  for (const line of lines) {
    if (macroLength(line) <= budget) {
      units.push(line);
      continue;
    }
    const head = line.match(/^(\/[a-z]+)\b/i);
    if (!head || /^\/castsequence$/i.test(head[1]) || !line.includes(";")) {
      return null;
    }
    const body = line.slice(head[1].length).trim();
    const parts = body.split(";").map((p) => p.trim()).filter(Boolean);
    // A part that is itself a slash command is not one more clause of the head
    // command, so putting the head in front of it would write "/cast /cast".
    if (parts.some((p) => p.startsWith("/"))) {
      return null;
    }
    let current = "";
    for (const part of parts) {
      const candidate = current ? `${current}; ${part}` : `${head[1]} ${part}`;
      if (current && macroLength(candidate) > budget) {
        units.push(current);
        current = `${head[1]} ${part}`;
      } else {
        current = candidate;
      }
      if (macroLength(current) > budget) {
        return null;
      }
    }
    if (current) {
      units.push(current);
    }
  }

  const pieces: string[] = [];
  let piece = "";
  for (const unit of units) {
    const candidate = piece ? `${piece}\n${unit}` : unit;
    if (piece && macroLength(candidate) > budget) {
      pieces.push(piece);
      piece = unit;
    } else {
      piece = candidate;
    }
  }
  if (piece) {
    pieces.push(piece);
  }
  return pieces.length > 1 && pieces.every((p) => macroLength(p) <= budget) ? pieces : null;
}

function listOf(labels: string[]): string {
  const shown = labels.slice(0, 8);
  return shown.join(", ") + (labels.length > shown.length ? `, and ${labels.length - shown.length} more` : "");
}

function checkLengths(steps: StepRef[], keyPress: string, keyRelease: string, where: string, out: CheckFinding[]): void {
  const keyCost = keyLinesLength(keyPress, keyRelease);
  const cap = Number(LIMITS.macroChars);
  const warn = Number(LIMITS.warnAtChars);

  // The two softer findings are grouped by version: real sequences run long on
  // purpose, and one finding per step buried everything else (measured on 277
  // published sequences: 608 near-limit notes in 85 of them).
  const dropped: Array<{ label: string; total: number }> = [];
  const near: Array<{ label: string; total: number }> = [];

  for (const step of steps) {
    const own = macroLength(step.text);
    const total = own + keyCost;
    if (own > cap) {
      const found = finding("step-too-long", `${where}, ${step.label}`, `${own} characters on its own, the most a step can hold is ${cap}.`, quoteOf(step.text));
      // Leave room for Key Press and Key Release when they fit alongside a step at all.
      const suggestion = splitStep(step.text, cap - (keyCost <= 150 ? keyCost : 0));
      if (suggestion) {
        found.suggestion = suggestion;
      }
      out.push(found);
    } else if (total > cap) {
      dropped.push({ label: step.label.replace("step ", ""), total });
    } else if (total >= warn) {
      near.push({ label: step.label.replace("step ", ""), total });
    }
  }

  if (dropped.length > 0) {
    const worst = Math.max(...dropped.map((d) => d.total));
    out.push(finding(
      "modifiers-dropped",
      where,
      `${dropped.length} ${dropped.length === 1 ? "step" : "steps"} (${listOf(dropped.map((d) => d.label))}) ${dropped.length === 1 ? "goes" : "go"} past ${cap} with Key Press and Key Release added, the worst at ${worst}.`
    ));
  }
  if (near.length > 0) {
    const worst = Math.max(...near.map((d) => d.total));
    out.push(finding(
      "step-near-limit",
      where,
      `${near.length} ${near.length === 1 ? "step is" : "steps are"} between ${warn} and ${cap} characters with Key Press and Key Release counted, the longest at ${worst}.`
    ));
  }
}

// The condition words of every [..] group on the condition-taking lines of a step.
// Targets (@focus, target=player) and EMS variables (~name~) are not conditions.
export function conditionWordsInStep(text: string): string[] {
  const words: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const match = rawLine.trim().match(/^\/([a-z]+)\b(.*)$/i);
    if (!match || !CONDITION_COMMANDS.has(match[1].toLowerCase())) {
      continue;
    }
    for (const group of bracketGroups(match[2])) {
      for (const raw of group.inner.split(",")) {
        const token = raw.trim().toLowerCase();
        if (!token || token.startsWith("@") || token.startsWith("target=") || token.includes("~") || token.includes("{")) {
          continue;
        }
        words.push(token.split(/[:=]/)[0].trim());
      }
    }
  }
  return words;
}

// "mod:shfit": the word is fine and the key after it is not.
function checkModKeys(step: StepRef, where: string, reported: Set<string>, out: CheckFinding[]): void {
  for (const rawLine of step.text.split(/\r?\n/)) {
    const match = rawLine.trim().match(/^\/([a-z]+)\b(.*)$/i);
    if (!match || !CONDITION_COMMANDS.has(match[1].toLowerCase())) {
      continue;
    }
    for (const group of bracketGroups(match[2])) {
      for (const token of group.inner.split(",")) {
        const typo = modKeyTypo(token);
        if (!typo || reported.has(`mod:${typo.word}`)) {
          continue;
        }
        reported.add(`mod:${typo.word}`);
        const sentence = typoSentence(typo.word, [typo.suggestion]);
        out.push({ ...finding("condition-typo", `${where}, ${step.label}`, `${sentence}. As written it won't do what you meant.`, quoteOf(step.text, typo.word)), title: sentence });
      }
    }
  }
}

function checkConditions(steps: StepRef[], where: string, out: CheckFinding[]): void {
  const reported = new Set<string>();
  for (const step of steps) {
    checkModKeys(step, where, reported, out);
    for (const word of conditionWordsInStep(step.text)) {
      if (!word || reported.has(word)) {
        continue;
      }
      const base = word.startsWith("no") && word.length > 2 ? word.slice(2) : word;
      if (isKnownCondition(word)) {
        continue;
      }
      reported.add(word);
      const at = `${where}, ${step.label}`;
      if (REMOVED_CONDITIONS[word] || REMOVED_CONDITIONS[base]) {
        out.push(finding("condition-removed", at, `"${word}": ${REMOVED_CONDITIONS[word] || REMOVED_CONDITIONS[base]}`, quoteOf(step.text, word)));
      } else if (NOT_CONDITIONALS.has(word) || NOT_CONDITIONALS.has(base)) {
        out.push(finding("condition-not-a-conditional", at, `"${word}" is not a macro condition.`, quoteOf(step.text, word)));
      } else if (typoSuggestions(word).length) {
        const sentence = typoSentence(word, typoSuggestions(word));
        out.push({ ...finding("condition-typo", at, `${sentence}. As written it won't do what you meant.`, quoteOf(step.text, word)), title: sentence });
      } else {
        out.push(finding("condition-unknown", at, `"${word}" is not on the list of macro conditions.`, quoteOf(step.text, word)));
      }
    }
  }
}

function checkSpells(steps: StepRef[], classKey: string | null, flavour: CatalogFlavour, where: string, out: CheckFinding[]): void {
  const reported = new Set<string>();
  for (const step of steps) {
    for (const name of spellNamesInStep(step.text)) {
      const lower = name.toLowerCase();
      if (reported.has(lower)) {
        continue;
      }
      const known = getSpellIdByName(name, flavour) !== null;
      const classes = classKeysForSpellName(name, flavour);
      if (!known && classes.length === 0) {
        reported.add(lower);
        out.push(finding("spell-not-in-list", `${where}, ${step.label}`, `"${name}" is not in the ${flavour === "forever" ? "Forever" : "retail"} spell list.`, quoteOf(step.text, name)));
      } else if (classKey && classes.length > 0 && !classes.includes(classKey)) {
        reported.add(lower);
        out.push(finding("spell-other-class", `${where}, ${step.label}`, `"${name}" is listed for ${classes.join(", ")}, and this sequence is ${classKey}.`, quoteOf(step.text, name)));
      }
    }
  }
}

// One finding per version, however many numbers it holds: real strings that carry IDs carry
// them in most steps, and a finding per step would bury everything else.
function checkSpellIds(steps: StepRef[], where: string, out: CheckFinding[]): void {
  const seen = new Set<string>();
  let firstLine = "";
  for (const step of steps) {
    for (const id of spellIdsInStep(step.text)) {
      if (!firstLine) {
        firstLine = quoteOf(step.text, id);
      }
      seen.add(id);
    }
  }
  if (seen.size === 0) {
    return;
  }
  const ids = [...seen];
  const shown = ids.slice(0, 4).join(", ") + (ids.length > 4 ? `, and ${ids.length - 4} more` : "");
  out.push(finding("cast-spell-id", where, `${ids.length} ${ids.length === 1 ? "spell is" : "spells are"} written as a number where a name belongs: ${shown}.`, firstLine));
}

// One note per version, however many steps do it: a step with two plain /cast lines is
// common in real strings, and we cannot tell which spells are off the global cooldown, so
// this stays a note that says what the game does and counts the steps.
function checkCooldownPairs(steps: StepRef[], where: string, out: CheckFinding[]): void {
  let count = 0;
  let example = "";
  let firstPair: string[] = [];
  for (const step of steps) {
    const names = plainCastNamesInStep(step.text);
    if (names.length < 2) {
      continue;
    }
    count++;
    if (!example) {
      example = quoteOf(step.text, names[0]);
      firstPair = names.slice(0, 2);
    }
  }
  if (count === 0) {
    return;
  }
  out.push(finding("two-spells-one-step", where, `${count} ${count === 1 ? "step has" : "steps have"} two or more different spells on plain /cast lines, such as ${firstPair[0]} and ${firstPair[1]}.`, example));
}

const BLOCKED_HARD = new Set(["equip", "equipset", "equipslot", "changeactionbar", "swapactionbar"]);
const BLOCKED_PARTIAL = new Set(["cancelaura", "focus", "leavevehicle", "click"]);
const RESET_WORDS = new Set(["target", "combat", "alt", "shift", "ctrl"]);

// Line-level problems that need no spell list, found in one pass per version and
// reported once per kind with a count, the way the other grouped findings are.
function checkSyntax(steps: StepRef[], where: string, out: CheckFinding[]): void {
  const hard = new Map<string, string>();
  const partial = new Map<string, string>();
  const contradictions: Array<{ pair: string; quote: string }> = [];
  const unbalanced: string[] = [];
  const resets: Array<{ token: string; quote: string }> = [];

  for (const step of steps) {
    for (const rawLine of step.text.split(/\r?\n/)) {
      const line = rawLine.trim();
      const match = line.match(/^\/([a-z]+)\b(.*)$/i);
      if (!match) {
        continue;
      }
      const command = match[1].toLowerCase();
      if (BLOCKED_HARD.has(command) && !hard.has(command)) {
        hard.set(command, quoteOf(line));
      }
      if (BLOCKED_PARTIAL.has(command) && !partial.has(command)) {
        partial.set(command, quoteOf(line));
      }
      if (!CONDITION_COMMANDS.has(command)) {
        continue;
      }
      const rest = match[2];
      const lineQuote = quoteOf(line);
      let opens = 0;
      let closes = 0;
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === "[") {
          opens++;
        } else if (rest[i] === "]") {
          closes++;
        }
      }
      if (opens !== closes) {
        unbalanced.push(lineQuote);
      }
      for (const group of bracketGroups(rest)) {
        const tokens = group.inner.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
        // A Set lookup per token, so a group of thousands of tokens stays linear
        // (a find() inside the loop took quadratic time).
        const seen = new Set(tokens);
        for (const token of tokens) {
          if (token.startsWith("no") || token.startsWith("@")) {
            continue;
          }
          const [base, arg] = token.split(":");
          let opposite = "";
          if (arg === undefined) {
            if (seen.has(`no${base}`)) {
              opposite = `no${base}`;
            }
          } else if (seen.has(`no${base}:${arg}`) || seen.has(`no${base}`)) {
            opposite = seen.has(`no${base}:${arg}`) ? `no${base}:${arg}` : `no${base}`;
          }
          if (opposite) {
            contradictions.push({ pair: `[${token}, ${opposite}]`, quote: lineQuote });
          }
        }
        if (seen.has("harm") && seen.has("help")) {
          contradictions.push({ pair: "[harm, help]", quote: lineQuote });
        }
      }
      if (command === "castsequence") {
        const reset = line.match(/reset=([^\s]+)/i);
        if (reset) {
          for (const token of reset[1].toLowerCase().split("/")) {
            if (!(RESET_WORDS.has(token) || /^\d+(\.\d+)?$/.test(token))) {
              resets.push({ token, quote: lineQuote });
            }
          }
        }
      }
    }
  }

  if (hard.size > 0) {
    const names = [...hard.keys()].map((c) => `/${c}`).join(", ");
    out.push(finding("combat-blocked-hard", where, `${names} ${hard.size === 1 ? "is" : "are"} blocked in combat.`, [...hard.values()][0]));
  }
  if (partial.size > 0) {
    const names = [...partial.keys()].map((c) => `/${c}`).join(", ");
    out.push(finding("combat-blocked-partial", where, `${names} ${partial.size === 1 ? "is" : "are"} partly blocked in combat.`, [...partial.values()][0]));
  }
  if (contradictions.length > 0) {
    const pairs = [...new Set(contradictions.map((c) => c.pair))];
    out.push(finding("condition-contradiction", where, `${contradictions.length} ${contradictions.length === 1 ? "clause holds" : "clauses hold"} conditions that cancel each other out, such as ${pairs.slice(0, 3).join(", ")}.`, contradictions[0].quote));
  }
  if (unbalanced.length > 0) {
    out.push(finding("brackets-unbalanced", where, `${unbalanced.length} ${unbalanced.length === 1 ? "line has" : "lines have"} square brackets that do not pair up.`, unbalanced[0]));
  }
  if (resets.length > 0) {
    const tokens = [...new Set(resets.map((r) => r.token))];
    out.push(finding("castsequence-reset-unknown", where, `"${tokens.slice(0, 3).join('", "')}" is not a reset option the wiki lists.`, resets[0].quote));
  }
}

export interface StepCheckContext {
  classId?: unknown;
  wowPatch?: unknown;
  keyPress?: string;
  keyRelease?: string;
}

// One step on its own, for the line under each step box in the Workshop builder.
// The same rules as checkDecoded, minus the "getting close to 255" note, which the
// character counter next to the box already shows.
export function checkStep(text: string, context: StepCheckContext = {}): CheckFinding[] {
  if (!text.trim()) {
    return [];
  }
  const flavour = catalogFlavourForPatch(context.wowPatch);
  const classKey = classIdToCatalogKey(context.classId);
  const steps: StepRef[] = [{ text, label: "this step" }];
  const where = "This step";
  const findings: CheckFinding[] = [];
  checkLengths(steps, context.keyPress || "", context.keyRelease || "", where, findings);
  checkSpells(steps, classKey, flavour, where, findings);
  checkSpellIds(steps, where, findings);
  checkSyntax(steps, where, findings);
  checkCooldownPairs(steps, where, findings);
  checkConditions(steps, where, findings);

  const order: Record<CheckTier, number> = { error: 0, warning: 1, note: 2 };
  return findings
    .filter((f) => f.rule !== "step-near-limit")
    .map((f) => {
      // The grouped wording ("1 step (1) goes past...") reads badly under a single box.
      if (f.rule === "modifiers-dropped") {
        const total = macroLength(text) + keyLinesLength(context.keyPress || "", context.keyRelease || "");
        return { ...f, detail: `${total} characters with Key Press and Key Release added, the most that fits is ${LIMITS.macroChars}.` };
      }
      return f;
    })
    .sort((a, b) => order[a.tier] - order[b.tier]);
}

// `decoded` is the object decodeExport returns (or the decode route's trimmed
// copy of it). `requestedFlavour` is used when the export names no game version.
export function checkDecoded(decoded: unknown, requestedFlavour: CatalogFlavour = "retail"): CheckReport {
  const data = (decoded || {}) as Loose;
  const meta = (data.meta || {}) as Loose;
  const exportMeta = (meta.exportMeta || {}) as Loose;
  const envelope = (meta.envelope || {}) as Loose;
  const patch = envelope.wowPatch || exportMeta.wowPatch;
  const flavour: CatalogFlavour = typeof patch === "string" && patch.trim() ? catalogFlavourForPatch(patch) : requestedFlavour;

  const findings: CheckFinding[] = [];
  let stepCount = 0;
  const sequences = asArray(data.sequences) as Loose[];

  for (const seq of sequences) {
    const name = String(seq.name || "Sequence");
    const classKey = classIdToCatalogKey(seq.classId);
    const versions = asArray(seq.versions) as Loose[];
    const list = versions.length > 0 ? versions : [seq];
    list.forEach((version, vi) => {
      const steps: StepRef[] = [];
      const actions = asArray(version.actions || version.blocks);
      if (actions.length > 0) {
        collectSteps(actions, "", steps);
      } else {
        for (const s of playedSteps(asArray(version.steps) as Loose[])) {
          const text = [...asArray(s.preMarkers), s.text, ...asArray(s.postMarkers)].filter((p) => typeof p === "string" && p).join("\n");
          if (text.trim()) {
            steps.push({ text: String(s.text || text), label: `step ${steps.length + 1}` });
          }
        }
      }
      stepCount += steps.length;
      const where = list.length > 1 ? `${name}, ${String(version.name || `version ${vi + 1}`)}` : name;
      checkLengths(steps, String(version.keyPress || ""), String(version.keyRelease || ""), where, findings);
      checkSpells(steps, classKey, flavour, where, findings);
      checkSpellIds(steps, where, findings);
      checkSyntax(steps, where, findings);
      checkCooldownPairs(steps, where, findings);
      checkConditions(steps, where, findings);
      // Bare macro lines come back as one step per line, but a plain WoW macro is
      // one block. Say so when the block as a whole is over the limit, and leave
      // it a warning, because the same lines are fine as steps of a sequence.
      if (meta.format === "Plain text" && steps.length > 1) {
        const whole = steps.map((s) => s.text).join("\n");
        const length = macroLength(whole);
        const lineOver = findings.some((f) => f.rule === "step-too-long" && f.where.startsWith(where));
        if (length > Number(LIMITS.macroChars) && !lineOver) {
          const found = finding("plain-text-over-limit", where, `${length} characters as one macro, the most a macro can hold is ${LIMITS.macroChars}.`);
          const suggestion = splitStep(whole, Number(LIMITS.macroChars));
          if (suggestion) {
            found.suggestion = suggestion;
          }
          findings.push(found);
        }
      }
    });
  }

  const order: Record<CheckTier, number> = { error: 0, warning: 1, note: 2 };
  findings.sort((a, b) => order[a.tier] - order[b.tier]);
  const counts: Record<CheckTier, number> = { error: 0, warning: 0, note: 0 };
  for (const f of findings) {
    counts[f.tier] += 1;
  }
  return { flavour, sequences: sequences.length, steps: stepCount, findings, counts };
}
