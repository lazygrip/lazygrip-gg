import fs from "node:fs";
import path from "node:path";

interface SpellEntry { id: number; name: string; }
interface CatalogInfo {
  version: string | null;
  source: string | null;
  spellCount: number;
  byClass: Record<string, Record<string, string>> | null;
}

// The site carries two spell catalogs. Retail is the default everywhere; a
// WoW Forever sequence is read and written with the Forever catalog, because the
// two clients give different ids to the same spell and each has spells the other
// lacks.
type CatalogFlavour = "retail" | "forever";

const CATALOG_FILES: Record<CatalogFlavour, { json: string; lua: string }> = {
  retail: { json: "spell-catalog.json", lua: "CrossClassSpellCatalog.lua" },
  forever: { json: "spell-catalog-forever.json", lua: "CrossClassSpellCatalogForever.lua" }
};

interface CatalogState {
  catalog: Map<number, string>;
  nameIndex: Map<string, number> | null;
  // The lowercased names that more than one catalog id carries.
  sharedNames: Set<string> | null;
  info: CatalogInfo;
  byClass: Map<string, SpellEntry[]>;
  allSpells: SpellEntry[];
}

// NOTE: __dirname is unreliable inside Next.js's bundled server output (the
// bundle path at runtime does not match the source file's location on disk).
// This repo keeps its spell catalog data at src/lib/data/, resolved from
// process.cwd() (the project root at build/runtime), which is stable in both
// local dev and Vercel's serverless functions.
function resolveDataDir(): string {
  const candidates = [
    path.join(process.cwd(), "src", "lib", "data"),
    path.join(process.cwd(), "data"),
    path.join(__dirname, "..", "data")
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "spell-catalog.json"))) {
      return candidate;
    }
  }
  return candidates[0];
}

const DATA_DIR = resolveDataDir();

// One set of caches per flavour, filled on first use.
const catalogStates = new Map<CatalogFlavour, CatalogState>();

// EMS's own rule (ems/Data/Defaults.lua, IsForeverVersion): a client version
// with major 1 and minor 60 or above is WoW Forever. Classic Era's 1.15 is not.
// Anything else, including no patch at all, reads as retail.
function catalogFlavourForPatch(wowPatch: unknown): CatalogFlavour {
  if (typeof wowPatch !== "string") {
    return "retail";
  }
  const match = wowPatch.trim().match(/^(\d+)\.(\d+)/);
  return match && Number(match[1]) === 1 && Number(match[2]) >= 60 ? "forever" : "retail";
}

// Untyped callers can hand in anything; only the exact string "forever" picks
// the Forever catalog.
function normalizeFlavour(flavour: unknown): CatalogFlavour {
  return flavour === "forever" ? "forever" : "retail";
}

const CLASS_ID_TO_CATALOG_KEY: Record<number, string> = {
  1: "warrior",
  2: "paladin",
  3: "hunter",
  4: "rogue",
  5: "priest",
  6: "deathknight",
  7: "shaman",
  8: "mage",
  9: "warlock",
  10: "monk",
  11: "druid",
  12: "demonhunter",
  13: "evoker"
};

function getSpellName(spellId: unknown, flavour: CatalogFlavour = "retail"): string | null {
  const catalog = loadSpellCatalog(flavour).catalog;
  return catalog.get(Number(spellId)) || null;
}

function getSpellIdByName(spellName: unknown, flavour: CatalogFlavour = "retail"): number | null {
  const name = String(spellName || "").trim();
  if (!name) {
    return null;
  }

  const index = loadNameIndex(flavour);
  return index.get(name.toLowerCase()) || null;
}

function getCatalogInfo(flavour: CatalogFlavour = "retail"): CatalogInfo | null {
  return { ...loadSpellCatalog(flavour).info };
}

function classIdToCatalogKey(classId: unknown): string | null {
  return CLASS_ID_TO_CATALOG_KEY[Number(classId)] || null;
}

