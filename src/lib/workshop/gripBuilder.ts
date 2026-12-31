import { encodeEMSExport, GRIP_PREFIX, GRIP_FORMAT_VERSION, versionNameField } from "./emsEncoder";
import {
  buildEnvelopeFields,
  buildCollectionExportMeta,
  enrichSequencePayload,
  resolveExportAuthor,
  variablesToExportMap,
  macrosToExportMap
} from "./gripExportEnrich";
import type { BuildResult, BuilderModel } from "./types";
import { MAX_BUILD_DEPTH, MAX_BUILD_STEPS } from "./limits";
import { catalogFlavourForPatch, formatMacroForGripExport } from "./spellCatalog";
import type { CatalogFlavour } from "./spellCatalog";
import { exportResetModifiers } from "./gripResetModifiers";
import { conditionEmsCannotRead, isVarCondition } from "./conditionCheck";
import { legacyMark, pauseLength, pausePresses, pauseStepText, playsOnce } from "./gripPause";

type LooseRecord = Record<string, any>;

const DEFAULT_ICON = 134400;
const STEP_FUNCTIONS = new Set(["Sequential", "Priority", "Random", "ReversePriority"]);
const LOOP_REPEAT_MAX = 50;

// ONE BUDGET FOR THE WHOLE BUILD, not one per version.
//
// clampLoopRepeat bounds a SINGLE loop at LOOP_REPEAT_MAX, and that was the only
// bound the builder had. walk() recursed into child loops with no depth counter
// and steps had no length ceiling, so the repeats multiplied. Measured on the
// uncapped builder at repeat 50: depth 1 emits 50 steps, depth 2 2,500, depth 3
// 125,000, and depth 4 6,250,000 in 8.2 seconds. Depth 5 is 312,500,000 and
// depth 6 is 15.6 billion, from a request body under 400 bytes, unauthenticated.
//
// A per-version budget would not have been enough. model.sequences and
// sequence.versions are both uncapped arrays, so a budget that resets per
// version multiplies straight back out -- six versions of a 1,000-step build is
// 6,000 steps with every individual version comfortably legal. The budget is
// therefore created once in buildGripFromModel and threaded down.
type StepBudget = { remaining: number };

function createStepBudget(): StepBudget {
  return { remaining: MAX_BUILD_STEPS };
}

function spendStep(budget: StepBudget): void {
  if (budget.remaining <= 0) {
    throw new Error(
      `That build produces too many steps (the limit is ${MAX_BUILD_STEPS.toLocaleString()}). `
      + "Reduce the loop repeat counts or the nesting."
    );
  }
  budget.remaining -= 1;
}

// Checked on descent, in both traversals of the action tree, because they are
// two independent walks of the same untrusted input: createActionNormalizer maps
// it one-to-one, and buildGripFlatSteps flattens it multiplicatively. Bounding
// only the second would leave the first able to blow the stack.
function assertDepthWithinLimit(depth: number): void {
  if (depth > MAX_BUILD_DEPTH) {
    throw new Error(
      `That build is nested too deep (the limit is ${MAX_BUILD_DEPTH} levels of loops and ifs).`
    );
  }
}

function normalizeStepFunction(stepFunction: unknown): string {
  const value = String(stepFunction || "").trim();
  if (!value) {
    return "Sequential";
  }

  const match = [...STEP_FUNCTIONS].find(name => name.toLowerCase() === value.toLowerCase());
  return match || "Sequential";
}

function clampLoopRepeat(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.min(LOOP_REPEAT_MAX, Math.floor(parsed));
}

function buildGripFlatSteps(actions: LooseRecord[], budget: StepBudget, flavour: CatalogFlavour): string[] {
  const steps: string[] = [];

  function appendAction(node: LooseRecord): void {
    const macro = formatMacroForGripExport(node.macro || "", flavour, node.spellIds);
    if (!macro.trim()) {
      return;
    }

    spendStep(budget);
    steps.push(macro);
  }

  // EVERY RECURSIVE DESCENT PASSES depth EXPLICITLY, and none of them is written
  // as `children.forEach(walk)` any more. Array.prototype.forEach hands its
  // callback (item, index, array), so a walk(node, depth) reached through a bare
  // forEach reference receives the ARRAY INDEX as its depth -- a counter that
  // looks threaded, reads plausibly, and is wrong. The audit records exactly that
  // shape already living in normalizeGripAction, which threads a depth parameter
  // that nothing ever compares.
  function walk(node: LooseRecord, depth: number): void {
    // The game has no step for a switched-off block or for anything inside it.
    if (!node || typeof node !== "object" || node.disabled || node.Disabled) {
      return;
    }

    const type = String(node.type || "action").toLowerCase();
    if (type === "action") {
      appendAction(node);
      return;
    }

    if (type === "loop") {
      assertDepthWithinLimit(depth + 1);
      const repeat = playsOnce(node) ? 1 : clampLoopRepeat(node.repeat);
      const children = node.children || [];
      for (let round = 0; round < repeat; round += 1) {
        children.forEach((child: LooseRecord) => walk(child, depth + 1));
      }
      return;
    }

    if (type === "if") {
      assertDepthWithinLimit(depth + 1);
      (node.then || []).forEach((child: LooseRecord) => walk(child, depth + 1));
      (node.else || []).forEach((child: LooseRecord) => walk(child, depth + 1));
      return;
    }

    if (type === "pause") {
      if (pausePresses(node) > 0) {
        spendStep(budget);
        steps.push(pauseStepText(node));
      }
      return;
    }

    if (type === "embed") {
      const sequence = String(node.sequence || "").trim();
      if (sequence) {
        spendStep(budget);
        steps.push(`/embed ${sequence}`);
      }
    }
  }

  (actions || []).forEach((action: LooseRecord) => walk(action, 0));
  return steps;
}

