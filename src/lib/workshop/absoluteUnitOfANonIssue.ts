import { playedSteps } from "@/lib/sequence-steps";
import { encodeEMSExport, GRIP_PREFIX, GRIP_FORMAT_VERSION, versionNameField } from "./emsEncoder";
import { stepsFromActions } from "./emsDecoder";
import type { ConvertResult, DecodeResult } from "./types";
import { catalogFlavourForPatch, formatMacroForGripExport } from "./spellCatalog";
import type { CatalogFlavour } from "./spellCatalog";
import { pauseLength, pausePresses } from "./gripPause";
import { mergeKeyPress, extractKeyPressFromVersion } from "./keyPressExtract";

type LooseRecord = Record<string, any>;

const DEFAULT_ICON = 134400;
const STEP_FUNCTIONS = new Set(["Sequential", "Priority", "Random", "ReversePriority"]);
// The addon carries these as three separate constants and the distinction is
// load-bearing: Data/Defaults.lua has ACTION_INTERLEAVE_MIN = 1,
// ACTION_INTERLEAVE_MAX = 50 and ACTION_INTERLEAVE_DEFAULT = 2. Its import path
// floors at MIN but falls back to the DEFAULT when the value does not parse
// (Import/LegacyImport.lua: `tonumber(...) or 2`, then a MIN clamp). This file
// used one constant for both jobs and set it to 2, which silently promoted a
// legitimate interval of 1 up to 2 on every conversion.
const INTERLEAVE_MIN = 1;
const INTERLEAVE_DEFAULT = 2;
const INTERLEAVE_MAX = 50;
const LOOP_REPEAT_MAX = 50;
// The settings of a sequence that name the version it plays in one kind of content.
const CONTEXTS = [
  "Normal", "Raid", "Arena", "PVP", "Mythic", "MythicPlus", "Heroic", "Dungeon", "Timewalking", "Party", "Scenario"
];

// Builds a GRIP export payload from an already-decoded block/sequence structure.
// Used by GRIP Forge (!FRG1!) import, whose version 1 envelope wraps its inner
// sequences in this same block shape.
function convertDecodedGseToGripExport(decoded: DecodeResult): ConvertResult {
  const warnings: string[] = [];
  const sequences = decoded.sequences || [];
  const meta = decoded.meta || {};

  if (!sequences.length) {
    throw new Error("The export did not contain any sequences to convert.");
  }

  const isCollection = sequences.length > 1 || meta.type === "COLLECTION";
  const payload = isCollection
    ? buildCollectionPayload(sequences, meta, warnings)
    : buildSinglePayload(sequences[0], meta, warnings);
  // A collection leaves out a sequence that cannot be converted, so its names come from the payload.
  const names: unknown[] = isCollection ? Object.keys(payload.sequences) : [sequences[0].name];

  return {
    export: encodeEMSExport(payload, GRIP_PREFIX),
    format: "GRIP-EMS",
    version: GRIP_FORMAT_VERSION,
    type: isCollection ? "COLLECTION" : "SEQUENCE",
    sequenceCount: names.length,
    sequenceNames: names.filter((name): name is string => Boolean(name)),
    warnings
  };
}

// A sequence read from a GSE export saved on WoW Forever carries the Forever patch
// its TOC gave (see readForeverPatch in gseDecoder.ts). Its export names the patch
// on the envelope, the field a GRIP import reads to pick the Forever catalog.
function buildSinglePayload(sequence: LooseRecord, meta: LooseRecord, warnings: string[]): LooseRecord {
  const built = buildSequencePayload(sequence, meta, warnings);
  if (!built) {
    throw noConvertibleBlocks(sequence.name);
  }

  return {
    format: "GRIP-EMS",
    version: GRIP_FORMAT_VERSION,
    locale: "enUS",
    ...(sequence.wowPatch ? { wowPatch: sequence.wowPatch } : {}),
    name: sequence.name,
    sequence: built
  };
}

function noConvertibleBlocks(sequenceName: unknown): Error {
  return new Error(`Sequence "${sequenceName}" has no convertible macro blocks.`);
}

