import { describe, expect, it } from "vitest";

import {
  formatMacroForGripExport,
  formatMacroToBareSpellIds,
  getSpellIdByName,
  getSpellName,
  translateSpellTokensCarryingIds
} from "./spellCatalog";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import { importToBuilderModel } from "./gripImport";
import { buildGripFromModel } from "./gripBuilder";

// The GRIP export keeps a typed spell name plain when more than one id of the
// catalog has that name. A {spell:N} tag pins that exact spell, and a plain name
// lets EMS pick for the character, by class first and then by the ranks it knows
// (JesperLive, #184). A name with one id is still tagged with it, an id an import
// carried in stays as it was, and the converter's "to ids" direction still
// answers with numbers. The ids below were measured against the catalogs EMS
// ships (retail 12.1.7.71423, Forever 1.60.1.71427) and the first block checks
// them, so a catalog refresh that moves one turns this file red.

const RETAIL = "retail";
const FOREVER = "forever";
const RETAIL_PATCH = "12.1.7";
const FOREVER_PATCH = "1.60.1";

// Flash of Light: one id on retail, thirteen on Forever (one per rank and the
// reworked spell). The id the French paladin could not cast was 1313346.
const FLASH_OF_LIGHT = "Flash of Light";
const FLASH_OF_LIGHT_RETAIL_ID = 19750;
const FLASH_OF_LIGHT_FOREVER_IDS = [19750, 19939, 1313346];

// Prowl: two retail ids, a druid's and a pet's.
const PROWL = "Prowl";
const PROWL_IDS = [5215, 24450];

// Two retail names with one id.
const TIGER_PALM = "Tiger Palm";

function exportedVersion(patch: string, macro: string, spellIds?: unknown) {
  const model = {
    exportMeta: { wowPatch: patch },
    sequences: [{ versions: [{ keyPress: macro, keyPressSpellIds: spellIds, actions: [{ id: "a", type: "action", macro, spellIds }] }] }]
  };
  const sent = JSON.parse(JSON.stringify(model));
  return (decodeEMSPayload(buildGripFromModel(sent as never).export) as any).sequence.versions[0];
}

describe("fixture premise", () => {
  it("each name is shared by the ids this file says, or has one", () => {
    for (const id of PROWL_IDS) expect(getSpellName(id, RETAIL)).toBe(PROWL);
    for (const id of FLASH_OF_LIGHT_FOREVER_IDS) expect(getSpellName(id, FOREVER)).toBe(FLASH_OF_LIGHT);
    expect(getSpellName(FLASH_OF_LIGHT_RETAIL_ID, RETAIL)).toBe(FLASH_OF_LIGHT);
    expect(getSpellIdByName(FLASH_OF_LIGHT, RETAIL)).toBe(FLASH_OF_LIGHT_RETAIL_ID);
    expect(getSpellIdByName(TIGER_PALM, RETAIL)).toBeTruthy();
  });
});

describe("a typed name on the GRIP export", () => {
  it("stays plain when several ids share it, on Forever and on retail", () => {
    expect(formatMacroForGripExport(`/cast ${FLASH_OF_LIGHT}`, FOREVER)).toBe(`/cast ${FLASH_OF_LIGHT}`);
    expect(formatMacroForGripExport(`/cast ${PROWL}`, RETAIL)).toBe(`/cast ${PROWL}`);
  });

  it("keeps the case the user typed", () => {
    expect(formatMacroForGripExport("/cast flash of light", FOREVER)).toBe("/cast flash of light");
  });

  it("is tagged with its id when only one id has the name", () => {
    expect(formatMacroForGripExport(`/cast ${FLASH_OF_LIGHT}`, RETAIL)).toBe(`/cast {spell:${FLASH_OF_LIGHT_RETAIL_ID}}`);
    expect(formatMacroForGripExport(`/cast ${TIGER_PALM}`, RETAIL))
      .toBe(`/cast {spell:${getSpellIdByName(TIGER_PALM, RETAIL)}}`);
  });

  it("stays plain in a castsequence and with conditions, and tags the one-id names beside it", () => {
    const text = `/castsequence reset=3 ${PROWL}, ${TIGER_PALM}\n/cast [combat] ${PROWL}; ${TIGER_PALM}`;
    const tiger = getSpellIdByName(TIGER_PALM, RETAIL);
    expect(formatMacroForGripExport(text, RETAIL))
      .toBe(`/castsequence reset=3 ${PROWL}, {spell:${tiger}}\n/cast [combat] ${PROWL}; {spell:${tiger}}`);
  });

  it("leaves an id the user typed as that id", () => {
    expect(formatMacroForGripExport(`/cast {spell:${PROWL_IDS[1]}}`, RETAIL)).toBe(`/cast {spell:${PROWL_IDS[1]}}`);
    expect(formatMacroForGripExport(`/cast ${PROWL_IDS[1]}`, RETAIL)).toBe(`/cast {spell:${PROWL_IDS[1]}}`);
  });

  it("reaches the export of a whole build, in the key press and in a step", () => {
    const version = exportedVersion(FOREVER_PATCH, `/cast ${FLASH_OF_LIGHT}`);
    expect(version.keyPress).toBe(`/cast ${FLASH_OF_LIGHT}`);
    expect(version.actions[0].macro).toBe(`/cast ${FLASH_OF_LIGHT}`);
    expect(version.steps[0]).toBe(`/cast ${FLASH_OF_LIGHT}`);
  });
});

