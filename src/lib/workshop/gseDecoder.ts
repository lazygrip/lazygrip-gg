import zlib from "node:zlib";
import {
  assertEncodedExportWithinLimit,
  EXPORT_TOO_LARGE_MESSAGE,
  INFLATE_LIMITS,
  isOutputLimitError
} from "./limits";
import { CborReader } from "./emsDecoder";
import { encodeCbor } from "./cborEncode";
import { detectExportFormat, FORMAT_ERRORS } from "./serialization";
import type { DecodeResult } from "./types";
import { catalogFlavourForPatch, translateSpellTokensKeepingIds } from "./spellCatalog";
import type { CatalogFlavour } from "./spellCatalog";
import { macroLength } from "./macroLength";

type LooseRecord = Record<string, any>;

const EXPORT_PREFIX = /^!GSE3!/i;
const BLOCK_TYPES = new Set(["Action", "Loop", "Repeat", "Pause", "If", "Embed"]);
// The settings of a sequence that name the version it plays in one kind of content.
const CONTEXTS = [
  "Normal", "Raid", "Arena", "PVP", "Mythic", "MythicPlus", "Heroic", "Dungeon", "Timewalking", "Party", "Scenario"
];
// The most characters of a macro that the game takes.
const MAX_MACRO_LENGTH = 255;

const CLASS_BY_ID: Record<number, string> = {
  1: "Warrior",
  2: "Paladin",
  3: "Hunter",
  4: "Rogue",
  5: "Priest",
  6: "Death Knight",
  7: "Shaman",
  8: "Mage",
  9: "Warlock",
  10: "Monk",
  11: "Druid",
  12: "Demon Hunter",
  13: "Evoker"
};

const SPEC_BY_ID: Record<number, { name: string; classId: number }> = {
  62: { name: "Arcane", classId: 8 },
  63: { name: "Fire", classId: 8 },
  64: { name: "Frost", classId: 8 },
  65: { name: "Holy", classId: 2 },
  66: { name: "Protection", classId: 2 },
  70: { name: "Retribution", classId: 2 },
  71: { name: "Arms", classId: 1 },
  72: { name: "Fury", classId: 1 },
  73: { name: "Protection", classId: 1 },
  102: { name: "Balance", classId: 11 },
  103: { name: "Feral", classId: 11 },
  104: { name: "Guardian", classId: 11 },
  105: { name: "Restoration", classId: 11 },
  250: { name: "Blood", classId: 6 },
  251: { name: "Frost", classId: 6 },
  252: { name: "Unholy", classId: 6 },
  253: { name: "Beast Mastery", classId: 3 },
  254: { name: "Marksmanship", classId: 3 },
  255: { name: "Survival", classId: 3 },
  256: { name: "Discipline", classId: 5 },
  257: { name: "Holy", classId: 5 },
  258: { name: "Shadow", classId: 5 },
  259: { name: "Assassination", classId: 4 },
  260: { name: "Outlaw", classId: 4 },
  261: { name: "Subtlety", classId: 4 },
  262: { name: "Elemental", classId: 7 },
  263: { name: "Enhancement", classId: 7 },
  264: { name: "Restoration", classId: 7 },
  265: { name: "Affliction", classId: 9 },
  266: { name: "Demonology", classId: 9 },
  267: { name: "Destruction", classId: 9 },
  268: { name: "Brewmaster", classId: 10 },
  269: { name: "Windwalker", classId: 10 },
  270: { name: "Mistweaver", classId: 10 },
  577: { name: "Havoc", classId: 12 },
  581: { name: "Vengeance", classId: 12 },
  1480: { name: "Devourer", classId: 12 },
  1467: { name: "Devastation", classId: 13 },
  1468: { name: "Preservation", classId: 13 },
  1473: { name: "Augmentation", classId: 13 }
};

// WoW Forever has one specialisation for each class. Its id tells the class and names no spec.
const CLASS_BY_FOREVER_SPEC: Record<number, number> = {
  1482: 8, 1484: 11, 1485: 3, 1486: 2, 1487: 5, 1488: 4, 1489: 7, 1490: 9, 1491: 1
};

function decodeGSEExport(input: unknown): DecodeResult {
  return normalizeDecodedGSE(decodeGSEValue(input));
}