function attachExportResources(payload: LooseRecord, model: BuilderModel, warnings: string[] = []) {
  const flavour = modelCatalogFlavour(model);
  const formatMacro = (text: unknown, spellIds?: unknown) => formatMacroForGripExport(text, flavour, spellIds);
  const variables = variablesToExportMap(model.variables || [], formatMacro, warnings);
  const macros = macrosToExportMap(model.standaloneMacros || [], formatMacro);

  if (Object.keys(variables).length) {
    payload.variables = variables;
  }
  if (Object.keys(macros).length) {
    payload.Macros = macros;
  }
}

function attachNodeMetadata(target: LooseRecord, action: LooseRecord): LooseRecord {
  const name = String(action.name || action.Name || "").trim();
  const label = String(action.label || action.Label || "").trim();
  if (name) {
    target.name = name;
  }
  if (label) {
    target.label = label;
  }
  if (action.disabled || action.Disabled) {
    target.disabled = true;
  }
  return target;
}

function prefixWarning(contextLabel: string, message: string): string {
  return contextLabel ? `${contextLabel}: ${message}` : message;
}

function createActionNormalizer(
  warnings: string[],
  contextLabel: string,
  flavour: CatalogFlavour
): (list: LooseRecord[], depth: number, inside: string, isOff: boolean) => LooseRecord[] {

  // A block is named the way the builder labels it: by its place among blocks of
  // the same kind in the same list, then by whatever holds that list.
  // isOff says that a block around the list is switched off.
  function normalizeList(list: LooseRecord[], depth: number, inside: string, isOff: boolean): LooseRecord[] {
    const seen: Record<string, number> = {};
    return list
      .map((child: LooseRecord) => {
        const kind = String(child?.type || "action").toLowerCase();
        seen[kind] = (seen[kind] || 0) + 1;
        const title = kind === "action" ? "Step" : kind.charAt(0).toUpperCase() + kind.slice(1);
        return normalize(child, depth, `${title} ${seen[kind]}${inside}`, isOff || Boolean(child?.disabled || child?.Disabled));
      })
      .filter(Boolean) as LooseRecord[];
  }

  function normalize(action: LooseRecord, depth: number, name: string, isOff: boolean): LooseRecord | null {
    if (!action || typeof action !== "object") {
      return null;
    }

    // Nothing in a switched-off block plays, so there is nothing to warn about until it is on.
    function warn(message: string): void {
      if (!isOff) {
        warnings.push(prefixWarning(contextLabel, message));
      }
    }

    const type = String(action.type || "action").toLowerCase();

    if (type === "action") {
      const macro = formatMacroForGripExport(action.macro || "", flavour, action.spellIds);
      if (!macro.trim()) {
        return null;
      }

      const node: LooseRecord = { macro, type: "action" };
      if (action.disabled || action.Disabled) {
        node.disabled = true;
      }
      const interval = Number(action.interval);
      if (Number.isFinite(interval) && interval > 0) {
        Object.assign(node, { interval: Math.min(50, Math.max(1, Math.floor(interval))), ...legacyMark(action) });
      }
      return attachNodeMetadata(node, action);
    }

    if (type === "loop") {
      assertDepthWithinLimit(depth + 1);
      const children = normalizeList(action.children || [], depth + 1, ` in ${name}`, isOff);

      if (!children.length) {
        warn(`${name} has nothing filled in, so it isn't in your export yet. Put a spell in a step inside it, or delete it with the trash can.`);
        return null;
      }

      return attachNodeMetadata({
        type: "loop",
        stepFunction: normalizeStepFunction(action.stepFunction),
        repeat: clampLoopRepeat(action.repeat),
        ...legacyMark(action),
        children
      }, action);
    }

    if (type === "pause") {
      return attachNodeMetadata({ type: "pause", ...pauseLength(action) }, action);
    }

    if (type === "if") {
      assertDepthWithinLimit(depth + 1);
      const thenBranch = normalizeList(action.then || action.children?.[0] || [], depth + 1, ` under Then in ${name}`, isOff);
      const elseBranch = normalizeList(action.else || action.children?.[1] || [], depth + 1, ` under Else in ${name}`, isOff);

      if (!thenBranch.length && !elseBranch.length) {
        warn(`${name} has nothing filled in under Then or Else, so it isn't in your export yet. Put a spell in a step there, or delete it with the trash can.`);
        return null;
      }

      const variable = String(action.variable || "").trim() || "= true";
      const node: LooseRecord = { type: "if", variable, children: [thenBranch, elseBranch] };
      // EMS decides these when it compiles. Without the flag it reads the text as
      // a macro condition and writes "/cast [= true] Spell".
      if (isVarCondition(variable)) {
        node.varCond = true;
      } else if (conditionEmsCannotRead(variable)) {
        warn(`GRIP-EMS can't read the condition on ${name}, so it'd leave that whole If out in game. Check it for a semicolon or a missing or empty bracket.`);
      }
      return attachNodeMetadata(node, action);
    }

    if (type === "embed") {
      const sequence = String(action.sequence || action.Sequence || "").trim();
      if (!sequence) {
        warn(`${name} doesn't name a sequence yet, so it isn't in your export.`);
        return null;
      }

      return attachNodeMetadata({ type: "embed", sequence }, action);
    }

    warn(`${name} is a kind of block LazyGrip can't export, so it was left out.`);
    return null;
  }

  return normalizeList;
}