// A collection envelope has room for one patch. It gets the Forever patch only when
// every sequence in it was read as Forever with that same patch. Any other mix gets
// none on the envelope, and each sequence that has a patch carries it on its own
// entry instead (see buildCollectionPayload), which the GRIP import reads first.
function sharedForeverPatch(sequences: LooseRecord[]): string {
  const patch = String(sequences[0]?.wowPatch || "");
  return patch && sequences.every(sequence => sequence.wowPatch === patch) ? patch : "";
}

function buildCollectionPayload(sequences: LooseRecord[], meta: LooseRecord, warnings: string[]): LooseRecord {
  const exportMeta = meta.exportMeta || {};
  const payload: LooseRecord = {
    format: "GRIP-EMS",
    version: GRIP_FORMAT_VERSION,
    type: "COLLECTION",
    locale: "enUS",
    sequences: {}
  };
  const wowPatch = sharedForeverPatch(sequences);
  if (wowPatch) {
    payload.wowPatch = wowPatch;
  }

  if (exportMeta.collectionName || exportMeta.author || exportMeta.description || exportMeta.helplink || exportMeta.helpUrl) {
    const collectionMeta: LooseRecord = {
      collectionName: exportMeta.collectionName || "",
      author: exportMeta.author || "",
      description: exportMeta.description || "",
      helplink: exportMeta.helplink || ""
    };

    // Source metadata is carried through only when the source actually had a value.
    if (exportMeta.helpUrl) {
      collectionMeta.helpUrl = exportMeta.helpUrl;
    }
    if (exportMeta.platformId) {
      collectionMeta.platformId = exportMeta.platformId;
    }
    if (exportMeta.checksum) {
      collectionMeta.checksum = exportMeta.checksum;
    }
    if (exportMeta.sourceVersion) {
      collectionMeta.sourceVersion = exportMeta.sourceVersion;
    }

    payload.exportMeta = collectionMeta;
  }

  for (const sequence of sequences) {
    const entry = buildSequencePayload(sequence, meta, warnings, sequence.name);
    if (!entry) {
      warnings.push(`Sequence "${sequence.name}" has no macro blocks that can be converted, so it was left out.`);
      continue;
    }
    if (!wowPatch && sequence.wowPatch) {
      entry.wowPatch = sequence.wowPatch;
    }
    payload.sequences[sequence.name] = entry;
  }

  if (!Object.keys(payload.sequences).length) {
    throw noConvertibleBlocks(sequences[0].name);
  }

  return payload;
}

// Null when no version of the sequence has a step.
function buildSequencePayload(
  sequence: LooseRecord,
  meta: LooseRecord,
  warnings: string[],
  sequenceName: string = sequence.name
): LooseRecord | null {
  const exportMeta = meta.exportMeta || {};
  const sequenceMeta = (sequence.metaData || {}) as LooseRecord;
  // Each sequence is exported with the catalog of its own patch, so a collection
  // that mixes Forever and retail sequences writes each one's ids correctly.
  const flavour = catalogFlavourForPatch(sequence.wowPatch);
  const versions = (sequence.versions || []).map((version: LooseRecord, index: number) => ({
    number: version.index ?? index + 1,
    payload: buildVersionPayload(version, warnings, `${sequenceName} · ${version.name || `Version ${index + 1}`}`, flavour)
  })).filter((version: LooseRecord) => version.payload);

  if (!versions.length) {
    return null;
  }

  // The source names a version by its number there. A version without a step is left out, so the numbers can move.
  const placeOf = (number: unknown) =>
    versions.findIndex((version: LooseRecord) => version.number === Number(number)) + 1;
  const defaultVersion = placeOf(sequence.defaultVersion) || 1;
  const contextOverrides = Object.fromEntries(
    CONTEXTS.map(context => [context, placeOf(sequenceMeta[context])] as const)
      .filter(([, place]) => place && place !== defaultVersion)
  );

  const helpUrl = String(sequenceMeta.HelpURL || sequenceMeta.helpUrl || exportMeta.helpUrl || "").trim();
  const platformId = String(sequenceMeta.PlatformID || sequenceMeta.platformId || exportMeta.platformId || "").trim();
  const checksum = String(sequenceMeta.Checksum || sequenceMeta.checksum || exportMeta.checksum || "").trim();
  const sourceVersion = sequenceMeta.GSEVersion || sequenceMeta.gseVersion || exportMeta.sourceVersion || null;

  const payload: LooseRecord = {
    icon: DEFAULT_ICON,
    author: sequenceMeta.Author || sequenceMeta.author || exportMeta.author || "",
    description: sequence.description || exportMeta.description || "",
    help: String(sequence.help || "").trim(),
    helplink: String(sequenceMeta.Helplink || sequenceMeta.helplink || exportMeta.helplink || "").trim(),
    provenanceSource: "gse-legacy",
    classID: sequence.classId || meta.classId || 0,
    specID: sequence.specId || meta.specId || null,
    defaultVersion,
    ...(Object.keys(contextOverrides).length ? { contextOverrides } : {}),
    versions: versions.map((version: LooseRecord) => version.payload)
  };

  // Source metadata is carried through only when the source actually had a value.
  if (helpUrl) {
    payload.helpUrl = helpUrl;
  }
  if (platformId) {
    payload.platformId = platformId;
  }
  if (checksum) {
    payload.checksum = checksum;
  }
  if (sourceVersion) {
    payload.sourceVersion = sourceVersion;
  }

  return payload;
}