/** What an export string holds, as it was before the source encoded it. */
function decodeGSEValue(input: unknown): unknown {
  const cleaned = String(input || "").trim().replace(/\s+/g, "");

  if (!cleaned) {
    throw new Error("Paste a GSE export code first.");
  }

  assertEncodedExportWithinLimit(cleaned);

  const format = detectExportFormat(cleaned);
  if (format === "GSE3_ENCRYPTED") {
    throw new Error(FORMAT_ERRORS.GSE3_ENCRYPTED);
  }

  if (format !== "GSE3") {
    throw new Error("Expected an export code beginning with !GSE3!.");
  }

  const payload = cleaned.replace(EXPORT_PREFIX, "");
  const compressed = Buffer.from(payload, "base64");

  if (!compressed.length) {
    throw new Error("The export payload is empty or not valid Base64.");
  }

  let inflated;
  try {
    inflated = decompressGSEPayload(compressed);
  } catch (error) {
    if (error instanceof Error && error.message === EXPORT_TOO_LARGE_MESSAGE) {
      throw error;
    }
    throw new Error("The export payload could not be inflated as GSE3 data.");
  }

  try {
    return unwrapCborValue(new CborReader(inflated).decode());
  } catch (error) {
    throw new Error("The export payload is not valid GSE3 CBOR data.");
  }
}

// Normalize an already-decoded GSE CBOR object (map/array/collection container)
// into the { meta, sequences } result shape. Shared by decodeGSEExport and the
// GRIP Forge (!FRG1!) import path, whose version 1 envelope wraps a GSE collection.
function normalizeDecodedGSE(decodedInput: unknown): DecodeResult {
  const decoded = unwrapCborValue(decodedInput);
  const sequences = normalizeImportPayload(decoded);
  const exportProfile = readSequenceProfile(sequences[0]) as Record<string, any>;

  for (const sequence of sequences) {
    if (!sequence.class && exportProfile.class) {
      sequence.class = exportProfile.class;
      sequence.classId = exportProfile.classId;
    }
    if (!sequence.spec && exportProfile.spec) {
      sequence.spec = exportProfile.spec;
      sequence.specId = exportProfile.specId;
    }
  }

  const primary = (sequences[0] || {}) as Record<string, any>;
  const metaData = primary.metaData || {};
  const rootType = typeof decoded === "object" && decoded && !Array.isArray(decoded)
    ? (decoded as LooseRecord).type || (decoded as LooseRecord).Type
    : null;

  return {
    meta: {
      format: "GSE3",
      type: rootType || (sequences.length > 1 ? "COLLECTION" : "SEQUENCE"),
      class: exportProfile.class || primary.class || "",
      classId: exportProfile.classId || primary.classId || null,
      spec: exportProfile.spec || primary.spec || "",
      specId: exportProfile.specId || primary.specId || null,
      profileSource: exportProfile.profileSource || null,
      exportMeta: {
        author: metaData.Author || metaData.author || "",
        description: metaData.Help || metaData.help || "",
        collectionName: "",
        url: "",
        helplink: metaData.Helplink || metaData.helplink || "",
        helpUrl: metaData.HelpURL || metaData.helpUrl || "",
        platformId: metaData.PlatformID || metaData.platformId || "",
        checksum: metaData.Checksum || metaData.checksum || "",
        gseVersion: metaData.GSEVersion || metaData.gseVersion || null
      }
    },
    sequences
  };
}

function normalizeImportPayload(decoded: unknown): LooseRecord[] {
  const entries = collectSequenceEntries(unwrapCollectionContainer(unwrapCborValue(decoded)));

  if (!entries.length) {
    throw new Error("The GSE export did not contain a recognizable sequence.");
  }

  return entries.map((entry: LooseRecord, index: number) => normalizeSequence(entry.name || `Sequence ${index + 1}`, entry.value));
}

function unwrapCollectionContainer(root: unknown): unknown {
  if (!root || typeof root !== "object" || Array.isArray(root)) {
    return root;
  }

  const record = normalizeRecord(root);
  const nested = record.payload || record.Payload;
  if (nested && typeof nested === "object") {
    return nested;
  }

  return root;
}

