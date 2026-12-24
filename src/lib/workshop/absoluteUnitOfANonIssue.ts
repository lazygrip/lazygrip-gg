import { encodeEMSExport, GRIP_PREFIX, GRIP_FORMAT_VERSION } from "./emsEncoder";
import { stepsFromActions } from "./emsDecoder";
import type { ConvertResult, DecodeResult } from "./types";
import { catalogFlavourForPatch, formatMacroForGripExport } from "./spellCatalog";
import type { CatalogFlavour } from "./spellCatalog";
import { collectActionTexts, mergeKeyPress, extractKeyPressFromVersion } from "./keyPressExtract";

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

// Builds a GRIP export payload from an already-decoded block/sequence structure.
// Used by GRIP Forge (!FRG1!) import, whose envelope wraps its inner sequences
// in this same block shape.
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
  const versions = (sequence.versions || []).map((version: LooseRecord, index: number) =>
    buildVersionPayload(version, warnings, `${sequenceName} · ${version.name || `Version ${index + 1}`}`, flavour)
  ).filter(Boolean);

  if (!versions.length) {
    return null;
  }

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
    defaultVersion: sequence.defaultVersion || 1,
    versions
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
  const blocks: LooseRecord[] = version.blocks || [];
  let extracted: { blocks: LooseRecord[]; keyPress?: string } = extractKeyPressFromVersion(blocks);
  // Blocks that share every line would all move to Key Press. A version needs a step, so its blocks then stay as they are.
  if (!collectActionTexts(extracted.blocks).length) {
    extracted = { blocks };
  }
  const versionForMapping = {
    ...version,
    blocks: extracted.blocks,
    keyPress: mergeKeyPress(version.keyPress || "", extracted.keyPress)
  };
  const { actions, keyPress, keyRelease } = mapBlocksToActions(
    versionForMapping.blocks,
    warnings,
    label,
    versionForMapping,
    flavour
  );

  if (!actions.length) {
    warnings.push(`${label}: no actions were produced after conversion.`);
    return null;
  }

  const steps = buildExportSteps(actions);
  if (!steps.length) {
    warnings.push(`${label}: no flat steps were produced; import may fail until GRIP recompiles from actions.`);
  }

  return {
    stepFunction: mapVersionStepFunction(version.stepFunction, actions),
    actions,
    steps,
    keyPress: keyPress || "",
    keyRelease: keyRelease || "",
    resetOnCombat: false,
    resetOnTarget: false,
    resetOnGear: false,
    resetOnSpec: false,
    resetTimer: 0
  };
}

function mapBlocksToActions(
  blocks: LooseRecord[],
  warnings: string[],
  label: string,
  version: LooseRecord = {},
  flavour: CatalogFlavour = "retail"
) {
  let start = 0;
  let end = blocks.length - 1;
  const ownKeyPress = formatMacroForGripExport(version.keyPress || "", flavour);
  const ownKeyRelease = formatMacroForGripExport(version.keyRelease || "", flavour);
  let keyPress = ownKeyPress;
  let keyRelease = ownKeyRelease;

  if (blocks[0]?.kind === "Repeat" && blocks[0].text) {
    keyPress = mergeKeyPress(keyPress, formatMacroForGripExport(blocks[0].text, flavour));
    start = 1;
  }

  if (end >= start && blocks[end]?.kind === "Repeat" && blocks[end].text) {
    keyRelease = mergeKeyPress(keyRelease, formatMacroForGripExport(blocks[end].text, flavour));
    end -= 1;
  }

  const actions: LooseRecord[] = [];
  for (let index = start; index <= end; index += 1) {
    const node = mapBlockToAction(blocks[index], warnings, label, flavour);
    if (node) {
      actions.push(node);
    }
  }

  // A Repeat block runs between the steps beside it. With no step beside them, the Repeat blocks are the steps, in order.
  if (actions.every(action => action.interval !== undefined)) {
    const steps = blocks
      .filter(block => block?.kind === "Repeat" && block.text)
      .map(block => ({ type: "action", macro: formatMacroForGripExport(block.text, flavour) }));
    return { actions: steps, keyPress: ownKeyPress, keyRelease: ownKeyRelease };
  }

  return { actions, keyPress, keyRelease };
}

function mapBlockToAction(
  block: LooseRecord | null | undefined,
  warnings: string[],
  label: string,
  flavour: CatalogFlavour = "retail"
): LooseRecord | null {
  if (!block) {
    return null;
  }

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
      const children = (block.children || [])
        .map((child: LooseRecord) => mapBlockToAction(child, warnings, label, flavour))
        .filter(Boolean);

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
      const children = (block.children || [])
        .map((child: LooseRecord) => mapBlockToAction(child, warnings, label, flavour))
        .filter(Boolean);

      if (!children.length) {
        warnings.push(`${label}: skipped empty If block.`);
        return null;
      }

      return {
        type: "if",
        variable: block.variable || "= true",
        children: [children, []]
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

function mapPauseBlock(block: LooseRecord): LooseRecord {
  const ms = block.ms;
  if (ms === "GCD" || ms === "~~GCD~~") {
    return { type: "pause", clicks: 2 };
  }

  if (block.clicks && block.clicks > 0) {
    return { type: "pause", clicks: block.clicks };
  }

  if (ms !== undefined && ms !== null && ms !== "") {
    const parsed = Number(ms);
    if (Number.isFinite(parsed) && parsed > 0) {
      return { type: "pause", clicks: Math.max(1, Math.ceil(parsed / 250)) };
    }
  }

  return { type: "pause", clicks: 1 };
}

function mapVersionStepFunction(stepFunction: unknown, actions: LooseRecord[]): string {
  const normalized = normalizeStepFunction(stepFunction);
  if (normalized) {
    return normalized;
  }

  const loop = actions.find(action => action.type === "loop");
  return mapLoopStepFunction(loop?.stepFunction);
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
  const parsed = Number(value);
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
  return stepsFromActions(actions)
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
