import fs from "node:fs";
import path from "node:path";
import spellExtras from "../data/spell-extras.json";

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
  info: CatalogInfo;
  byClass: Map<string, SpellEntry[]>;
  allSpells: SpellEntry[];
}

// The bundled catalogs live in src/lib/data, resolved from process.cwd(), which
// is the project root in local dev, in npm test and in Vercel's functions.
//
// The path is one fixed folder on purpose. Turbopack works out at build time
// which files a route reads and copies only those into the function. It can
// follow this path, so it copies src/lib/data. Until 2026-12-16 the folder was
// picked at run time from three candidates, which Turbopack could not follow,
// so it traced the whole project into every route that reads a catalog (330
// project files each) and printed four warnings. The two fallbacks were never
// the folder in use. process.cwd()/data does not exist in this repo, and
// __dirname/../data compiles to /ROOT/src/lib/workshop/../data in the bundle,
// which does not exist in a deployed function. Outside the bundle it named this
// same folder, so it was only reached when a test ran with its working
// directory outside the project root.
const DATA_DIR = path.join(process.cwd(), "src", "lib", "data");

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
  // To-ids leg: the class picked in the builder, as the game's class id.
  classId?: number;
}

type ExportOptions = Pick<ReferenceOptions, "bareIds" | "flavour" | "carried" | "classId">;

// For each lowercased spell name in one macro text, the ids its cast lines held,
// in the order the export leg meets them. The builder keeps this beside a text
// it imported, so an unchanged export emits the ids the import had.
type CarriedSpellIds = Record<string, number[]>;

type CollectSpellId = (name: string, spellId: number) => void;

// What the decode leg reports, and a carrier holds, for a name that the text had
// as a plain name: no id came in for it.
const NO_SPELL_ID = 0;

// The decode view: every id the catalog knows is shown as its name, a token or a
// bare id alike. An id the catalog does not know stays as it was written.
function translateSpellTokens(macroText: unknown, flavour: CatalogFlavour = "retail"): string {
  return translateMacroText(macroText, flavour);
}

// For a text that goes on to an export with no carrier beside it, as in the GSE
// conversion. On a line the export tags, a token or a bare id shows its name
// only when exactly one id carries the name, so the export gives that id back.
// An id of a name that several ids carry stays a {spell:NNN} token, which the
// export keeps, because the export keeps such a name plain. On any other line,
// such as #showtooltip, a known token shows its name: the export leaves that
// line alone, and GRIP-EMS does not turn a token into a name there.
function translateSpellTokensKeepingIds(macroText: unknown, flavour: CatalogFlavour = "retail"): string {
  const named = String(macroText || "")
    .split(/\r?\n/)
    .map(line => line.replace(/\{spell:(\d+)\}/gi, (token, spellId) => {
      const name = getSpellName(spellId, flavour);
      if (!name) {
        return token;
      }
      return isTaggedLine(line) && nameHasSeveralIds(name, flavour) ? token : name;
    }))
    .join("\n");
  return resolveSpellIdsInMacrotext(named, flavour);
}