function searchSpells(
  { query, classId = 0, limit = 12, flavour = "retail" }: { query?: string; classId?: number; limit?: number; flavour?: CatalogFlavour } = {}
): SpellEntry[] {
  const { byClass, allSpells } = loadSpellCatalog(flavour);

  const normalizedQuery = String(query || "").trim().toLowerCase();
  if (normalizedQuery.length < 2) {
    return [];
  }

  const maxResults = Math.min(Math.max(Number(limit) || 12, 1), 30);
  const classKey = classIdToCatalogKey(classId);
  const pool = classKey && byClass.has(classKey)
    ? byClass.get(classKey)
    : allSpells;

  const results: SpellEntry[] = [];
  for (const spell of pool || []) {
    if (!spell.name.toLowerCase().includes(normalizedQuery)) {
      continue;
    }

    results.push(spell);
    if (results.length >= maxResults) {
      break;
    }
  }

  return results.sort((left, right) => {
    const leftStarts = left.name.toLowerCase().startsWith(normalizedQuery);
    const rightStarts = right.name.toLowerCase().startsWith(normalizedQuery);
    if (leftStarts !== rightStarts) {
      return leftStarts ? -1 : 1;
    }
    return left.name.localeCompare(right.name);
  });
}

// Options of the decode leg (tagForExport false) and of the export leg.
interface ReferenceOptions {
  tagForExport?: boolean;
  bareIds?: boolean;
  flavour?: CatalogFlavour;
  // Decode leg: show the name of every catalog id, and report each name shown.
  nameEveryId?: boolean;
  collect?: CollectSpellId;
  // Export leg: the id carried for a name, if one is.
  carried?: (name: string) => number | null;
}

type ExportOptions = Pick<ReferenceOptions, "bareIds" | "flavour" | "carried">;

// For each lowercased spell name in one macro text, the ids its cast lines held,
// in the order the export leg meets them. The builder keeps this beside a text
// it imported, so an unchanged export emits the ids the import had. An id of 0
// marks a place where the import had the plain name, which leaves as the name.
type CarriedSpellIds = Record<string, number[]>;

type CollectSpellId = (name: string, spellId: number) => void;

// The decode view: every id the catalog knows is shown as its name, a token or a
// bare id alike. An id the catalog does not know stays as it was written.
function translateSpellTokens(macroText: unknown, flavour: CatalogFlavour = "retail"): string {
  return translateMacroText(macroText, flavour);
}

// For a text that goes on to an export with no carrier beside it, as in the GSE
// conversion. On a line the export tags, a token or a bare id shows its name
// only when it is the one id that carries the name, so the export gives that
// same id back, and any other id stays a {spell:NNN} token, which the export
// keeps as it is. On any other line, such as #showtooltip, a token shows its
// name: the export leaves that line alone, and GRIP-EMS does not translate a
// token there, so the game would get the raw token.
function translateSpellTokensKeepingIds(macroText: unknown, flavour: CatalogFlavour = "retail"): string {
  const named = String(macroText || "")
    .split(/\r?\n/)
    .map(line => line.replace(/\{spell:(\d+)\}/gi, (token, spellId) => {
      const name = getSpellName(spellId, flavour);
      if (!name) {
        return token;
      }
      return !isTaggedLine(line) || exportIdForName(name, flavour) === Number(spellId) ? name : token;
    }))
    .join("\n");
  return resolveSpellIdsInMacrotext(named, flavour);
}

// The decode view for a text the builder imports. It also gives the ids that a
// re-export with no carrier would change, or undefined when that re-export
// gives every one of them. A name that more than one id carries leaves as the
// name, so every id shown for such a name is carried.
function translateSpellTokensCarryingIds(
  macroText: unknown,
  flavour: CatalogFlavour = "retail"
): { text: string; spellIds?: CarriedSpellIds } {
  const seen: CarriedSpellIds = {};
  const text = translateMacroText(macroText, flavour, (name, spellId) => {
    const key = name.toLowerCase();
    (seen[key] ||= []).push(spellId);
  });

  const spellIds: CarriedSpellIds = {};
  for (const [key, ids] of Object.entries(seen)) {
    const exportId = exportIdForName(key, flavour) ?? 0;
    if (ids.some(spellId => spellId !== exportId)) {
      spellIds[key] = ids;
    }
  }

  return Object.keys(spellIds).length ? { text, spellIds } : { text };
}