function buildVersionContextLabel(model: LooseRecord, sequence: LooseRecord, version: LooseRecord, versionIndex: number): string {
  const parts: string[] = [];
  const sequences = Array.isArray(model.sequences) ? model.sequences : [];

  if (sequences.length > 1) {
    parts.push(String(sequence.name || "").trim() || "Untitled");
  }

  const versions = Array.isArray(sequence.versions) ? sequence.versions : [];
  if (versions.length > 1) {
    parts.push(String(version.name || "").trim() || `Version ${versionIndex + 1}`);
  }

  return parts.join(" · ");
}

function buildVersionPayload(
  version: LooseRecord,
  warnings: string[],
  contextLabel: string,
  budget: StepBudget,
  flavour: CatalogFlavour
): LooseRecord {
  const normalizeList = createActionNormalizer(warnings, contextLabel, flavour);
  const sourceActions = version.actions || [];
  const actions = normalizeList(sourceActions, 0, "", false);

  if (!actions.length) {
    throw new Error(prefixWarning(contextLabel, "Add at least one block with macro text."));
  }

  const steps = buildGripFlatSteps(sourceActions, budget, flavour);

  return {
    ...versionNameField(version.name),
    stepFunction: normalizeStepFunction(version.stepFunction),
    actions,
    steps,
    stepLabels: [],
    keyPress: formatMacroForGripExport(version.keyPress || "", flavour, version.keyPressSpellIds),
    keyRelease: formatMacroForGripExport(version.keyRelease || "", flavour, version.keyReleaseSpellIds),
    resetOnCombat: Boolean(version.resetOnCombat),
    resetOnTarget: Boolean(version.resetOnTarget),
    resetOnGear: Boolean(version.resetOnGear),
    resetOnSpec: Boolean(version.resetOnSpec),
    resetTimer: Math.max(0, Number(version.resetTimer) || 0),
    repeatCount: Math.min(50, Math.max(1, Number(version.repeatCount) || 1)),
    ...(() => {
      const resetModifiers = exportResetModifiers(version.resetModifiers);
      return resetModifiers ? { resetModifiers } : {};
    })()
  };
}

// The patch the builder model carries picks the catalog its names are tagged
// with, for every sequence without a patch of its own and for the collection's
// variables and macros: an imported Forever export keeps its Forever patch, and
// the build page starts a new collection on the retail patch.
function modelCatalogFlavour(model: BuilderModel): CatalogFlavour {
  return catalogFlavourForPatch(model.exportMeta?.wowPatch);
}

// What GRIP-EMS does with a version that has no steps. Its import of a collection leaves a
// sequence out when the version it would play has none, and that version can be the default
// or one picked by content type, spec or level. A sequence on its own is always imported.
function noStepsWarning(payload: LooseRecord, number: number, isCollection: boolean): string {
  const isDefault = payload.defaultVersion === number;
  const isPicked = isDefault
    || Object.values(payload.contextOverrides || {}).includes(number)
    || Array.from(payload.specVersions?.values() || []).includes(number)
    || (payload.levelVersions || []).some((row: LooseRecord) => row.version === number);
  const effect = isCollection && isPicked
    ? "GRIP-EMS leaves a sequence out of a collection import when the version it would play has no steps, so switch a block on."
    : isDefault
      ? "GRIP-EMS still imports it, but the key does nothing until you switch a block on."
      : "The key does nothing while this version plays.";
  return `Nothing here plays, because every filled block is switched off or waits for nothing. ${effect}`;
}