function buildVersionPayload(
  version: LooseRecord,
  warnings: string[],
  label: string,
  flavour: CatalogFlavour = "retail"
): LooseRecord | null {
  const extracted = extractKeyPressFromVersion(version.blocks || []);
  const actions = mapBlocksToActions(extracted.blocks, warnings, label, flavour);

  if (!actions.length) {
    warnings.push(`${label}: no actions were produced after conversion.`);
    return null;
  }

  const steps = buildExportSteps(actions);
  if (!steps.length) {
    warnings.push(`${label}: no flat steps were produced; import may fail until GRIP recompiles from actions.`);
  }

  return {
    ...versionNameField(version.name),
    stepFunction: mapVersionStepFunction(version.stepFunction, actions),
    actions,
    steps,
    keyPress: formatMacroForGripExport(mergeKeyPress(version.keyPress, extracted.keyPress), flavour),
    keyRelease: formatMacroForGripExport(version.keyRelease || "", flavour),
    resetOnCombat: Boolean(version.resetOnCombat),
    resetOnTarget: false,
    resetOnGear: false,
    resetOnSpec: false,
    resetTimer: 0
  };
}

/** Without an interval of its own, a Repeat block weaves in at every second press, but only between other steps. */
function mapBlockInPlace(block: LooseRecord, warnings: string[], label: string, flavour: CatalogFlavour): LooseRecord | null {
  const action = mapBlockToAction(block, warnings, label, flavour);
  if (action?.interval !== undefined && !(Number(block.interval) > 0)) {
    delete action.interval;
  }
  return action;
}

function mapBlocksToActions(
  blocks: LooseRecord[],
  warnings: string[],
  label: string,
  flavour: CatalogFlavour = "retail"
): LooseRecord[] {
  const last = blocks.length - 1;
  const actions = blocks
    .map((block, index) => (index === 0 || index === last ? mapBlockInPlace : mapBlockToAction)(block, warnings, label, flavour))
    .filter((action): action is LooseRecord => Boolean(action));

  // A Repeat block runs between the steps beside it. With no step beside them, the Repeat blocks are the steps, in order.
  // A Pause that waits nothing is no step.
  const live = actions.filter(action => !action.disabled && (action.type !== "pause" || pausePresses(action) > 0));
  if (live.every(action => action.interval !== undefined)) {
    live.forEach(action => delete action.interval);
  }
  return actions;
}

function mapBlockToAction(
  block: LooseRecord | null | undefined,
  warnings: string[],
  label: string,
  flavour: CatalogFlavour = "retail"
): LooseRecord | null {
  const action = block ? mapEnabledBlock(block, warnings, label, flavour) : null;
  if (action && block?.disabled) {
    action.disabled = true;
  }
  return action;
}