function translateMacroText(macroText: unknown, flavour: CatalogFlavour, collect?: CollectSpellId): string {
  const text = String(macroText || "");
  const resolved = text
    ? text
      .split(/\r?\n/)
      .map(line => resolveSpellIdsInLine(line, flavour, { nameEveryId: true, collect }))
      .join("\n")
    : text;

  // A token outside a cast line, as in #showtooltip, shows the name too.
  return resolved.replace(/\{spell:(\d+)\}/gi, (token, spellId) => {
    return getSpellName(spellId, flavour) || token;
  });
}

// The export leg. A name with an id carried for it gets that id, in the order the
// ids were carried, while the catalog still gives the id that name. Any other
// name gets its id when exactly one id carries it, and stays the name otherwise.
function formatMacroForGripExport(
  macroText: unknown,
  flavour: CatalogFlavour = "retail",
  spellIds?: unknown
): string {
  return tagMacrotextToSpellIds(String(macroText || ""), { flavour, carried: carriedIdLookup(spellIds, flavour) });
}

function carriedIdLookup(spellIds: unknown, flavour: CatalogFlavour): ((name: string) => number | null) | undefined {
  if (!spellIds || typeof spellIds !== "object") {
    return undefined;
  }

  const next = new Map<string, number>();
  return (name: string) => {
    const key = name.toLowerCase();
    const ids = (spellIds as Record<string, unknown>)[key];
    if (!Array.isArray(ids) || !ids.length) {
      return null;
    }
    const position = next.get(key) ?? 0;
    next.set(key, position + 1);
    const spellId = Number(ids[Math.min(position, ids.length - 1)]);
    return getSpellName(spellId, flavour)?.toLowerCase() === key ? spellId : null;
  };
}

function resolveSpellIdsInMacrotext(text: unknown, flavour: CatalogFlavour = "retail"): string {
  if (!text) {
    return String(text ?? "");
  }

  return String(text)
    .split(/\r?\n/)
    .map(line => resolveSpellIdsInLine(line, flavour))
    .join("\n");
}

function tagMacrotextToSpellIds(text: unknown, options: ExportOptions = {}): string {
  if (!text) {
    return String(text ?? "");
  }

  return String(text)
    .split(/\r?\n/)
    .map(line => tagSpellIdsInLine(line, options))
    .join("\n");
}

function formatMacroToBareSpellIds(
  macroText: unknown,
  flavour: CatalogFlavour = "retail",
  spellIds?: unknown
): string {
  const carried = carriedIdLookup(spellIds, flavour);
  return tagMacrotextToSpellIds(String(macroText || ""), { bareIds: true, flavour, carried });
}

function resolveSpellIdsInLine(
  line: string,
  flavour: CatalogFlavour,
  decode: { nameEveryId?: boolean; collect?: CollectSpellId } = {}
): string {
  const lower = line.toLowerCase();

  if ((lower.startsWith("/cast ") || lower.startsWith("/use ")) && !lower.startsWith("/castsequence")) {
    return resolveCastLine(line, { tagForExport: false, flavour, ...decode });
  }

  if (lower.startsWith("/castsequence")) {
    return resolveCastSequenceLine(line, { tagForExport: false, flavour, ...decode });
  }

  return line;
}

// The lines the export leg tags: /cast, /use and /castsequence. On any other
// line it leaves a name as a name and a token as a token.
function isTaggedLine(line: string): boolean {
  const lower = line.toLowerCase();
  return lower.startsWith("/cast ") || lower.startsWith("/use ") || lower.startsWith("/castsequence");
}

function tagSpellIdsInLine(line: string, options: ExportOptions = {}) {
  if (isTaggedLine(line)) {
    return line.toLowerCase().startsWith("/castsequence")
      ? resolveCastSequenceLine(line, { tagForExport: true, ...options })
      : resolveCastLine(line, { tagForExport: true, ...options });
  }

  return line.replace(/\{spell:(\d+)\}/gi, (token, spellId) => {
    if (options.bareIds) {
      return String(spellId);
    }
    return getSpellName(spellId, options.flavour) ? `{spell:${spellId}}` : token;
  });
}