function collectSequenceEntries(container: unknown): Array<{ name: string; value: unknown }> {
  if (Array.isArray(container)) {
    if (container.length >= 2 && typeof container[1] === "object" && container[1] !== null) {
      return [{
        name: typeof container[0] === "string" ? container[0] : nameInMetadata(container[1]) || "Sequence",
        value: container[1]
      }];
    }

    return container
      .filter((item: unknown) => item && typeof item === "object")
      .map((item: LooseRecord, index: number) => ({
        name: nameInMetadata(item) || `Sequence ${index + 1}`,
        value: item
      }));
  }

  if (!container || typeof container !== "object") {
    return [];
  }

  const record = normalizeRecord(container);
  const sequenceMap = record.Sequences || record.sequences;
  if (sequenceMap && typeof sequenceMap === "object") {
    return Object.entries(sequenceMap)
      .map(([name, value]) => ({ name, value: collectionMember(value) }))
      .filter(({ value }) => value && typeof value === "object");
  }

  if (record.MetaData || record.metaData || record.Versions || record.Macros || record.MacroVersions || record.Actions || record.actions) {
    return [{
      name: nameInMetadata(record) || "Sequence",
      value: record
    }];
  }

  return Object.entries(record)
    .filter(([, value]) => value && typeof value === "object")
    .filter(([, value]) => {
      const sequence = normalizeRecord(value);
      return sequence.MetaData || sequence.metaData || sequence.Versions || sequence.Macros || sequence.MacroVersions || sequence.Actions || sequence.actions;
    })
    .map(([name, value]) => ({ name, value }));
}

/** A collection holds a sequence as it is, as a pair of its name and the sequence, or as an export string of its own. */
function collectionMember(value: unknown): unknown {
  const member = typeof value === "string" ? decodeGSEValue(value) : value;
  return Array.isArray(member) && typeof member[1] === "object" ? member[1] : member;
}

/**
 * The metadata of a sequence. The oldest strings have no table for it and hold its fields beside MacroVersions, so
 * there it is made of those (movedMetadata in GRIP-EMS). A name with a small first letter is a field of EMS itself.
 * Each field that names a version gets the number that version has here.
 */
function sequenceMetadata(sequence: unknown): LooseRecord {
  const record = normalizeRecord(sequence);
  const entries = findVersionEntries(record);
  const own = [record.MetaData, record.metaData].find(isTable);
  const beside = entries && entries === record.MacroVersions
    ? Object.fromEntries(Object.entries(record).filter(([key, value]) => /^[A-Z]/.test(key) && !isTable(value)))
    : {};
  const metaData = own ? normalizeRecord(own) : beside;

  const moved = ["Default", "default", ...CONTEXTS]
    .filter(field => field in metaData)
    .map(field => [field, movedIndex(metaData[field], entries)]);
  return { ...metaData, ...Object.fromEntries(moved) };
}

/**
 * The number a version has after its list is closed up (LI.MovedIndex in GRIP-EMS): 0 is version 1, and a number in a
 * gap is the last version. A number past the end stays as it is.
 */
function movedIndex(value: unknown, entries: unknown): unknown {
  const number = readNumber(value);
  if (number === null) {
    return value;
  }
  if (number === 0) {
    return 1;
  }
  const numbers = getChildEntries(entries).map(entry => Number(entry.key));
  const last = numbers[numbers.length - 1] ?? 0;
  const isInGap = number > 0 && number < last && Number.isInteger(number);
  return numbers.indexOf(number) + 1 || (isInGap ? numbers.length : number);
}

function isTable(value: unknown): boolean {
  return typeof value === "object" && value !== null;
}

function nameInMetadata(sequence: unknown): string {
  const metaData = sequenceMetadata(sequence);
  return metaData.Name || metaData.name || "";
}

function normalizeSequence(name: string, sequence: unknown): LooseRecord {
  const record = normalizeRecord(sequence);
  const metaData = sequenceMetadata(record);
  const profile = readClassInfo(metaData);
  const wowPatch = readForeverPatch(metaData);
  const versions = normalizeVersions(record, catalogFlavourForPatch(wowPatch));
  const defaultVersion = readDefaultVersion(record, versions);

  if (!versions.length) {
    throw new Error("The GSE export did not contain any macro blocks.");
  }

  return {
    name,
    description: metaData.Help || metaData.help || metaData.Notes || metaData.HelpTxt || "",
    class: profile.class,
    classId: profile.classId,
    spec: profile.spec,
    specId: profile.specId,
    defaultVersion,
    metaData,
    ...(wowPatch ? { wowPatch } : {}),
    versions,
    steps: (versions.find(version => version.index === defaultVersion) || versions[0]).steps || []
  };
}