describe("an id an import carried stays", () => {
  it("carries the id of a shared name, and nothing for a name with one id", () => {
    const shared = translateSpellTokensCarryingIds(`/cast {spell:${PROWL_IDS[1]}}`, RETAIL);
    expect(shared.text).toBe(`/cast ${PROWL}`);
    expect(shared.spellIds).toEqual({ [PROWL.toLowerCase()]: [PROWL_IDS[1]] });

    const single = translateSpellTokensCarryingIds(`/cast {spell:${getSpellIdByName(TIGER_PALM, RETAIL)}}`, RETAIL);
    expect(single.text).toBe(`/cast ${TIGER_PALM}`);
    expect(single.spellIds).toBeUndefined();
  });

  it("re-emits the carried id, whichever of the shared ids it was", () => {
    for (const id of PROWL_IDS) {
      const { text, spellIds } = translateSpellTokensCarryingIds(`/cast {spell:${id}}`, RETAIL);
      expect(formatMacroForGripExport(text, RETAIL, spellIds)).toBe(`/cast {spell:${id}}`);
    }
    for (const id of FLASH_OF_LIGHT_FOREVER_IDS) {
      const { text, spellIds } = translateSpellTokensCarryingIds(`/cast {spell:${id}}`, FOREVER);
      expect(formatMacroForGripExport(text, FOREVER, spellIds)).toBe(`/cast {spell:${id}}`);
    }
  });

  it("keeps a plain name plain beside a carried id of the same name, in either order", () => {
    const text = `/cast ${PROWL}\n/cast {spell:${PROWL_IDS[1]}}\n/cast ${PROWL}`;
    const { text: shown, spellIds } = translateSpellTokensCarryingIds(text, RETAIL);
    expect(shown).toBe(`/cast ${PROWL}\n/cast ${PROWL}\n/cast ${PROWL}`);
    expect(formatMacroForGripExport(shown, RETAIL, spellIds))
      .toBe(`/cast ${PROWL}\n/cast {spell:${PROWL_IDS[1]}}\n/cast ${PROWL}`);
  });

  it("a name typed after the carried ones in the same text stays plain", () => {
    const { text, spellIds } = translateSpellTokensCarryingIds(`/cast {spell:${PROWL_IDS[1]}}`, RETAIL);
    expect(formatMacroForGripExport(`${text}\n/cast ${PROWL}`, RETAIL, spellIds))
      .toBe(`/cast {spell:${PROWL_IDS[1]}}\n/cast ${PROWL}`);
  });
});

describe("a plain name survives an import and export untouched", () => {
  it("a plain Flash of Light on Forever comes back plain, as a step, a key press and a macro", () => {
    const encoded = encodeEMSExport({
      name: "Plain",
      wowPatch: FOREVER_PATCH,
      sequence: { versions: [{ keyPress: `/cast ${FLASH_OF_LIGHT}`, actions: [{ type: "action", macro: `/cast ${FLASH_OF_LIGHT}` }] }] },
      Macros: { Heal: { name: "Heal", text: `/cast ${FLASH_OF_LIGHT}` } }
    });
    const { model } = importToBuilderModel(encoded) as any;
    const sent = JSON.parse(JSON.stringify(model));
    const payload = decodeEMSPayload(buildGripFromModel(sent).export) as any;
    expect(model.sequences[0].versions[0].actions[0].spellIds).toBeUndefined();
    expect(payload.sequence.versions[0].keyPress).toBe(`/cast ${FLASH_OF_LIGHT}`);
    expect(payload.sequence.versions[0].actions[0].macro).toBe(`/cast ${FLASH_OF_LIGHT}`);
    expect(payload.Macros.Heal.text).toBe(`/cast ${FLASH_OF_LIGHT}`);
  });
});

describe("the converter's to-ids direction still answers with numbers", () => {
  it("a shared name takes the id the name index holds", () => {
    expect(formatMacroToBareSpellIds(`/cast ${PROWL}`, RETAIL)).toBe(`/cast ${getSpellIdByName(PROWL, RETAIL)}`);
    expect(formatMacroToBareSpellIds(`/cast ${FLASH_OF_LIGHT}`, FOREVER))
      .toBe(`/cast ${getSpellIdByName(FLASH_OF_LIGHT, FOREVER)}`);
  });
});