function isInventorySlotNumber(value: string | number | null | undefined): boolean {
  if (!/^\d+$/.test(String(value ?? "").trim())) {
    return false;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 19;
}

function resolveCastLine(line: string, options: ReferenceOptions): string {
  const match = line.match(/^(\/\S+\s+)([\s\S]*)$/);
  if (!match) {
    return line;
  }

  const [, command, rest] = match;
  const commandWord = command.trim().toLowerCase();
  const isUseCommand = commandWord === "/use";

  const { conditions, spellPart } = consumeConditions(rest);
  if (!spellPart) {
    return line;
  }

  const resolvedSegments = spellPart.split(";").map(segment => {
    const trimmed = segment.trim();
    if (!trimmed) {
      return trimmed;
    }

    const { conditions: segmentConditions, spellPart: segmentSpell } = consumeConditions(trimmed);
    const formattedSpell = formatSpellReference(segmentSpell, {
      ...options,
      allowNumericResolution: !isUseCommand,
      isUseCommand
    });

    if (segmentConditions) {
      return `${segmentConditions} ${formattedSpell}`.trim();
    }

    return formattedSpell;
  });

  const joined = resolvedSegments.join("; ");
  return conditions ? `${command}${conditions} ${joined}` : `${command}${joined}`;
}

function resolveCastSequenceLine(line: string, options: ReferenceOptions): string {
  const match = line.match(/^(\/castsequence\s*)([\s\S]*)$/i);
  if (!match) {
    return line;
  }

  const [, command, rest] = match;
  const trimmedRest = String(rest || "").trimStart();
  if (!trimmedRest) {
    return line;
  }

  const { conditions, spellPart: spellList } = consumeConditions(trimmedRest);
  let prefix = command;
  if (conditions) {
    prefix += `${conditions} `;
  }

  if (!spellList) {
    return line;
  }

  let workingSpellList = spellList;
  const resetMatch = workingSpellList.match(/^(reset=\S+\s+)([\s\S]*)$/i);
  if (resetMatch) {
    prefix += resetMatch[1];
    workingSpellList = resetMatch[2];
  }

  const resolvedEntries = workingSpellList.split(",").map(entry => {
    const trimmed = entry.trim();
    if (!trimmed || trimmed.toLowerCase() === "null") {
      return trimmed;
    }

    return formatSpellReference(trimmed, {
      ...options,
      allowNumericResolution: true,
      isUseCommand: false
    });
  });

  return `${prefix}${resolvedEntries.join(", ")}`;
}

function formatSpellReference(
  spellRef: unknown,
  options: ReferenceOptions & { allowNumericResolution?: boolean; isUseCommand?: boolean }
): string {
  const value = String(spellRef || "").trim();
  if (!value) {
    return value;
  }

  const {
    tagForExport = false,
    allowNumericResolution = false,
    bareIds = false,
    isUseCommand = false,
    flavour = "retail",
    nameEveryId = false,
    collect,
    carried
  } = options;

  if (isUseCommand && isInventorySlotNumber(value)) {
    return value;
  }

  const tokenMatch = value.match(/^\{spell:(\d+)\}$/i);
  if (tokenMatch) {
    const numericId = Number(tokenMatch[1]);
    if (isUseCommand && isInventorySlotNumber(numericId)) {
      return String(numericId);
    }
    if (tagForExport) {
      return bareIds ? String(numericId) : `{spell:${numericId}}`;
    }
    return readableSpellReference(numericId, value, flavour, nameEveryId, collect);
  }

  const numericId = readNumericSpellId(value);
  if (numericId !== null) {
    if (isUseCommand && isInventorySlotNumber(numericId)) {
      return String(numericId);
    }
    if (tagForExport) {
      return bareIds ? String(numericId) : `{spell:${numericId}}`;
    }
    if (allowNumericResolution) {
      return readableSpellReference(numericId, value, flavour, nameEveryId, collect);
    }
    return value;
  }

  if (tagForExport) {
    const spellId = carried?.(value) || exportIdForName(value, flavour);
    if (spellId) {
      return bareIds ? String(spellId) : `{spell:${spellId}}`;
    }
  }

  // A name the import already showed is carried too, so the ids after it in the
  // same text keep their order. It is carried as the id it leaves as, or as 0
  // when more than one id carries the name, so it leaves as the name again.
  if (collect && getSpellIdByName(value, flavour)) {
    collect(value, exportIdForName(value, flavour) ?? 0);
  }

  return value;
}

// The substitution rule of the decode leg, asked by both the token branch and
// the bare-numeric branch above.
//
// The decode view (nameEveryId) shows the name of every id the catalog knows.
// A builder import also reports each name it shows, so the builder can carry the
// id beside the text and give it back on export.
//
// The text converter has no such carrier: its export leg sees only the string,
// and a name leaves as an id only when exactly one id carries it. So there a
// name replaces an id only when it is that one id, and any other id stays a
// {spell:NNN} token, which the export leg keeps as it is.
//
// An id the catalog does not know falls back to what the caller had, so it still
// shows as the bare number the user typed rather than becoming a token.
function readableSpellReference(
  numericId: number,
  fallback: string,
  flavour: CatalogFlavour,
  nameEveryId: boolean = false,
  collect?: CollectSpellId
): string {
  const resolvedName = getSpellName(numericId, flavour);
  if (!resolvedName) {
    return fallback;
  }
  if (nameEveryId || exportIdForName(resolvedName, flavour) === numericId) {
    collect?.(resolvedName, numericId);
    return resolvedName;
  }
  return `{spell:${numericId}}`;
}

function readNumericSpellId(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function consumeConditions(value: unknown) {
  let remainder = String(value || "").trimStart();
  const conditions: string[] = [];

  while (remainder.startsWith("[")) {
    const closingIndex = findMatchingBracket(remainder);
    if (closingIndex === -1) {
      break;
    }

    conditions.push(remainder.slice(0, closingIndex + 1));
    remainder = remainder.slice(closingIndex + 1).trimStart();
  }

  return {
    conditions: conditions.join(""),
    spellPart: remainder.trim()
  };
}

function findMatchingBracket(value: string): number {
  let depth = 0;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "[") {
      depth += 1;
    } else if (char === "]") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }

  return -1;
}