function buildSequencePayload(sequence: LooseRecord, model: BuilderModel, warnings: string[], budget: StepBudget): LooseRecord {
  const name = String(sequence.name || "").trim() || "Untitled";
  // A sequence with its own patch, one that differs from the model's, is
  // exported with that patch's catalog and names the patch on its entry, so
  // importing the export again keeps it. Every other sequence uses the model's.
  const ownPatch = String(sequence.wowPatch || "").trim();
  const sequencePatch = ownPatch && ownPatch !== String(model.exportMeta?.wowPatch || "").trim() ? ownPatch : "";
  const flavour = sequencePatch ? catalogFlavourForPatch(sequencePatch) : modelCatalogFlavour(model);
  const versions = (sequence.versions || [])
    .map((version: LooseRecord, index: number) => buildVersionPayload(
      version,
      warnings,
      buildVersionContextLabel(model, sequence, version, index),
      budget,
      flavour
    ))
    .filter(Boolean);

  if (!versions.length) {
    throw new Error(`Sequence "${name}" needs at least one version with blocks.`);
  }

  const defaultVersion = Math.min(
    Math.max(1, Number(sequence.defaultVersion) || 1),
    versions.length
  );

  const exportMeta = model.exportMeta || {};

  const payload: LooseRecord = {
    icon: DEFAULT_ICON,
    description: String(sequence.description || "").trim(),
    classID: Number(sequence.classId) || 0,
    specID: sequence.specId ? Number(sequence.specId) : null,
    defaultVersion,
    versions,
    ...enrichSequencePayload(sequence, model, versions),
    ...(sequencePatch ? { wowPatch: sequencePatch } : {})
  };
  versions.forEach((version: LooseRecord, index: number) => {
    if (!version.steps.length) {
      const label = buildVersionContextLabel(model, sequence, sequence.versions[index], index);
      warnings.push(prefixWarning(label, noStepsWarning(payload, index + 1, model.sequences.length > 1)));
    }
  });
  return { name, payload };
}

function buildGripFromModel(model: BuilderModel): BuildResult {
  const warnings: string[] = [];
  const inputSequences = Array.isArray(model.sequences) ? model.sequences : [];

  if (!inputSequences.length) {
    throw new Error("Add at least one sequence to the collection.");
  }

  // Created once, here, and spent by every sequence and version below it. See
  // the StepBudget note at the top of this file for why it is not per version.
  const budget = createStepBudget();
  const builtSequences = inputSequences.map(sequence => buildSequencePayload(sequence, model, warnings, budget));
  const sequenceNames = builtSequences.map(sequence => sequence.name);
  const isCollection = builtSequences.length > 1;
  const exportMeta = model.exportMeta || {};

  let payload: LooseRecord;

  if (isCollection) {
    payload = {
      format: "GRIP-EMS",
      version: GRIP_FORMAT_VERSION,
      type: "COLLECTION",
      ...buildEnvelopeFields(model),
      sequences: {} as LooseRecord
    };

    payload.exportMeta = buildCollectionExportMeta(model, builtSequences);
  } else {
    const sequence = builtSequences[0];
    payload = {
      format: "GRIP-EMS",
      version: GRIP_FORMAT_VERSION,
      name: sequence.name,
      sequence: sequence.payload,
      ...buildEnvelopeFields(model)
    } as LooseRecord;

    // GRIP ImportNative reads decoded.contextOverrides at the payload root
    // (see GRIPExport.lua), not only sequence.contextOverrides.
    const contextOverrides = sequence.payload?.contextOverrides;
    if (
      contextOverrides
      && typeof contextOverrides === "object"
      && !Array.isArray(contextOverrides)
      && Object.keys(contextOverrides).length
    ) {
      payload.contextOverrides = contextOverrides;
    }
  }

  if (isCollection) {
    for (const sequence of builtSequences) {
      payload.sequences[sequence.name] = sequence.payload;
    }
  }

  attachExportResources(payload, model, warnings);

  return {
    export: encodeEMSExport(payload, GRIP_PREFIX),
    format: "GRIP-EMS",
    version: GRIP_FORMAT_VERSION,
    type: isCollection ? "COLLECTION" : "SEQUENCE",
    sequenceCount: builtSequences.length,
    sequenceNames,
    warnings
  };
}

export {
  buildGripFromModel
};
