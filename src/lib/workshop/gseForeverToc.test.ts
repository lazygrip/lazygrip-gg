import { describe, expect, it } from "vitest";

import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";
import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { decodeEMSPayload } from "./emsEncoder";
import { getSpellName } from "./spellCatalog";

// GSE stamps MetaData.TOC with the client's interface version when a sequence is
// saved in its editor. GSE.TOCFlavour calls a TOC Forever when its major,
// floor(toc / 10000), is 1 and its minor, floor(toc / 100) % 100, is 60 or more.
// Such a sequence is read and exported with the Forever catalog, and its GRIP
// export carries the Forever patch. A sequence with no TOC, or a retail one,
// is read with the retail catalog, as before.

const FOREVER_TOC = 16001;
const FOREVER_PATCH = "1.60.1";
const RETAIL_TOC = 120100;

// 99 is Demoralizing Roar in Forever, one of five ids with that name, and
// Incapacitating Roar in retail, its only id there.
const SHARED_FOREVER_ID = 99;
const SHARED_FOREVER_NAME = "Demoralizing Roar";
const RETAIL_NAME_OF_99 = "Incapacitating Roar";
// Chaos Bolt has one id in each catalog, and the two differ.
const CHAOS_BOLT = "Chaos Bolt";
const CHAOS_BOLT_FOREVER = 403629;
const CHAOS_BOLT_RETAIL = 116858;

type Action = string | Record<string, unknown>;

function gseSequence(name: string, actions: Action[], toc?: number): Record<string, unknown> {
  const MetaData: Record<string, unknown> = { Name: name, ClassID: 11, SpecID: 104, Default: 1 };
  if (toc !== undefined) {
    MetaData.TOC = toc;
  }
  return { MetaData, Versions: { "1": { Actions: actions, StepFunction: "Sequential" } } };
}

function gseCode(sequences: Record<string, Record<string, unknown>>): string {
  return encodeGSEExport({ Sequences: sequences });
}

function decodedTexts(code: string, sequenceIndex: number = 0): string[] {
  const sequence = (decodeGSEExport(code).sequences as any[])[sequenceIndex];
  return sequence.versions[0].steps.map((step: any) => step.text);
}

function exported(code: string): any {
  return decodeEMSPayload(convertDecodedGseToGripExport(decodeGSEExport(code)).export) as any;
}

function exportedMacros(version: any): string[] {
  return version.actions.map((action: any) => action.macro);
}

const ACTIONS: Action[] = [
  `/cast {spell:${SHARED_FOREVER_ID}}`,
  `/cast ${SHARED_FOREVER_ID}`,
  { Type: "Action", spell: `{spell:${SHARED_FOREVER_ID}}` },
  { Type: "Action", spell: String(SHARED_FOREVER_ID) },
  `/cast {spell:${CHAOS_BOLT_FOREVER}}`,
  `/cast ${CHAOS_BOLT_FOREVER}`,
  `/cast ${CHAOS_BOLT}`
];

describe("fixture premise", () => {
  it("each id carries the name this file says in each catalog", () => {
    expect(getSpellName(SHARED_FOREVER_ID, "forever")).toBe(SHARED_FOREVER_NAME);
    expect(getSpellName(SHARED_FOREVER_ID, "retail")).toBe(RETAIL_NAME_OF_99);
    expect(getSpellName(CHAOS_BOLT_FOREVER, "forever")).toBe(CHAOS_BOLT);
    expect(getSpellName(CHAOS_BOLT_RETAIL, "retail")).toBe(CHAOS_BOLT);
    expect(getSpellName(CHAOS_BOLT_FOREVER, "retail")).toBeNull();
  });
});