function loadSpellCatalog(flavour: CatalogFlavour = "retail"): CatalogState {
  const key = normalizeFlavour(flavour);
  const cached = catalogStates.get(key);
  if (cached) {
    return cached;
  }

  const catalog = new Map<number, string>();
  const info: CatalogInfo = {
    version: null,
    source: null,
    spellCount: 0,
    byClass: null
  };

  for (const candidate of getCatalogCandidates(key)) {
    try {
      const loaded = candidate.loader(candidate.path);
      mergeCatalogEntries(catalog, loaded);
      mergeCatalogMetadata(info, loaded);
      if (!info.source) {
        info.source = candidate.label;
        info.version = loaded.version || null;
      }
    } catch (error) {
      if (candidate.required) {
        throw error;
      }
    }
  }

  info.spellCount = catalog.size;
  const state: CatalogState = { catalog, nameIndex: null, sharedNames: null, info, ...buildSpellSearchIndexes(catalog, info) };
  catalogStates.set(key, state);
  return state;
}

function buildSpellSearchIndexes(catalog: Map<number, string>, info: CatalogInfo) {
  const allSpells = [...catalog.entries()]
    .map(([id, name]) => ({ id: Number(id), name }))
    .sort((left, right) => left.name.localeCompare(right.name));

  const byClass = new Map<string, SpellEntry[]>();
  for (const [classKey, spells] of Object.entries(info.byClass || {})) {
    const entries = Object.entries(spells)
      .map(([id, name]) => ({ id: Number(id), name: String(name) }))
      .sort((left, right) => left.name.localeCompare(right.name));
    byClass.set(classKey, entries);
  }

  return { allSpells, byClass };
}