// The decode view for a text the builder imports. It also gives the ids that a
// re-export would not give back from the name alone: the ids the name index
// would change, and every id of a name that more than one id shares, because the
// export keeps such a name plain unless the import carried an id for it. It is
// undefined when there is nothing to carry.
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
    if (nameHasSeveralIds(key, flavour) && ids.some(spellId => spellId !== NO_SPELL_ID)) {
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
// name gets the id the name index holds.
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
    // A name past the end of the list was typed after the import: no id for it.
    const spellId = Number(ids[position]);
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
  spellIds?: unknown,
  classId?: number
): string {
  const carried = carriedIdLookup(spellIds, flavour);
  return tagMacrotextToSpellIds(String(macroText || ""), { bareIds: true, flavour, carried, classId });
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
    // An id carried for the name from an import stays. A name someone typed that
    // more than one id shares stays a plain name, because an id pins that exact
    // spell and a plain name lets EMS pick for the character (by class first,
    // then by the ranks it knows). The builder's "to ids" direction may still
    // answer with a number when the picked class lists only one id for the name.
    let spellId = carried?.(value) || null;
    if (!spellId) {
      if (!nameHasSeveralIds(value, flavour)) {
        spellId = getSpellIdByName(value, flavour);
      } else if (bareIds) {
        spellId = onlyClassSpellId(value, flavour, options.classId);
      }
    }
    if (spellId) {
      return bareIds ? String(spellId) : `{spell:${spellId}}`;
    }
  }

  // A name the text already showed is reported too, as 0, so the ids after it in
  // the same text keep their order and the name itself stays plain on export.
  if (collect && getSpellIdByName(value, flavour)) {
    collect(value, NO_SPELL_ID);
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
// gives a name the one id that carries it, and keeps a name that several ids
// carry plain. So there a name replaces an id only when exactly one id carries
// the name, and any other id stays a {spell:NNN} token, which the export leg
// keeps as it is.
//
// An id the catalog does not know falls back to what the caller had, so it still
// shows as the bare number the user typed and does not become a token.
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
  if (nameEveryId || !nameHasSeveralIds(resolvedName, flavour)) {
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

  // Extras fill gaps in a list. With no list there is nothing to fill.
  if (catalog.size) {
    mergeExtraSpells(key, catalog, info);
  }

  info.spellCount = catalog.size;
  const state: CatalogState = { catalog, nameIndex: null, info, ...buildSpellSearchIndexes(catalog, info) };
  catalogStates.set(key, state);
  return state;
}

// Spells the GRIP-EMS lists lack, racials and pet abilities for example. They
// live in their own file so that a fresh copy of an EMS list cannot drop them.
// The EMS list wins: once it has a name, the extra entry for that name does
// nothing. An entry for "any" is offered with every class.
function mergeExtraSpells(flavour: CatalogFlavour, catalog: Map<number, string>, info: CatalogInfo) {
  const known = new Set([...catalog.values()].map(name => name.toLowerCase()));
  const byClass: Record<string, Record<string, string>> = {};
  for (const [classKey, spells] of Object.entries(info.byClass || {})) {
    byClass[classKey] = { ...spells };
  }

  for (const [name, classKey, ids] of spellExtras[flavour] as Array<[string, string, number[]]>) {
    if (known.has(name.toLowerCase())) {
      continue;
    }
    for (const id of ids) {
      if (catalog.has(id)) {
        continue;
      }
      catalog.set(id, name);
      for (const key of classKey === "any" ? Object.keys(byClass) : [classKey]) {
        if (byClass[key]) {
          byClass[key][String(id)] = name;
        }
      }
    }
  }

  info.byClass = byClass;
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
  } else if (process.env.LG_HOST === "cloudflare") {
    // A Cloudflare Worker has no project files on disk, so there the same JSON
    // comes out of the bundle. Vercel, local dev and npm test never get here.
    candidates.push({
      label: `bundled ${files.json}`,
      path: bundledJsonPath,
      loader: () => parseJsonCatalog(flavour === "forever"
        ? require("../data/spell-catalog-forever.json")
        : require("../data/spell-catalog.json"))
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

  // GRIP_EMS_ADDON_DIR names an addon checkout outside this project, so there is
  // nothing here for the build to copy into the function. Without the ignore
  // comment Turbopack turns this path into a pattern around "Data" and copies
  // any project file whose path contains that word into every route that reads
  // a catalog (measured 2026-12-16 with a test file named spellCatalogDataDir).
  if (process.env.GRIP_EMS_ADDON_DIR) {
    candidates.push({
      label: "GRIP_EMS_ADDON_DIR catalog",
      path: path.join(/*turbopackIgnore: true*/ path.resolve(process.env.GRIP_EMS_ADDON_DIR), "Data", files.lua),
      loader: loadLuaCatalogFile
    });
  }

  return candidates;
}

function loadJsonCatalogFile(filePath: string) {
  return parseJsonCatalog(JSON.parse(fs.readFileSync(filePath, "utf8")));
}

function parseJsonCatalog(payload: any) {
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
  for (const [spellId, spellName] of state.catalog) {
    nameIndex.set(spellName.toLowerCase(), spellId);
  }

  state.nameIndex = nameIndex;
  return nameIndex;
}

// The one id the class list holds for a name. Null when no class is picked, when
// the class does not list the name, or when it lists several (spec versions,
// ranks), because nothing here can tell which of those the character has.
function onlyClassSpellId(spellName: string, flavour: CatalogFlavour, classId: unknown): number | null {
  const classKey = classIdToCatalogKey(classId);
  if (!classKey) {
    return null;
  }

  const name = spellName.trim().toLowerCase();
  const matches = (loadSpellCatalog(flavour).byClass.get(classKey) || [])
    .filter(spell => spell.name.toLowerCase() === name);
  return matches.length === 1 ? matches[0].id : null;
}

// The lowercased names that more than one id of one catalog shares. Built once
// per catalog, like the name index.
const ambiguousNameSets = new Map<CatalogFlavour, Set<string>>();

function nameHasSeveralIds(spellName: unknown, flavour: CatalogFlavour): boolean {
  const name = String(spellName || "").trim().toLowerCase();
  if (!name) {
    return false;
  }

  let ambiguous = ambiguousNameSets.get(flavour);
  if (!ambiguous) {
    const seen = new Set<string>();
    ambiguous = new Set<string>();
    for (const spellName of loadSpellCatalog(flavour).catalog.values()) {
      const key = spellName.toLowerCase();
      if (seen.has(key)) {
        ambiguous.add(key);
      }
      seen.add(key);
    }
    ambiguousNameSets.set(flavour, ambiguous);
  }

  return ambiguous.has(name);
}

// Which classes list a spell name in this catalog's per-class lists, as catalog
// keys such as "deathknight". Empty when no class list holds the name, which
// is also the answer for a spell that is not a class spell at all. Built once
// per catalog, like the name index.
const classKeysByName = new Map<CatalogFlavour, Map<string, string[]>>();

function classKeysForSpellName(spellName: unknown, flavour: CatalogFlavour = "retail"): string[] {
  const name = String(spellName || "").trim().toLowerCase();
  if (!name) {
    return [];
  }

  const key = normalizeFlavour(flavour);
  let index = classKeysByName.get(key);
  if (!index) {
    index = new Map<string, string[]>();
    for (const [classKey, spells] of loadSpellCatalog(key).byClass) {
      for (const spell of spells) {
        const lower = spell.name.toLowerCase();
        const keys = index.get(lower);
        if (!keys) {
          index.set(lower, [classKey]);
        } else if (!keys.includes(classKey)) {
          keys.push(classKey);
        }
      }
    }
    classKeysByName.set(key, index);
  }

  return [...(index.get(name) || [])];
}

export type { CatalogFlavour, CarriedSpellIds };

export {
  catalogFlavourForPatch,
  getSpellName,
  getSpellIdByName,
  getCatalogInfo,
  searchSpells,
  classIdToCatalogKey,
  classKeysForSpellName,
  translateSpellTokens,
  translateSpellTokensCarryingIds,
  translateSpellTokensKeepingIds,
  resolveSpellIdsInMacrotext,
  formatMacroForGripExport,
  tagMacrotextToSpellIds,
  formatMacroToBareSpellIds,
  isInventorySlotNumber
};
