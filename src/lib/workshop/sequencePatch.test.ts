import { describe, expect, it } from "vitest";

import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";
import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { decodeEMSExport } from "./emsDecoder";
import { decodeEMSPayload, encodeEMSExport, GRIP_PREFIX } from "./emsEncoder";
import { importToBuilderModel } from "./gripImport";
import { buildGripFromModel } from "./gripBuilder";

// A GRIP collection has one wowPatch on its envelope, but the sequences in it
// can come from different clients: a GSE collection can hold a sequence saved
// on WoW Forever beside one saved on retail. Each such sequence carries its own
// patch on its entry, and the decode view, the builder and the builder export
// read it ahead of the envelope's. A collection with only an envelope patch, and
// a single sequence, behave as before.

const FOREVER_TOC = 16001;
const FOREVER_PATCH = "1.60.1";
const RETAIL_TOC = 120100;
const RETAIL_PATCH = "12.1.7";

// Chaos Bolt has one id in each catalog, and the two differ. Retail does not
// know the Forever id, so a sequence read with the wrong catalog shows a token.
const CHAOS_BOLT = "Chaos Bolt";
const CHAOS_BOLT_FOREVER = 403629;
const CHAOS_BOLT_RETAIL = 116858;

function gseSequence(name: string, actions: string[], toc: number): Record<string, unknown> {
  return {
    MetaData: { Name: name, ClassID: 9, SpecID: 267, Default: 1, TOC: toc },
    Versions: { "1": { Actions: actions, StepFunction: "Sequential" } }
  };
}

function mixedGseCollection(): string {
  return encodeGSEExport({
    Sequences: {
      Forever: gseSequence("Forever", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC),
      Retail: gseSequence("Retail", [`/cast ${CHAOS_BOLT}`], RETAIL_TOC)
    }
  });
}

function emsSequence(macro: string, wowPatch?: string): Record<string, unknown> {
  return {
    ...(wowPatch ? { wowPatch } : {}),
    versions: [{ actions: [{ type: "action", macro }] }]
  };
}

function emsCollection(envelopePatch: string, sequences: Record<string, Record<string, unknown>>): string {
  return encodeEMSExport({ type: "COLLECTION", wowPatch: envelopePatch, sequences }, GRIP_PREFIX);
}

function builderSequence(model: any, name: string): any {
  return model.sequences.find((sequence: any) => sequence.name === name);
}

function builderMacros(sequence: any): string[] {
  return sequence.versions[0].actions.map((action: any) => action.macro);
}

function payloadMacros(entry: any): string[] {
  return entry.versions[0].actions.map((action: any) => action.macro);
}

describe("a GSE collection that mixes a Forever and a retail sequence", () => {
  it("gives the Forever sequence entry its own patch in the GRIP export, and the envelope none", () => {
    const payload = decodeEMSPayload(convertDecodedGseToGripExport(decodeGSEExport(mixedGseCollection())).export) as any;
    expect(payload.wowPatch).toBeUndefined();
    expect(payload.sequences.Forever.wowPatch).toBe(FOREVER_PATCH);
    expect(payload.sequences.Retail.wowPatch).toBeUndefined();
  });

  it("decodes each sequence of that export with its own catalog, and keeps the Forever patch", () => {
    const decoded = decodeEMSExport(convertDecodedGseToGripExport(decodeGSEExport(mixedGseCollection())).export) as any;
    const forever = decoded.sequences.find((sequence: any) => sequence.name === "Forever");
    const retail = decoded.sequences.find((sequence: any) => sequence.name === "Retail");
    expect(forever.versions[0].actions[0].text).toBe(`/cast ${CHAOS_BOLT}`);
    expect(forever.wowPatch).toBe(FOREVER_PATCH);
    expect(retail.versions[0].actions[0].text).toBe(`/cast ${CHAOS_BOLT}`);
    expect(retail.wowPatch).toBeUndefined();
  });

  it("shows each sequence in the builder with its own catalog, and keeps the Forever patch on its sequence", () => {
    const { model } = importToBuilderModel(mixedGseCollection()) as any;
    expect(model.exportMeta.wowPatch).toBe("");
    expect(builderMacros(builderSequence(model, "Forever"))).toEqual([`/cast ${CHAOS_BOLT}`]);
    expect(builderSequence(model, "Forever").wowPatch).toBe(FOREVER_PATCH);
    expect(builderMacros(builderSequence(model, "Retail"))).toEqual([`/cast ${CHAOS_BOLT}`]);
    expect(builderSequence(model, "Retail").wowPatch).toBeUndefined();
  });

  it("exports from the builder with each sequence's own catalog, and keeps the Forever patch on its entry", () => {
    const { model } = importToBuilderModel(mixedGseCollection()) as any;
    const payload = decodeEMSPayload(buildGripFromModel(model).export) as any;
    expect(payload.wowPatch).toBeUndefined();
    expect(payloadMacros(payload.sequences.Forever)).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(payload.sequences.Forever.wowPatch).toBe(FOREVER_PATCH);
    expect(payloadMacros(payload.sequences.Retail)).toEqual([`/cast {spell:${CHAOS_BOLT_RETAIL}}`]);
    expect(payload.sequences.Retail.wowPatch).toBeUndefined();
  });

  it("keeps both sequences when the builder export is imported again", () => {
    const { model } = importToBuilderModel(mixedGseCollection()) as any;
    const again = (importToBuilderModel(buildGripFromModel(model).export) as any).model;
    expect(builderMacros(builderSequence(again, "Forever"))).toEqual([`/cast ${CHAOS_BOLT}`]);
    expect(builderSequence(again, "Forever").wowPatch).toBe(FOREVER_PATCH);
    expect(builderMacros(builderSequence(again, "Retail"))).toEqual([`/cast ${CHAOS_BOLT}`]);
    expect(builderSequence(again, "Retail").wowPatch).toBeUndefined();
    const payload = decodeEMSPayload(buildGripFromModel(again).export) as any;
    expect(payloadMacros(payload.sequences.Forever)).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(payloadMacros(payload.sequences.Retail)).toEqual([`/cast {spell:${CHAOS_BOLT_RETAIL}}`]);
  });
});