// The bundled JSON first, then the bundled Lua beside it. SPELL_CATALOG_JSON and
// SPELL_CATALOG_PATH each name one retail file, so they apply to retail only;
// GRIP_EMS_ADDON_DIR is an addon checkout that holds both catalogs.
function getCatalogCandidates(flavour: CatalogFlavour): Array<{ label: string; path: string; loader: (p: string) => any; required?: boolean }> {
  const candidates: Array<{ label: string; path: string; loader: (p: string) => any; required?: boolean }> = [];
  const files = CATALOG_FILES[flavour];
  const bundledJsonPath = path.join(DATA_DIR, files.json);
  const bundledLuaPath = path.join(DATA_DIR, files.lua);

  if (flavour === "retail" && process.env.SPELL_CATALOG_JSON) {
    candidates.push({
      label: process.env.SPELL_CATALOG_JSON,
      path: path.resolve(process.env.SPELL_CATALOG_JSON),
      loader: loadJsonCatalogFile
    });
  }

  if (fs.existsSync(bundledJsonPath)) {
    candidates.push({
      label: `bundled ${files.json}`,
      path: bundledJsonPath,
      loader: loadJsonCatalogFile
    });
  }

  if (flavour === "retail" && process.env.SPELL_CATALOG_PATH) {
    candidates.push({
      label: process.env.SPELL_CATALOG_PATH,
      path: path.resolve(process.env.SPELL_CATALOG_PATH),
      loader: loadLuaCatalogFile
    });
  }

  if (fs.existsSync(bundledLuaPath)) {
    candidates.push({
      label: `bundled ${files.lua}`,
      path: bundledLuaPath,
      loader: loadLuaCatalogFile
    });
  }

  if (process.env.GRIP_EMS_ADDON_DIR) {
    candidates.push({
      label: "GRIP_EMS_ADDON_DIR catalog",
      path: path.join(path.resolve(process.env.GRIP_EMS_ADDON_DIR), "Data", files.lua),
      loader: loadLuaCatalogFile
    });
  }

  return candidates;
}

function loadJsonCatalogFile(filePath: string) {
  const payload = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const spells = new Map<number, string>();

  for (const [spellId, spellName] of Object.entries(payload.spells || {})) {
    spells.set(Number(spellId), String(spellName));
  }

  return {
    version: payload.version || null,
    spells,
    byClass: payload.byClass || null
  };
}

function loadLuaCatalogFile(filePath: string) {
  const { parseLuaCatalog } = require("./scripts/parseSpellCatalogLua");
  const parsed = parseLuaCatalog(fs.readFileSync(filePath, "utf8"));
  const spells = new Map<number, string>();

  for (const [spellId, spellName] of Object.entries(parsed.spells || {})) {
    spells.set(Number(spellId), String(spellName));
  }

  return {
    version: parsed.version || null,
    spells,
    byClass: parsed.byClass || null
  };
}

function mergeCatalogEntries(target: Map<number, string>, source: any) {
  for (const [spellId, spellName] of source.spells || source) {
    if (!target.has(spellId)) {
      target.set(spellId, spellName);
    }
  }
}

function mergeCatalogMetadata(targetInfo: CatalogInfo, source: any) {
  if (source.byClass && !targetInfo.byClass) {
    targetInfo.byClass = source.byClass;
  }
}

function loadNameIndex(flavour: CatalogFlavour): Map<string, number> {
  const state = loadSpellCatalog(flavour);
  if (state.nameIndex) {
    return state.nameIndex;
  }

  const nameIndex = new Map<string, number>();
  const sharedNames = new Set<string>();
  for (const [spellId, spellName] of state.catalog) {
    const key = spellName.toLowerCase();
    if (nameIndex.has(key)) {
      sharedNames.add(key);
    }
    nameIndex.set(key, spellId);
  }

  state.nameIndex = nameIndex;
  state.sharedNames = sharedNames;
  return nameIndex;
}

// The id a typed name leaves the site as: the one id that carries the name.
// A name that more than one id carries has none, so it leaves as the name and
// GRIP-EMS picks the id for the character that runs the sequence.
function exportIdForName(spellName: string, flavour: CatalogFlavour): number | null {
  const spellId = getSpellIdByName(spellName, flavour);
  if (!spellId) {
    return null;
  }
  return loadSpellCatalog(flavour).sharedNames?.has(spellName.trim().toLowerCase()) ? null : spellId;
}

export type { CatalogFlavour, CarriedSpellIds };

export {
  catalogFlavourForPatch,
  getSpellName,
  getSpellIdByName,
  getCatalogInfo,
  searchSpells,
  classIdToCatalogKey,
  translateSpellTokens,
  translateSpellTokensCarryingIds,
  translateSpellTokensKeepingIds,
  resolveSpellIdsInMacrotext,
  formatMacroForGripExport,
  tagMacrotextToSpellIds,
  formatMacroToBareSpellIds,
  isInventorySlotNumber
};
