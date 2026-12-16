import { describe, expect, it } from "vitest";

import {
  catalogFlavourForPatch,
  formatMacroForGripExport,
  formatMacroToBareSpellIds,
  getCatalogInfo,
  getSpellIdByName,
  getSpellName,
  resolveSpellIdsInMacrotext,
  searchSpells,
  tagMacrotextToSpellIds,
  translateSpellTokens
} from "./spellCatalog";
import { decodeEMSExport } from "./emsDecoder";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import { importToBuilderModel } from "./gripImport";
import { buildGripFromModel } from "./gripBuilder";

// The site carries two spell catalogs: the retail one and the WoW Forever one.
// A Forever sequence has to be read with the Forever catalog, because the two
// clients give different ids to the same spell and each has spells the other
// lacks. These fixtures were measured against the two catalogs EMS ships
// (retail 12.1.7.71423, Forever 1.60.1.71346), and the first block below checks
// that they still hold, so a catalog refresh that moves them turns this file red
// instead of letting it pass while it measures nothing.

// Only in Forever. Sunder Armor has five rank ids there and none in retail; the
// name index keeps the last id it meets, which is 11597. A typed Sunder Armor
// therefore exports as the name.
const FOREVER_ONLY_ID = 11597;
const FOREVER_ONLY_NAME = "Sunder Armor";
// Only in retail.
const RETAIL_ONLY_ID = 193455;
const RETAIL_ONLY_NAME = "Cobra Shot";
// One name with a different single id in each catalog.
const SHARED_NAME = "Chaos Bolt";
const SHARED_NAME_FOREVER_ID = 403629;
const SHARED_NAME_RETAIL_ID = 116858;

const FOREVER_PATCH = "1.60.1";
const RETAIL_PATCH = "12.1.7";

describe("fixture premise", () => {
  it("each fixture id sits in the catalog this file says it does", () => {
    expect(getSpellName(FOREVER_ONLY_ID, "forever")).toBe(FOREVER_ONLY_NAME);
    expect(getSpellName(RETAIL_ONLY_ID, "retail")).toBe(RETAIL_ONLY_NAME);
    expect(getSpellName(SHARED_NAME_FOREVER_ID, "forever")).toBe(SHARED_NAME);
    expect(getSpellName(SHARED_NAME_RETAIL_ID, "retail")).toBe(SHARED_NAME);
  });

  it("each catalog reports its own client version", () => {
    expect(getCatalogInfo("forever")?.version).toMatch(/^1\.60\./);
    expect(getCatalogInfo("retail")?.version).toMatch(/^12\./);
    expect(getCatalogInfo()?.version).toBe(getCatalogInfo("retail")?.version);
  });
});

describe("catalogFlavourForPatch: the EMS rule, major 1 and minor 60 or above", () => {
  it.each([
    ["1.60.1", "forever"],
    ["1.60.0.71346", "forever"],
    ["1.61.0", "forever"],
    ["1.100.2", "forever"],
    ["1.15.7", "retail"],
    ["1.59.9", "retail"],
    ["2.60.0", "retail"],
    ["12.1.7", "retail"],
    ["", "retail"],
    ["Forever", "retail"],
    [null, "retail"],
    [undefined, "retail"],
    [16001, "retail"]
  ])("%s reads as %s", (patch, flavour) => {
    expect(catalogFlavourForPatch(patch)).toBe(flavour);
  });
});