// GSE stamps MetaData.TOC with the client's interface version when a sequence is
// saved in its editor. GSE.TOCFlavour calls a TOC Forever when its major,
// floor(toc / 10000), is 1 and its minor, floor(toc / 100) % 100, is 60 or more.
// For such a TOC this gives the patch in the form catalogFlavourForPatch reads,
// 16001 giving "1.60.1". Any other TOC, or none, gives "", which reads as retail.
function readForeverPatch(metaData: LooseRecord): string {
  const toc = Number(metaData.TOC ?? metaData.toc);
  if (!Number.isFinite(toc) || toc <= 0) {
    return "";
  }
  const major = Math.floor(toc / 10000);
  const minor = Math.floor(toc / 100) % 100;
  return major === 1 && minor >= 60 ? `${major}.${minor}.${Math.floor(toc) % 100}` : "";
}

// The order of LI.RepairSequence in GRIP-EMS, which passes over one that is empty.
function findVersionEntries(record: LooseRecord): LooseRecord | undefined {
  return [record.Versions, record.Macros, record.MacroVersions, record.versions, record.macros]
    .find(entries => entries && typeof entries === "object" && Object.keys(entries).length > 0);
}

function normalizeVersions(sequence: unknown, flavour: CatalogFlavour): LooseRecord[] {
  const record = normalizeRecord(sequence);
  const versionEntries = findVersionEntries(record);

  let versions: LooseRecord[] = [];
  if (versionEntries) {
    // Closed up in the order of their numbers, as movedIndex counts them.
    versions = getChildEntries(versionEntries).map(({ value }, index) => normalizeVersion(value, index + 1, flavour));
  } else if (record.Actions || record.actions) {
    versions = [normalizeVersion(record, 1, flavour)];
  }

  versions = versions.filter((version: LooseRecord) => version.blocks.length > 0);
  return versions;
}

/** Text without the colours, links and icons that the editor of the source put in it (LI.PlainText in GRIP-EMS). */
function plainText(value: string, isCode = false): string {
  if (!value.includes("|")) {
    return value;
  }
  const text = value.replace(/\|\|/g, "|");
  const withoutColours = (part: string) => part.replace(/\|c[0-9a-fA-F]{8}/g, "").replace(/\|cn\w+:/g, "").replace(/\|r/g, "");
  if (isCode || /^\s*=/.test(text)) {
    return withoutColours(text);
  }
  // The colours go first, so that no bar is left inside a link or an icon.
  return withoutColours(text.replace(/^([^\S\n]*)\|cast/gm, "$1/cast"))
    .replace(/\|T[^|]*\|t/g, "")
    .replace(/\|A[^|]*\|a/g, "")
    .replace(/\|H[^|]*\|h([^|]*)\|h/g, "$1");
}

/** Text, or a list of lines or blocks, with plainText done for every text in it. */
function plainTexts(value: unknown, isCode = false): unknown {
  if (typeof value === "string") {
    return plainText(value, isCode);
  }
  if (Array.isArray(value)) {
    return value.map(item => plainTexts(item));
  }
  return isTable(value)
    ? Object.fromEntries(Object.entries(value as LooseRecord)
      .map(([key, item]) => [key, plainTexts(item, key === "Variable" || key === "Condition")]))
    : value;
}