describe("a GSE sequence saved on WoW Forever", () => {
  const code = gseCode({ Roar: gseSequence("Roar", ACTIONS, FOREVER_TOC) });

  it("is read with the Forever catalog", () => {
    expect(decodedTexts(code)).toEqual([
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast ${CHAOS_BOLT}`,
      `/cast ${CHAOS_BOLT}`,
      `/cast ${CHAOS_BOLT}`
    ]);
  });

  it("exports each Forever id, and a one-id Forever name as its Forever id", () => {
    expect(exportedMacros(exported(code).sequence.versions[0])).toEqual([
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${CHAOS_BOLT_FOREVER}}`,
      `/cast {spell:${CHAOS_BOLT_FOREVER}}`,
      `/cast {spell:${CHAOS_BOLT_FOREVER}}`
    ]);
  });

  it("gives its GRIP export the Forever patch", () => {
    expect(exported(code).wowPatch).toBe(FOREVER_PATCH);
  });
});

describe.each([
  ["no TOC", undefined],
  ["a retail TOC", RETAIL_TOC]
])("a GSE sequence with %s", (_label, toc) => {
  const code = gseCode({ Roar: gseSequence("Roar", ACTIONS, toc) });

  it("is read with the retail catalog, as before", () => {
    expect(decodedTexts(code)).toEqual([
      `/cast ${RETAIL_NAME_OF_99}`,
      `/cast ${RETAIL_NAME_OF_99}`,
      `/cast ${RETAIL_NAME_OF_99}`,
      `/cast ${RETAIL_NAME_OF_99}`,
      `/cast {spell:${CHAOS_BOLT_FOREVER}}`,
      `/cast ${CHAOS_BOLT_FOREVER}`,
      `/cast ${CHAOS_BOLT}`
    ]);
  });

  it("exports with the retail catalog and no patch, as before", () => {
    const payload = exported(code);
    expect(payload.wowPatch).toBeUndefined();
    expect(exportedMacros(payload.sequence.versions[0])).toEqual([
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${SHARED_FOREVER_ID}}`,
      `/cast {spell:${CHAOS_BOLT_FOREVER}}`,
      `/cast {spell:${CHAOS_BOLT_FOREVER}}`,
      `/cast {spell:${CHAOS_BOLT_RETAIL}}`
    ]);
  });
});

describe("a GSE collection", () => {
  it("reads each sequence with the catalog of its own TOC", () => {
    const code = gseCode({
      Forever: gseSequence("Forever", [`/cast ${CHAOS_BOLT}`, `/cast {spell:${SHARED_FOREVER_ID}}`], FOREVER_TOC),
      Retail: gseSequence("Retail", [`/cast ${CHAOS_BOLT}`, `/cast {spell:${SHARED_FOREVER_ID}}`], RETAIL_TOC)
    });
    const sequences = decodeGSEExport(code).sequences as any[];
    const byName = Object.fromEntries(sequences.map((sequence, index) => [sequence.name, decodedTexts(code, index)]));
    expect(byName.Forever).toEqual([`/cast ${CHAOS_BOLT}`, `/cast {spell:${SHARED_FOREVER_ID}}`]);
    expect(byName.Retail).toEqual([`/cast ${CHAOS_BOLT}`, `/cast ${RETAIL_NAME_OF_99}`]);
  });

  it("exports each sequence with the catalog of its own TOC, and a mixed collection names no patch on its envelope", () => {
    const code = gseCode({
      Forever: gseSequence("Forever", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC),
      Retail: gseSequence("Retail", [`/cast ${CHAOS_BOLT}`], RETAIL_TOC)
    });
    const payload = exported(code);
    expect(payload.wowPatch).toBeUndefined();
    expect(exportedMacros(payload.sequences.Forever.versions[0])).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(exportedMacros(payload.sequences.Retail.versions[0])).toEqual([`/cast {spell:${CHAOS_BOLT_RETAIL}}`]);
  });

  it("names the Forever patch when every sequence in it was saved on WoW Forever", () => {
    const code = gseCode({
      One: gseSequence("One", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC),
      Two: gseSequence("Two", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC)
    });
    const payload = exported(code);
    expect(payload.wowPatch).toBe(FOREVER_PATCH);
    expect(exportedMacros(payload.sequences.One.versions[0])).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(exportedMacros(payload.sequences.Two.versions[0])).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
  });
});