describe("a lookup answers from the catalog of the flavour it is given", () => {
  it("an id only Forever has resolves in Forever and not in retail", () => {
    expect(getSpellName(FOREVER_ONLY_ID, "forever")).toBe(FOREVER_ONLY_NAME);
    expect(getSpellName(FOREVER_ONLY_ID, "retail")).toBeNull();
    expect(getSpellName(FOREVER_ONLY_ID)).toBeNull();
  });

  it("an id only retail has resolves in retail and not in Forever", () => {
    expect(getSpellName(RETAIL_ONLY_ID)).toBe(RETAIL_ONLY_NAME);
    expect(getSpellName(RETAIL_ONLY_ID, "forever")).toBeNull();
  });

  it("a name resolves to the id of the asked catalog", () => {
    expect(getSpellIdByName(SHARED_NAME, "forever")).toBe(SHARED_NAME_FOREVER_ID);
    expect(getSpellIdByName(SHARED_NAME, "retail")).toBe(SHARED_NAME_RETAIL_ID);
    expect(getSpellIdByName(SHARED_NAME)).toBe(SHARED_NAME_RETAIL_ID);
    expect(getSpellIdByName(FOREVER_ONLY_NAME, "forever")).toBe(FOREVER_ONLY_ID);
    expect(getSpellIdByName(FOREVER_ONLY_NAME)).toBeNull();
    expect(getSpellIdByName(RETAIL_ONLY_NAME, "forever")).toBeNull();
  });

  it("search reads the asked catalog", () => {
    const forever = searchSpells({ query: "sunder", flavour: "forever" });
    expect(forever.map(spell => spell.name)).toContain(FOREVER_ONLY_NAME);
    expect(searchSpells({ query: "sunder" }).map(spell => spell.name)).not.toContain(FOREVER_ONLY_NAME);
    // classId 3 is hunter; Cobra Shot is a retail hunter spell.
    expect(searchSpells({ query: "cobra", classId: 3 }).map(spell => spell.id)).toContain(RETAIL_ONLY_ID);
    expect(searchSpells({ query: "cobra", classId: 3, flavour: "forever" }).map(spell => spell.id)).not.toContain(RETAIL_ONLY_ID);
  });

  it("the decode leg turns ids into the asked catalog's names", () => {
    expect(translateSpellTokens(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`, "forever")).toBe(`/cast ${SHARED_NAME}`);
    expect(translateSpellTokens(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`)).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    expect(resolveSpellIdsInMacrotext(`/cast ${SHARED_NAME_FOREVER_ID}`, "forever")).toBe(`/cast ${SHARED_NAME}`);
    expect(resolveSpellIdsInMacrotext(`/cast ${SHARED_NAME_RETAIL_ID}`, "forever")).toBe(`/cast ${SHARED_NAME_RETAIL_ID}`);
  });

  it("the export leg turns names into the asked catalog's ids", () => {
    const macro = `/cast ${SHARED_NAME}`;
    expect(formatMacroForGripExport(macro, "forever")).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    expect(formatMacroForGripExport(macro)).toBe(`/cast {spell:${SHARED_NAME_RETAIL_ID}}`);
    expect(formatMacroToBareSpellIds(macro, "forever")).toBe(`/cast ${SHARED_NAME_FOREVER_ID}`);
    expect(formatMacroToBareSpellIds(macro)).toBe(`/cast ${SHARED_NAME_RETAIL_ID}`);
    expect(translateSpellTokens(`/cast {spell:${SHARED_NAME_RETAIL_ID}}`)).toBe(`/cast ${SHARED_NAME}`);
    expect(tagMacrotextToSpellIds(macro, { flavour: "forever" })).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    expect(tagMacrotextToSpellIds(macro, { bareIds: true, flavour: "forever" })).toBe(`/cast ${SHARED_NAME_FOREVER_ID}`);
    expect(formatMacroForGripExport(`/cast ${FOREVER_ONLY_NAME}`)).toBe(`/cast ${FOREVER_ONLY_NAME}`);
  });

  it("asking one flavour first leaves the other's answers intact", () => {
    expect(getSpellIdByName(SHARED_NAME, "forever")).toBe(SHARED_NAME_FOREVER_ID);
    expect(getSpellIdByName(SHARED_NAME, "retail")).toBe(SHARED_NAME_RETAIL_ID);
    expect(getSpellIdByName(SHARED_NAME, "forever")).toBe(SHARED_NAME_FOREVER_ID);
  });
});