describe("a sequence with its own retail patch in a Forever collection", () => {
  const code = emsCollection(FOREVER_PATCH, {
    Forever: emsSequence(`/cast {spell:${CHAOS_BOLT_FOREVER}}`),
    Retail: emsSequence(`/cast {spell:${CHAOS_BOLT_RETAIL}}`, RETAIL_PATCH)
  });

  it("is shown with the retail catalog in the builder and keeps its patch through an export", () => {
    const { model } = importToBuilderModel(code) as any;
    expect(model.exportMeta.wowPatch).toBe(FOREVER_PATCH);
    expect(builderMacros(builderSequence(model, "Retail"))).toEqual([`/cast ${CHAOS_BOLT}`]);
    expect(builderSequence(model, "Retail").wowPatch).toBe(RETAIL_PATCH);
    expect(builderSequence(model, "Forever").wowPatch).toBeUndefined();
    const payload = decodeEMSPayload(buildGripFromModel(model).export) as any;
    expect(payload.wowPatch).toBe(FOREVER_PATCH);
    expect(payloadMacros(payload.sequences.Forever)).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(payload.sequences.Forever.wowPatch).toBeUndefined();
    expect(payloadMacros(payload.sequences.Retail)).toEqual([`/cast {spell:${CHAOS_BOLT_RETAIL}}`]);
    expect(payload.sequences.Retail.wowPatch).toBe(RETAIL_PATCH);
  });
});

describe("a sequence's own patch in the builder import", () => {
  it("reads every token of the sequence with its own catalog, so an id that catalog lacks stays a token", () => {
    const code = emsCollection(RETAIL_PATCH, {
      Forever: emsSequence(`/cast {spell:${CHAOS_BOLT_RETAIL}}`, FOREVER_PATCH),
      Retail: emsSequence(`/cast {spell:${CHAOS_BOLT_RETAIL}}`)
    });
    const { model } = importToBuilderModel(code) as any;
    expect(builderMacros(builderSequence(model, "Forever"))).toEqual([`/cast {spell:${CHAOS_BOLT_RETAIL}}`]);
    expect(builderMacros(builderSequence(model, "Retail"))).toEqual([`/cast ${CHAOS_BOLT}`]);
  });

  it("is dropped when it is the same as the model's patch", () => {
    const code = emsCollection(FOREVER_PATCH, {
      One: emsSequence(`/cast {spell:${CHAOS_BOLT_FOREVER}}`, FOREVER_PATCH),
      Two: emsSequence(`/cast {spell:${CHAOS_BOLT_FOREVER}}`)
    });
    const { model } = importToBuilderModel(code) as any;
    expect(builderSequence(model, "One").wowPatch).toBeUndefined();
    expect(builderMacros(builderSequence(model, "One"))).toEqual([`/cast ${CHAOS_BOLT}`]);
  });
});