/** A step with the comments before it on top, the nearest first, as far as they fit (withNotes in GRIP-EMS). */
function withNotes(notes: string[], text: string, flavour: CatalogFlavour): string {
  const trimmed = text.trim();
  // The name of a macro, and an expression over several lines, are read as such only without a comment on top.
  const isMacroName = !/\n|^[/#=]|^--|^~\w+~$/.test(trimmed);
  if (isMacroName || /^\s*=[^]*\n/.test(text)) {
    return text;
  }
  let size = macroLength(translateSpellTokensKeepingIds(text, flavour));
  let result = text;
  for (const note of [...notes].reverse()) {
    size += macroLength(note) + 1;
    if (size > MAX_MACRO_LENGTH) {
      break;
    }
    result = `${note}\n${result}`;
  }
  return result;
}

/** One macro block for each line that holds text. A line of comment joins the next one (addLineBlocks in GRIP-EMS). */
function lineBlocks(lines: unknown, flavour: CatalogFlavour): LooseRecord[] {
  const blocks: LooseRecord[] = [];
  let notes: string[] = [];
  const entries = typeof lines === "string"
    ? [lines]
    : getChildEntries(lines).filter(({ key }) => Number(key) >= 1).map(({ value }) => value);
  for (const line of entries) {
    if (typeof line !== "string" || !line.trim()) {
      continue;
    }
    if (line.split(/[\r\n]+/).every(part => !part.trim() || /^\s*--/.test(part))) {
      notes.push(line);
    } else {
      blocks.push({ Type: "Action", type: "macro", macro: withNotes(notes, line, flavour) });
      notes = [];
    }
  }
  return blocks;
}

/**
 * A version with its blocks in Actions. One from before 2021 holds its steps as lines in its own list, and gets the
 * blocks that Preparation:ListToBlocks in GRIP-EMS makes of them.
 */
function versionWithBlocks(version: unknown, flavour: CatalogFlavour): LooseRecord {
  const record = normalizeRecord(version);
  const own = getChildEntries(version).map(({ value }) => value);
  const holdsText = own.some(value => typeof value === "string" && value.trim());
  if (isTable(record.Actions) || isTable(record.actions) || (own.some(isTable) && !holdsText)) {
    return record;
  }

  const steps = lineBlocks(version, flavour);
  if (!steps.length) {
    return { ...record, Actions: [] };
  }

  const limit = Math.floor(readNumber(record.LoopLimit) ?? 0);
  const loop = { Type: "Loop", StepFunction: record.StepFunction, Repeat: Math.max(limit, 1), Actions: steps };
  return {
    ...record,
    Actions: [
      ...lineBlocks(record.PreMacro, flavour),
      loop,
      ...(limit >= 1 ? lineBlocks(record.PostMacro, flavour) : [])
    ],
    // The loop orders the steps now. A step function of the version too would order them a second time.
    StepFunction: undefined,
    InbuiltVariables: { ...normalizeRecord(record.InbuiltVariables), Combat: record.InbuiltVariables?.Combat || record.Combat }
  };
}

function normalizeVersion(version: unknown, index: number, flavour: CatalogFlavour): LooseRecord {
  const given = normalizeRecord(version);
  const record = versionWithBlocks(plainTexts(version), flavour);
  const actions = record.Actions || record.actions || record;
  const blocks = normalizeBlocks(actions, flavour);
  const flatSteps = flattenBlocks(blocks);

  return {
    index,
    name: given.Label || given.label || given.Name || given.name || `Version ${index}`,
    stepFunction: record.Step || record.StepFunction || record.stepFunction || "",
    resetOnCombat: Boolean(record.InbuiltVariables?.Combat),
    keyPress: joinKeyLines(record.KeyPress || record.keyPress),
    keyRelease: joinKeyLines(record.KeyRelease || record.keyRelease),
    blocks,
    steps: flatSteps.map((step: LooseRecord, stepIndex: number) => ({
      number: stepIndex + 1,
      text: step.text,
      kind: step.kind,
      label: step.label,
      depth: step.depth,
      chars: step.text.length,
      limit: 255,
      ...(step.disabled ? { disabled: true } : {}),
      preMarkers: step.label ? [step.label] : [],
      postMarkers: []
    }))
  };
}

/** Key Press or Key Release: one text, or in an older string a list of lines. */
function joinKeyLines(value: unknown): string {
  const lines = typeof value === "object" ? getChildEntries(value).map(entry => entry.value) : [value];
  return lines.filter(line => typeof line === "string").join("\n").trim();
}

function normalizeBlocks(container: unknown, flavour: CatalogFlavour, depth: number = 0): LooseRecord[] {
  return getChildEntries(container).flatMap((entry: LooseRecord, index: number) => {
    if (typeof entry.value === "string") {
      const text = translateSpellTokensKeepingIds(entry.value.trim(), flavour);
      if (!text) {
        return [];
      }
      return [{
        index: index + 1,
        kind: "Action",
        depth,
        label: "Action",
        text,
        children: []
      }];
    }

    return [normalizeBlock(entry.value, index + 1, depth, flavour)];
  });
}

function normalizeBlock(block: unknown, index: number, depth: number, flavour: CatalogFlavour): LooseRecord {
  if (typeof block === "string") {
    return {
      index,
      kind: "Action",
      depth,
      label: "Action",
      text: translateSpellTokensKeepingIds(block.trim(), flavour),
      children: []
    };
  }

  const record = normalizeRecord(block);
  const normalized = normalizeEnabledBlock(record, index, depth, flavour);
  // The addon that wrote the string leaves such a block out when it builds the macro.
  return record.Disabled || record.disabled ? { ...normalized, disabled: true } : normalized;
}

function normalizeEnabledBlock(record: LooseRecord, index: number, depth: number, flavour: CatalogFlavour): LooseRecord {
  const kind = resolveBlockKind(record);

  if (kind === "Loop" || kind === "If") {
    const children = kind === "If"
      ? normalizeBranches(record, flavour, depth + 1)
      : normalizeBlocks(extractNestedContainer(record), flavour, depth + 1);
    return {
      index,
      kind,
      depth,
      label: buildBlockLabel(kind, record),
      stepFunction: record.StepFunction || record.stepFunction || "Sequential",
      repeat: loopRepeats(record),
      variable: record.Variable || record.variable || "",
      children,
      text: ""
    };
  }

  if (kind === "Repeat") {
    const text = translateSpellTokensKeepingIds(extractBlockText(record), flavour);
    return {
      index,
      kind,
      depth,
      label: buildBlockLabel(kind, record),
      interval: repeatInterval(record),
      text,
      children: []
    };
  }

  if (kind === "Pause") {
    return {
      index,
      kind,
      depth,
      label: buildBlockLabel(kind, record),
      ms: record.MS ?? record.ms ?? "",
      clicks: readNumber(record.Clicks || record.clicks),
      text: "",
      children: []
    };
  }

  if (kind === "Embed") {
    return {
      index,
      kind,
      depth,
      label: buildBlockLabel(kind, record),
      sequence: embeddedName(record),
      text: "",
      children: []
    };
  }

  const text = translateSpellTokensKeepingIds(extractBlockText(record), flavour);
  return {
    index,
    kind: "Action",
    depth,
    label: "Action",
    text,
    children: []
  };
}

/**
 * The blocks of an If, those of the true branch first. Each block says in `branch` which one it is in. Current
 * strings hold the branches as the entries 1 and 2, each a list of blocks. Older ones name one block for each, the first
 * of Actions and of ElseActions, or only a spell.
 */
function normalizeBranches(record: LooseRecord, flavour: CatalogFlavour, depth: number): LooseRecord[] {
  const first = (list: unknown) => getChildEntries(list).slice(0, 1).map(entry => entry.value);
  const oldSpell = record.Spell ? [{ Type: "spell", Spell: record.Spell }] : [];
  const branches = record["1"] !== undefined || record["2"] !== undefined
    ? [record["1"], record["2"]].map(branch => (normalizeRecord(branch).Type ? [branch] : branch))
    : [first(record.Actions).length ? first(record.Actions) : oldSpell, first(record.ElseActions)];
  const [whenTrue, whenFalse] = branches.map(branch => normalizeBlocks(branch, flavour, depth));

  return [
    ...whenTrue.map(block => ({ ...block, branch: "then" })),
    ...whenFalse.map(block => ({ ...block, branch: "else" }))
  ];
}

// Everything inside a switched-off block is off too.
function flattenBlocks(blocks: any[], output: any[] = [], insideOff = false): any[] {
  for (const block of blocks) {
    const disabled = insideOff || Boolean(block.disabled);
    output.push({ ...block, disabled });
    if (block.children?.length) {
      flattenBlocks(block.children, output, disabled);
    }
  }
  return output;
}

// What a block does. "action" is the older name of a pet block.
const BLOCK_CONTENT = new Set(["spell", "item", "toy", "macro", "pet", "action"]);

/**
 * The macro line of a block that names what it does. Only the field of that kind counts, because a block can still carry
 * the fields of a kind it was before. A spell stays as it came: both callers translate the /cast line, where an id of a
 * name that several ids carry stays an id.
 */
function typedBlockText(block: LooseRecord): string {
  const type = String(block.type || "").toLowerCase();
  const kind = BLOCK_CONTENT.has(type) ? type : String(block.Type || "").toLowerCase();
  if (!BLOCK_CONTENT.has(kind) || (kind === "action" && !block.action)) {
    return "";
  }

  const own = kind === "pet" ? block.action : block[kind];
  const content = String(own || block.Spell || block.macro || "").trim();
  if (!content || kind === "macro") {
    return content;
  }

  if ((kind === "pet" || kind === "action") && /^([1-9]|10)$/.test(content)) {
    return `/click PetActionButton${content}`;
  }

  const unit = String(block.unit || "").trim();
  return `${kind === "item" || kind === "toy" ? "/use" : "/cast"} ${unit ? `[@${unit}] ` : ""}${content}`;
}

function extractBlockText(block: LooseRecord): string {
  const typed = typedBlockText(block);
  if (typed) {
    return typed;
  }

  if (block.macro) {
    return String(block.macro);
  }

  const spell = block.spell || block.Spell;
  if (spell) {
    return `/cast ${block.unit ? `[@${block.unit}] ` : ""}${String(spell)}`.trim();
  }

  if (block.item) {
    return `/use ${block.item}`;
  }

  const stackLines = getChildEntries(block)
    .map((entry: { key: string; value: unknown }) => entry.value)
    .filter((value: unknown): value is string => typeof value === "string" && Boolean(value.trim()))
    .map((value: string) => value.trim());

  if (stackLines.length) {
    return stackLines.join("\n");
  }

  const inlineValues = Object.entries(block)
    .filter(([key, value]) => !/^(type|Type|Interval|Repeat|StepFunction|Variable|Sequence|MS|Clicks|Disabled)$/i.test(key))
    .filter(([, value]) => typeof value === "string" && value.trim())
    .map(([, value]) => (value as string).trim());

  return inlineValues.join("\n");
}

/** How often a Loop plays its blocks: the first of the two fields that is a number, and at least once. */
function loopRepeats(block: LooseRecord): number {
  return Math.max(1, Math.floor(readNumber(block.Repeat, block.repeat, block.Count, block.count) ?? 1));
}

/** After how many steps a Repeat block comes back: the first of the two fields that is a number, 0 too, else null. */
function repeatInterval(block: LooseRecord): number | null {
  return readNumber(block.Interval, block.interval, block.Repeat, block.repeat);
}

/** The name an Embed block gives its sequence, in the order of LI.EmbeddedName in GRIP-EMS. */
function embeddedName(block: LooseRecord): string {
  const name = [block.Sequence, block.sequence, block.Spell].find(value => typeof value === "string" && value.trim());
  return String(name || block.SequenceID || "").trim();
}

function buildBlockLabel(kind: string, block: LooseRecord): string {
  if (kind === "Loop") {
    const parts = ["Loop"];
    const stepFunction = block.StepFunction || block.stepFunction;
    if (stepFunction) {
      parts.push(stepFunction);
    }
    parts.push(`×${loopRepeats(block)}`);
    return parts.join(" · ");
  }

  if (kind === "Repeat") {
    const interval = repeatInterval(block);
    return interval ? `Repeat · every ${interval}` : "Repeat";
  }

  if (kind === "Pause") {
    if (block.MS !== undefined && block.MS !== null && block.MS !== "") {
      return ["GCD", "~~GCD~~"].includes(String(block.MS)) ? "Pause · GCD" : `Pause · ${block.MS}ms`;
    }
    if (block.Clicks || block.clicks) {
      return `Pause · ${block.Clicks || block.clicks} clicks`;
    }
    return "Pause";
  }

  if (kind === "If") {
    const variable = block.Variable || block.variable;
    return variable ? `If · ${variable}` : "If";
  }

  if (kind === "Embed") {
    const sequence = embeddedName(block);
    return sequence ? `Embed · ${sequence}` : "Embed";
  }

  return kind;
}

function getChildEntries(container: unknown): Array<{ key: string; value: unknown }> {
  if (Array.isArray(container)) {
    return container
      .map((value: unknown, index: number) => ({ key: String(index + 1), value }))
      .filter(({ value }) => value !== undefined && value !== null);
  }

  if (!container || typeof container !== "object") {
    return [];
  }

  return Object.entries(container)
    .filter(([key, value]) => /^\d+$/.test(key) && value !== undefined && value !== null)
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([key, value]) => ({ key, value }));
}