// A one-sequence EMS export as the addon writes it: the build fields sit at the
// payload root, beside the sequence (ems/Import/GRIPExport.lua).
function emsExport(wowPatch: string | null): string {
  const payload: Record<string, unknown> = {
    format: "GRIP-EMS",
    version: 5,
    name: "Fixture",
    sequence: {
      versions: [{
        keyPress: `/cast {spell:${SHARED_NAME_FOREVER_ID}}`,
        actions: [{ type: "action", macro: `/cast {spell:${FOREVER_ONLY_ID}}` }]
      }]
    }
  };
  if (wowPatch !== null) {
    payload.wowPatch = wowPatch;
  }
  return encodeEMSExport(payload);
}

describe("an EMS export decodes with the catalog of the client that wrote it", () => {
  it("a Forever envelope decodes with the Forever catalog", () => {
    const decoded = decodeEMSExport(emsExport(FOREVER_PATCH));
    const version = (decoded.sequences as any[])[0].versions[0];
    expect(version.keyPress).toBe(`/cast ${SHARED_NAME}`);
    expect(version.steps[0].text).toBe(`/cast ${FOREVER_ONLY_NAME}`);
    expect(version.actions[0].text).toBe(`/cast ${FOREVER_ONLY_NAME}`);
  });

  it.each([[RETAIL_PATCH], ["1.15.7"], [null]])("envelope wowPatch %s decodes with the retail catalog", patch => {
    const decoded = decodeEMSExport(emsExport(patch));
    const version = (decoded.sequences as any[])[0].versions[0];
    expect(version.keyPress).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    expect(version.steps[0].text).toBe(`/cast {spell:${FOREVER_ONLY_ID}}`);
  });

  it("every decode shape of a Forever export reads the Forever catalog", () => {
    // A sequence with flat steps and its keys on the sequence itself, and a
    // version whose action sits inside a loop.
    const flat = decodeEMSExport(encodeEMSExport({
      name: "Flat",
      wowPatch: FOREVER_PATCH,
      sequence: { keyPress: `/cast {spell:${SHARED_NAME_FOREVER_ID}}`, steps: [`/cast {spell:${FOREVER_ONLY_ID}}`] }
    }));
    const flatVersion = (flat.sequences as any[])[0].versions[0];
    expect(flatVersion.keyPress).toBe(`/cast ${SHARED_NAME}`);
    expect(flatVersion.steps[0].text).toBe(`/cast ${FOREVER_ONLY_NAME}`);

    const looped = decodeEMSExport(encodeEMSExport({
      name: "Looped",
      wowPatch: FOREVER_PATCH,
      sequence: {
        versions: [{
          actions: [{ type: "loop", repeat: 2, children: [{ type: "action", macro: `/cast {spell:${FOREVER_ONLY_ID}}` }] }]
        }]
      }
    }));
    const loopedVersion = (looped.sequences as any[])[0].versions[0];
    expect(loopedVersion.steps[0].text).toBe(`/cast ${FOREVER_ONLY_NAME}`);
    expect(loopedVersion.actions[0].children[0].text).toBe(`/cast ${FOREVER_ONLY_NAME}`);
  });

  it("the builder import of a Forever export reads its standalone macros with the Forever catalog", () => {
    const code = encodeEMSExport({
      name: "Fixture",
      wowPatch: FOREVER_PATCH,
      sequence: { versions: [{ actions: [{ type: "action", macro: "/cast Fixture" }] }] },
      Macros: { Burst: { name: "Burst", text: `/cast {spell:${SHARED_NAME_FOREVER_ID}}` } }
    });
    const { model } = importToBuilderModel(code) as any;
    expect(model.standaloneMacros[0].macro).toBe(`/cast ${SHARED_NAME}`);
  });

  it("plain macro text carries no client version and imports with the retail catalog", () => {
    const { model } = importToBuilderModel(`/cast ${SHARED_NAME_RETAIL_ID}\n/cast ${SHARED_NAME_FOREVER_ID}`) as any;
    const actions = model.sequences[0].versions[0].actions;
    expect(actions[0].macro).toBe(`/cast ${SHARED_NAME}`);
    expect(actions[1].macro).toBe(`/cast ${SHARED_NAME_FOREVER_ID}`);
  });

  it("the builder import of a Forever export shows Forever names and keeps the patch", () => {
    const { model } = importToBuilderModel(emsExport(FOREVER_PATCH)) as any;
    const version = model.sequences[0].versions[0];
    expect(model.exportMeta.wowPatch).toBe(FOREVER_PATCH);
    expect(version.keyPress).toBe(`/cast ${SHARED_NAME}`);
    expect(version.actions[0].macro).toBe(`/cast ${FOREVER_ONLY_NAME}`);
  });

  it("the builder import of a retail export keeps the Forever ids as tokens", () => {
    const { model } = importToBuilderModel(emsExport(RETAIL_PATCH)) as any;
    expect(model.sequences[0].versions[0].actions[0].macro).toBe(`/cast {spell:${FOREVER_ONLY_ID}}`);
  });
});