describe("a builder model with a sequence whose own patch differs from the model's", () => {
  it("exports that sequence with the catalog of its own patch and writes the patch on its entry", () => {
    const sequence = (name: string, wowPatch?: string) => ({
      id: name,
      name,
      ...(wowPatch ? { wowPatch } : {}),
      versions: [{ id: `${name}-1`, name: "Default", stepFunction: "Sequential", actions: [{ id: `${name}-a`, type: "action", macro: `/cast ${CHAOS_BOLT}` }] }]
    });
    const model = {
      exportMeta: { wowPatch: RETAIL_PATCH },
      sequences: [sequence("Forever", FOREVER_PATCH), sequence("Retail")]
    };
    const payload = decodeEMSPayload(buildGripFromModel(model as any).export) as any;
    expect(payload.wowPatch).toBe(RETAIL_PATCH);
    expect(payloadMacros(payload.sequences.Forever)).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(payload.sequences.Forever.wowPatch).toBe(FOREVER_PATCH);
    expect(payloadMacros(payload.sequences.Retail)).toEqual([`/cast {spell:${CHAOS_BOLT_RETAIL}}`]);
    expect(payload.sequences.Retail.wowPatch).toBeUndefined();
  });

  it("writes no patch on an entry whose own patch is the same as the model's", () => {
    const model = {
      exportMeta: { wowPatch: FOREVER_PATCH },
      sequences: ["One", "Two"].map(name => ({
        id: name,
        name,
        wowPatch: FOREVER_PATCH,
        versions: [{ id: `${name}-1`, name: "Default", stepFunction: "Sequential", actions: [{ id: `${name}-a`, type: "action", macro: `/cast ${CHAOS_BOLT}` }] }]
      }))
    };
    const payload = decodeEMSPayload(buildGripFromModel(model as any).export) as any;
    expect(payload.wowPatch).toBe(FOREVER_PATCH);
    expect(payload.sequences.One.wowPatch).toBeUndefined();
    expect(payloadMacros(payload.sequences.One)).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
  });
});

describe.each([
  ["Forever", FOREVER_PATCH, CHAOS_BOLT_FOREVER],
  ["retail", RETAIL_PATCH, CHAOS_BOLT_RETAIL]
])("an EMS collection with only a %s envelope patch, as before", (_label, patch, id) => {
  const code = emsCollection(patch, {
    One: emsSequence(`/cast {spell:${id}}`),
    Two: emsSequence(`/cast {spell:${id}}`)
  });

  it("reads every sequence with the envelope's catalog and gives none its own patch", () => {
    const { model } = importToBuilderModel(code) as any;
    expect(model.exportMeta.wowPatch).toBe(patch);
    for (const name of ["One", "Two"]) {
      expect(builderMacros(builderSequence(model, name))).toEqual([`/cast ${CHAOS_BOLT}`]);
      expect(builderSequence(model, name).wowPatch).toBeUndefined();
    }
  });

  it("exports the patch on the envelope only", () => {
    const { model } = importToBuilderModel(code) as any;
    const payload = decodeEMSPayload(buildGripFromModel(model).export) as any;
    expect(payload.wowPatch).toBe(patch);
    for (const name of ["One", "Two"]) {
      expect(payloadMacros(payload.sequences[name])).toEqual([`/cast {spell:${id}}`]);
      expect(payload.sequences[name].wowPatch).toBeUndefined();
    }
  });
});

describe("GSE exports with one patch, as before", () => {
  it("a GSE collection saved entirely on WoW Forever names the patch on the envelope only", () => {
    const code = encodeGSEExport({
      Sequences: {
        One: gseSequence("One", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC),
        Two: gseSequence("Two", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC)
      }
    });
    const payload = decodeEMSPayload(convertDecodedGseToGripExport(decodeGSEExport(code)).export) as any;
    expect(payload.wowPatch).toBe(FOREVER_PATCH);
    expect(payload.sequences.One.wowPatch).toBeUndefined();
    expect(payload.sequences.Two.wowPatch).toBeUndefined();
  });

  it("a single GSE sequence saved on WoW Forever keeps the patch on the envelope and the model", () => {
    const code = encodeGSEExport({ Sequences: { Solo: gseSequence("Solo", [`/cast ${CHAOS_BOLT}`], FOREVER_TOC) } });
    const { model } = importToBuilderModel(code) as any;
    expect(model.exportMeta.wowPatch).toBe(FOREVER_PATCH);
    expect(builderMacros(model.sequences[0])).toEqual([`/cast ${CHAOS_BOLT}`]);
    expect(model.sequences[0].wowPatch).toBeUndefined();
    const payload = decodeEMSPayload(buildGripFromModel(model).export) as any;
    expect(payload.wowPatch).toBe(FOREVER_PATCH);
    expect(payloadMacros(payload.sequence)).toEqual([`/cast {spell:${CHAOS_BOLT_FOREVER}}`]);
    expect(payload.sequence.wowPatch).toBeUndefined();
  });
});
