import { conditionEmsCannotRead, isVarCondition } from "./conditionCheck";
import { pausePresses } from "./gripPause";
import { macroLength } from "./macroLength";

// How long each step box really is once GRIP-EMS has written the If conditions
// around it into its lines. A port of the If branch of AC._compileNode and of
// MacroSyntax's Parse, Negate, InjectIntoOptions and Serialize (GRIP-EMS
// v2.4.31). Contains material from GRIP - Enhanced Macro Sequencer by Sataana,
// used with permission. Only lengths are used from it: the export itself is untouched, EMS
// does this in game.

export interface LengthNode {
  id: string;
  type: string;
  macro?: string;
  disabled?: boolean;
  clicks?: number;
  ms?: number;
  gcd?: number;
  legacyOrder?: boolean;
  repeat?: number;
  stepFunction?: string;
  variable?: string;
  children?: LengthNode[];
  then?: LengthNode[];
  else?: LengthNode[];
}

export interface StepLength {
  /** Characters in the line EMS builds, before Key Press and Key Release. */
  length: number;
  /** Then and Else were joined into one line in game. */
  joined: boolean;
}

interface Conditional { key: string; neg: boolean; args: string[]; target: string | null }
type Bracket = Conditional[];
interface Clause { conditions: Bracket[]; value: string }
interface Compiled { text: string; ids: string[]; joined?: boolean }

const CONDITIONAL_COMMANDS = new Set([
  "cast", "castrandom", "castsequence", "use", "usetalents", "useshapeshift", "cancelaura", "cancelform",
  "stopcasting", "stopattack", "equip", "equipslot", "equipset", "target", "targetenemy", "targetfriend",
  "focus", "clearfocus", "assist", "cleartarget", "petattack", "petfollow", "petstay", "petpassive",
  "petdefensive", "petaggressive", "petautocaston", "petautocastoff", "summonpet", "dismount", "click",
  "show", "showtooltip", "startattack", "stopmacro",
].map((c) => `/${c}`));

// A loop or a pause can make far more steps than are worth measuring, and only
// "exactly one step" changes anything, so a branch stops growing here.
const MAX_PER_BRANCH = 200;

function parseBracket(inner: string): Bracket {
  const out: Bracket = [];
  for (const token of inner.split(",")) {
    let s = token.trim();
    if (!s) continue;
    if (s.startsWith("@") || s.startsWith("target=")) {
      out.push({ key: "", neg: false, args: [], target: s });
      continue;
    }
    let neg = false;
    if (s.length > 2 && s.startsWith("no")) {
      neg = true;
      s = s.slice(2);
    }
    const colon = s.indexOf(":");
    out.push(colon === -1
      ? { key: s, neg, args: [], target: null }
      : { key: s.slice(0, colon), neg, args: s.slice(colon + 1).split("/").filter(Boolean), target: null });
  }
  return out;
}

function parseClause(text: string): Clause {
  const conditions: Bracket[] = [];
  let rest = text.trimStart();
  while (rest.startsWith("[")) {
    const close = rest.indexOf("]", 1);
    if (close === -1) break;
    conditions.push(parseBracket(rest.slice(1, close)));
    rest = rest.slice(close + 1).trimStart();
  }
  return { conditions, value: rest.trim() };
}

function parseOptions(options: string): Clause[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < options.length; i++) {
    if (options[i] === "[") depth++;
    else if (options[i] === "]") depth--;
    else if (options[i] === ";" && depth === 0) {
      parts.push(options.slice(start, i));
      start = i + 1;
    }
  }
  if (start < options.length) parts.push(options.slice(start));
  return parts.map(parseClause);
}

function writeConditional(c: Conditional): string {
  if (c.target !== null) return c.target;
  return `${c.neg ? "no" : ""}${c.key}${c.args.length ? `:${c.args.join("/")}` : ""}`;
}

function writeClauses(clauses: Clause[]): string {
  return clauses.map((clause) => {
    const brackets = clause.conditions.map((b) => `[${b.map(writeConditional).join(",")}]`).join("");
    return brackets && clause.value ? `${brackets} ${clause.value}` : brackets || clause.value;
  }).join("; ");
}

function negate(list: Bracket[]): Bracket[] {
  const out: Bracket[] = [];
  const recurse = (index: number, picked: Conditional[], targets: Conditional[]) => {
    if (out.length >= 8) return;
    if (index >= list.length) {
      out.push([...targets, ...picked.map((c) => ({ ...c, neg: !c.neg }))]);
      return;
    }
    const nextTargets = [...targets, ...list[index].filter((c) => c.target !== null)];
    for (const c of list[index].filter((x) => x.target === null)) {
      recurse(index + 1, [...picked, c], nextTargets);
    }
  };
  // A bracket holding only targets cannot be turned around, and EMS then
  // writes nothing. Saying so up front also keeps a long list of brackets from
  // being explored for no result.
  if (list.length && list.every((b) => b.some((c) => c.target === null))) recurse(0, [], []);
  return out;
}

function inject(options: string, conditions: Bracket[]): string {
  const clauses = parseOptions(options);
  if (!clauses.length) clauses.push({ conditions: [], value: "" });
  for (const clause of clauses) {
    const own = clause.conditions;
    if (!conditions.length) continue;
    if (conditions.length === 1) {
      if (!own.length) {
        clause.conditions = [[...conditions[0]]];
      } else {
        const have = new Set(own[0].map(writeConditional));
        clause.conditions = [[...conditions[0].filter((c) => !have.has(writeConditional(c))), ...own[0]], ...own.slice(1)];
      }
    } else {
      clause.conditions = [...conditions, ...own];
    }
  }
  return writeClauses(clauses);
}