function builderModel(wowPatch: string | undefined): Record<string, unknown> {
  return {
    exportMeta: wowPatch === undefined ? {} : { wowPatch },
    standaloneMacros: [{ name: "Burst", macro: `/cast ${SHARED_NAME}` }],
    sequences: [{
      name: "Fixture",
      versions: [{
        keyPress: `/cast ${SHARED_NAME}`,
        actions: [
          { type: "action", macro: `/cast ${FOREVER_ONLY_NAME}` },
          { type: "loop", repeat: 2, children: [{ type: "action", macro: `/cast ${SHARED_NAME}` }] },
          { type: "if", variable: "= true", then: [{ type: "action", macro: `/cast ${SHARED_NAME}` }] }
        ]
      }]
    }]
  };
}

describe("the export leg tags names with the catalog of the sequence's patch", () => {
  it("a model whose patch is Forever exports Forever ids everywhere a name has one id", () => {
    const result = buildGripFromModel(builderModel(FOREVER_PATCH) as never);
    const payload = decodeEMSPayload(result.export) as any;
    const version = payload.sequence.versions[0];
    expect(payload.wowPatch).toBe(FOREVER_PATCH);
    expect(version.keyPress).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    // Sunder Armor has five rank ids in Forever, so it leaves as the name.
    expect(version.actions[0].macro).toBe(`/cast ${FOREVER_ONLY_NAME}`);
    expect(version.actions[1].children[0].macro).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    expect(version.actions[2].children[0][0].macro).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
    expect(version.steps).toContain(`/cast ${FOREVER_ONLY_NAME}`);
    expect(payload.Macros.Burst.text).toBe(`/cast {spell:${SHARED_NAME_FOREVER_ID}}`);
  });

  it.each([[RETAIL_PATCH], [undefined]])("a model whose patch is %s exports retail ids", patch => {
    const result = buildGripFromModel(builderModel(patch) as never);
    const payload = decodeEMSPayload(result.export) as any;
    const version = payload.sequence.versions[0];
    expect(version.keyPress).toBe(`/cast {spell:${SHARED_NAME_RETAIL_ID}}`);
    expect(version.actions[0].macro).toBe(`/cast ${FOREVER_ONLY_NAME}`);
    expect(payload.Macros.Burst.text).toBe(`/cast {spell:${SHARED_NAME_RETAIL_ID}}`);
  });

  it("a Forever build decodes with the Forever catalog, as the build route does", () => {
    // The build route decodes the export it has just built. The envelope carries
    // the model's patch, so the decode picks the same catalog the build used, and
    // an id the author typed comes back as its Forever name.
    const model = builderModel(FOREVER_PATCH) as any;
    model.sequences[0].versions[0].actions = [{ type: "action", macro: `/cast ${FOREVER_ONLY_ID}` }];
    const decoded = decodeEMSExport(buildGripFromModel(model as never).export);
    const version = (decoded.sequences as any[])[0].versions[0];
    expect(version.keyPress).toBe(`/cast ${SHARED_NAME}`);
    expect(version.steps[0].text).toBe(`/cast ${FOREVER_ONLY_NAME}`);
  });
});