function extractNestedContainer(record: LooseRecord): unknown {
  if (Array.isArray(record)) {
    return record;
  }

  // Some strings hold the blocks of a loop in a field of their own, and GRIP-EMS reads that one first (loopBlocks).
  if (isTable(record.Actions)) {
    return record.Actions;
  }

  const nestedKeys = new Set([
    "Actions", "actions", "Type", "type", "Repeat", "repeat", "StepFunction", "stepFunction",
    "Interval", "interval", "Variable", "variable", "Sequence", "sequence", "MS", "ms",
    "Clicks", "clicks", "Disabled", "disabled", "Name", "name"
  ]);

  const entries = Object.entries(record).filter(([key]) => /^\d+$/.test(key) || !nestedKeys.has(key));
  if (!entries.length) {
    return record;
  }

  return Object.fromEntries(entries);
}

function resolveBlockKind(record: LooseRecord): string {
  const blockType = String(record.Type || record.type || "Action");
  const match = [...BLOCK_TYPES].find(type => type.toLowerCase() === blockType.toLowerCase());
  if (match) {
    return match;
  }

  if (record.Interval || record.interval) {
    return "Repeat";
  }

  if (record.Repeat !== undefined || record.repeat !== undefined || record.StepFunction || record.stepFunction) {
    return "Loop";
  }

  if (record.Variable || record.variable) {
    return "If";
  }

  if (record.Sequence || record.sequence) {
    return "Embed";
  }

  if (record.MS !== undefined || record.ms !== undefined || record.Clicks || record.clicks) {
    return "Pause";
  }

  return "Action";
}