const command = (line: string) => line.match(/^(\/\S+)/)?.[1] ?? "";
const isComment = (line: string) => /^\s*--/.test(line);

function injectLine(line: string, conditions: Bracket[]): string {
  if (!line || line.startsWith("#") || isComment(line)) return line;
  const cmd = command(line);
  if (!cmd) return `/cast ${inject(line, conditions)}`;
  if (!CONDITIONAL_COMMANDS.has(cmd)) return line;
  const injected = inject(line.slice(cmd.length + 1), conditions);
  return injected ? `${cmd} ${injected}` : cmd;
}

function injectStep(step: Compiled, conditions: Bracket[]): Compiled {
  return { ...step, text: step.text.split("\n").map((l) => injectLine(l, conditions)).join("\n") };
}

function compileList(nodes: LengthNode[]): Compiled[] {
  const out: Compiled[] = [];
  for (const node of nodes) {
    if (out.length >= MAX_PER_BRANCH) break;
    for (const step of compileNode(node)) out.push(step);
  }
  return out;
}

function compileNode(node: LengthNode): Compiled[] {
  if (node.disabled) return [];
  if (node.type === "action") {
    return node.macro?.trim() ? [{ text: node.macro, ids: [node.id] }] : [];
  }
  if (node.type === "pause") {
    const presses = Math.min(MAX_PER_BRANCH, pausePresses({ ...node }));
    return Array.from({ length: presses }, () => ({ text: "", ids: [] }));
  }
  if (node.type === "loop") {
    const inner = compileList(node.children || []);
    // EMS plays a marked Random loop once, whatever its repeat.
    const playsOnce = node.legacyOrder === true && node.stepFunction === "Random";
    const rounds = playsOnce ? 1 : Math.min(Math.max(1, Math.floor(Number(node.repeat) || 1)), 50);
    const out: Compiled[] = [];
    for (let i = 0; i < rounds && out.length < MAX_PER_BRANCH; i++) out.push(...inner);
    return out;
  }
  if (node.type !== "if") return []; // an embed's lines belong to another sequence

  const condition = (node.variable || "").trim() || "= true";
  if (isVarCondition(condition)) {
    // Nothing is added to the lines. A variable can pick either side, so both
    // are measured.
    const fixed = condition.match(/^=\s*(true|false)$/);
    if (fixed) return compileList((fixed[1] === "true" ? node.then : node.else) || []);
    return [...compileList(node.then || []), ...compileList(node.else || [])];
  }
  if (conditionEmsCannotRead(condition)) {
    // EMS drops the block, which the builder says elsewhere. Count the lines as
    // typed so the boxes inside still show a number.
    return [...compileList(node.then || []), ...compileList(node.else || [])];
  }

  const brackets = condition.startsWith("[")
    ? [...condition.matchAll(/\[([^\]]*)\]/g)].map((m) => parseBracket(m[1].trim()))
    : [parseBracket(condition)];
  const negated = negate(brackets);
  const yes = compileList(node.then || []);
  const no = compileList(node.else || []);

  if (yes.length === 1 && no.length === 1) {
    const [t, f] = [yes[0], no[0]];
    const tCmd = command(t.text);
    const fCmd = command(f.text);
    const cmd = tCmd || "/cast";
    const oneLine = !t.text.includes("\n") && !f.text.includes("\n") && !isComment(t.text) && !isComment(f.text);
    if (oneLine && cmd === (fCmd || "/cast") && CONDITIONAL_COMMANDS.has(cmd)) {
      const tRest = tCmd ? t.text.slice(tCmd.length + 1) : t.text;
      const fRest = fCmd ? f.text.slice(fCmd.length + 1) : f.text;
      const injected = inject(tRest, brackets);
      const fallback = tRest.includes("[") ? inject(fRest, negated) : fRest;
      const single = injected ? `${cmd} ${injected}` : cmd;
      if (!fallback) return [{ ...t, text: single }];
      return [{ text: `${single}; ${fallback}`, ids: [...t.ids, ...f.ids], joined: true }];
    }
  }

  return [...yes.map((s) => injectStep(s, brackets)), ...no.map((s) => injectStep(s, negated))];
}

export function compiledStepLengths(nodes: LengthNode[]): Map<string, StepLength> {
  const out = new Map<string, StepLength>();
  for (const step of compileList(nodes)) {
    const length = macroLength(step.text);
    for (const id of step.ids) {
      const known = out.get(id);
      if (!known || length > known.length) out.set(id, { length, joined: Boolean(step.joined) });
    }
  }
  return out;
}

// The one over-limit message, under the step box and in the list at the bottom.
export function overLimitMessage(length: number, keyCost: number): string | null {
  if (length + keyCost <= 255) return null;
  const parts: string[] = [];
  if (keyCost > 0) parts.push("GRIP-EMS skips both Key Press and Key Release on this step");
  if (length > 255) parts.push("the step itself gets cut off at 255");
  return `${length + keyCost} of 255 characters, so in game ${parts.join(", and ")}. Shorten it or split it into two steps.`;
}