function mapEnabledBlock(
  block: LooseRecord,
  warnings: string[],
  label: string,
  flavour: CatalogFlavour
): LooseRecord | null {
  const mapChildren = (children: LooseRecord[] | undefined) =>
    (children || []).map(child => mapBlockInPlace(child, warnings, label, flavour)).filter(Boolean);

  switch (block.kind) {
    case "Action":
      return block.text ? { type: "action", macro: formatMacroForGripExport(block.text, flavour) } : null;

    case "Repeat":
      if (!block.text) {
        return null;
      }
      return {
        type: "action",
        macro: formatMacroForGripExport(block.text, flavour),
        interval: clampInterval(block.interval)
      };

    case "Loop": {
      const children = mapChildren(block.children);

      if (!children.length) {
        warnings.push(`${label}: skipped empty loop.`);
        return null;
      }

      return {
        type: "loop",
        stepFunction: mapLoopStepFunction(block.stepFunction),
        repeat: clampLoopRepeat(block.repeat),
        children
      };
    }

    case "Pause":
      return mapPauseBlock(block);

    case "If": {
      const isElse = (child: LooseRecord) => child.branch === "else";
      const whenTrue = mapChildren(block.children?.filter((child: LooseRecord) => !isElse(child)));
      const whenFalse = mapChildren(block.children?.filter(isElse));

      if (!whenTrue.length && !whenFalse.length) {
        warnings.push(`${label}: skipped empty If block.`);
        return null;
      }

      return {
        type: "if",
        variable: block.variable || "= true",
        children: [whenTrue, whenFalse]
      };
    }

    case "Embed":
      warnings.push(`${label}: embed blocks are not supported in GRIP; skipped.`);
      return null;

    default:
      warnings.push(`${label}: skipped unsupported block type "${block.kind}".`);
      return null;
  }
}

// As the addon's own import reads a Pause: a time wins over clicks, and text that is no number is 1000 milliseconds.
// The time goes on as a time, because the addon works out its presses from the player's haste and click rate.
// legacyOrder is the addon's mark for a block that keeps the timing of its source.
function mapPauseBlock(block: LooseRecord): LooseRecord {
  const pause = { type: "pause", legacyOrder: true };
  const ms = String(block.ms ?? "").trim();
  if (ms === "GCD" || ms === "~~GCD~~") {
    return { ...pause, gcd: 1 };
  }
  if (ms) {
    return { ...pause, ...pauseLength({ ...pause, ms: Number.isFinite(Number(ms)) ? ms : 1000 }) };
  }
  if (Number(block.clicks) >= 2) {
    return { ...pause, ...pauseLength({ ...pause, clicks: block.clicks }) };
  }
  // One click or none waits nothing at the source. Switched off, the Pause keeps its place, and it can be switched on.
  return { ...pause, gcd: 1, disabled: true };
}

/**
 * A version without a step function of its own plays its blocks in order, and each loop keeps its own function. Only
 * Random passes from a loop to its version, as in the addon's own import, because a loop there has no random order.
 */
function mapVersionStepFunction(stepFunction: unknown, actions: LooseRecord[]): string {
  const loop = actions.findLast(action => action.type === "loop" && ["Sequential", "Random"].includes(action.stepFunction));
  return normalizeStepFunction(stepFunction) || loop?.stepFunction || "Sequential";
}

function mapLoopStepFunction(stepFunction: unknown): string {
  const normalized = normalizeStepFunction(stepFunction);
  return normalized || "Sequential";
}

function normalizeStepFunction(stepFunction: unknown): string {
  const value = String(stepFunction || "").trim();
  if (!value) {
    return "";
  }

  const match = [...STEP_FUNCTIONS].find(name => name.toLowerCase() === value.toLowerCase());
  return match || value;
}

function clampInterval(value: unknown): number {
  const parsed = Number(value ?? NaN); // the decoder answers null for an absent interval, which Number reads as 0
  if (!Number.isFinite(parsed)) {
    // The DEFAULT, not the MIN: an absent or unparseable interval is not an
    // interval of 1, and the addon's import path answers 2 here.
    return INTERLEAVE_DEFAULT;
  }
  return Math.min(INTERLEAVE_MAX, Math.max(INTERLEAVE_MIN, Math.floor(parsed)));
}

function clampLoopRepeat(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.min(LOOP_REPEAT_MAX, Math.floor(parsed));
}

function buildExportSteps(actions: LooseRecord[]): string[] {
  return playedSteps(stepsFromActions(actions))
    .map(step => formatStepForExport(step))
    .filter(Boolean);
}

function formatStepForExport(step: LooseRecord): string {
  const pre = (step.preMarkers || []).join("");
  const post = (step.postMarkers || []).join("");
  const text = String(step.text || "").trim();
  const combined = `${pre}${text}${post}`.trim();
  return combined || text;
}

export {
  convertDecodedGseToGripExport,
  mapBlockToAction,
  buildExportSteps
};