function decompressGSEPayload(compressed: Buffer): Buffer {
  // Same shape and same reasoning as inflateCompressedPayload in
  // serialization.ts: the cap goes on all three attempts, and an
  // output-limit refusal exits immediately rather than being overwritten by the
  // header errors the other two attempts would raise.
  const attempts = [
    () => zlib.inflateRawSync(compressed, INFLATE_LIMITS),
    () => zlib.inflateSync(compressed, INFLATE_LIMITS),
    () => zlib.unzipSync(compressed, INFLATE_LIMITS)
  ];

  let lastError;
  for (const attempt of attempts) {
    try {
      return attempt();
    } catch (error) {
      if (isOutputLimitError(error)) {
        throw new Error(EXPORT_TOO_LARGE_MESSAGE);
      }
      lastError = error;
    }
  }

  throw lastError;
}

function unwrapCborValue(value: unknown, depth: number = 0): unknown {
  if (depth > 8) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(item => unwrapCborValue(item, depth + 1));
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  if (Object.prototype.hasOwnProperty.call(value, "tag") && Object.prototype.hasOwnProperty.call(value, "value")) {
    const keys = Object.keys(value);
    if (keys.length <= 2 || (keys.length === 3 && keys.includes("tag") && keys.includes("value"))) {
      return unwrapCborValue((value as LooseRecord).value, depth + 1);
    }
  }

  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    result[key] = unwrapCborValue(child, depth + 1);
  }
  return result;
}

function readSequenceProfile(sequence: LooseRecord | undefined): LooseRecord {
  if (!sequence) {
    return {};
  }

  return {
    ...readClassInfo(sequence.metaData || {}),
    profileSource: sequence.metaData ? "exportMeta" : null
  };
}

function readClassInfo(record: unknown): LooseRecord {
  const source = normalizeRecord(record);
  const classId = readNumber(
    source.ClassID,
    source.classID,
    source.ClassId,
    source.classId
  );
  const givenSpec = readNumber(
    source.SpecID,
    source.specID,
    source.SpecId,
    source.specId
  );
  // A client without specializations wrote the number of the class here, 1 to 13, and 0 stood for none.
  const specId = givenSpec !== null && givenSpec > 13 ? givenSpec : null;
  const specInfo = specId ? SPEC_BY_ID[specId] : null;
  const resolvedClassId = classId || specInfo?.classId || CLASS_BY_FOREVER_SPEC[Number(specId)] || null;

  return {
    class: source.Class || source.class || (resolvedClassId != null ? CLASS_BY_ID[resolvedClassId] : "") || "",
    classId: resolvedClassId,
    spec: source.Spec || source.spec || (specInfo ? specInfo.name : ""),
    specId
  };
}

function readDefaultVersion(sequence: unknown, versions: LooseRecord[]): number {
  const record = normalizeRecord(sequence);
  const metaData = sequenceMetadata(record);
  const value = readNumber(
    movedIndex(readNumber(record.DefaultVersion, record.defaultVersion), findVersionEntries(record)),
    metaData.Default,
    metaData.default,
    // A sequence without a default plays the version it names for normal content (LI.DefaultPlace in GRIP-EMS).
    metaData.Normal
  );
  return value && versions.some(version => version.index === value) ? value : 1;
}

function readNumber(...values: unknown[]): number | null {
  for (const value of values) {
    // Number() would read true as 1 and blank text as 0.
    if (typeof value !== "number" && !(typeof value === "string" && value.trim())) {
      continue;
    }
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function normalizeRecord(value: unknown): LooseRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as LooseRecord;
}

function encodeGSEExport(payload: unknown): string {
  const encoded = Buffer.from(encodeCbor(payload as Parameters<typeof encodeCbor>[0]));
  const compressed = zlib.deflateRawSync(encoded);
  return `!GSE3!${compressed.toString("base64")}`;
}

export {
  CONTEXTS,
  decodeGSEExport,
  normalizeDecodedGSE,
  encodeGSEExport,
  normalizeBlocks
};
