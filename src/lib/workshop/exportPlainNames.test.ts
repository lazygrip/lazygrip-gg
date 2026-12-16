import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  formatMacroForGripExport,
  formatMacroToBareSpellIds,
  getSpellIdByName,
  getSpellName,
  translateSpellTokensKeepingIds,
  type CatalogFlavour
} from "./spellCatalog";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import { importToBuilderModel } from "./gripImport";
import { buildGripFromModel } from "./gripBuilder";

// A spell name that more than one catalog id carries leaves the site as the name
// the user typed, in the EMS export and in the Use Spell IDs conversion alike.
// EMS then picks the id for the character that runs the sequence. An id that an
// import carried in still leaves as that id, and a name with one id still
// leaves as that id. The rule was chosen on PR #184 (issuecomment-7751808490).

interface Fixture {
  flavour: CatalogFlavour;
  patch: string;
  // A name that more than one id carries, one of its ids that the name index
  // does not hold, and the id the name index holds.
  shared: string;
  sharedOther: number;
  sharedIndex: number;
  // A name that exactly one id carries.
  single: string;
}

const FIXTURES: Fixture[] = [
  {
    flavour: "retail",
    patch: "12.1.7",
    shared: "Blackout Kick",
    sharedOther: 100784,
    sharedIndex: 205523,
    single: "Tiger Palm"
  },
  {
    flavour: "forever",
    patch: "1.60.1",
    shared: "Fireball",
    sharedOther: 8400,
    sharedIndex: 25306,
    single: "Blink"
  }
];

const CATALOG_JSON: Record<CatalogFlavour, string> = {
  retail: "spell-catalog.json",
  forever: "spell-catalog-forever.json"
};

// The ids the bundled JSON catalog gives a name. The Lua catalog beside it adds
// no id the JSON lacks, so this is the whole set the site loads.
function catalogIdsNamed(name: string, flavour: CatalogFlavour): number[] {
  const file = path.join(process.cwd(), "src", "lib", "data", CATALOG_JSON[flavour]);
  const spells = JSON.parse(fs.readFileSync(file, "utf8")).spells as Record<string, string>;
  return Object.entries(spells)
    .filter(([, spellName]) => spellName.toLowerCase() === name.toLowerCase())
    .map(([spellId]) => Number(spellId));
}

function exportModel(model: unknown): any {
  // The build page sends the model as JSON, so the carrier has to survive that.
  const sent = JSON.parse(JSON.stringify(model));
  return decodeEMSPayload(buildGripFromModel(sent).export) as any;
}

describe.each(FIXTURES)("$flavour: a typed name with more than one id", fixture => {
  const { flavour, shared, sharedOther, sharedIndex, single } = fixture;
  const singleId = () => getSpellIdByName(single, flavour) as number;

  it("fixture premise: the shared name has several ids, the single name has one", () => {
    const sharedIds = catalogIdsNamed(shared, flavour);
    expect(sharedIds.length).toBeGreaterThan(1);
    expect(sharedIds).toContain(sharedOther);
    expect(getSpellIdByName(shared, flavour)).toBe(sharedIndex);
    expect(getSpellName(sharedOther, flavour)).toBe(shared);
    expect(catalogIdsNamed(single, flavour)).toEqual([singleId()]);
  });

  it("stays the name in the EMS export", () => {
    expect(formatMacroForGripExport(`/cast ${shared}`, flavour)).toBe(`/cast ${shared}`);
    expect(formatMacroForGripExport(`/cast [combat] ${shared}; ${single}`, flavour))
      .toBe(`/cast [combat] ${shared}; {spell:${singleId()}}`);
    expect(formatMacroForGripExport(`/castsequence reset=3 ${shared}, ${single}`, flavour))
      .toBe(`/castsequence reset=3 ${shared}, {spell:${singleId()}}`);
  });

  it("stays the name in the Use Spell IDs conversion", () => {
    expect(formatMacroToBareSpellIds(`/cast ${shared}`, flavour)).toBe(`/cast ${shared}`);
    expect(formatMacroToBareSpellIds(`/castsequence ${single}, ${shared}`, flavour))
      .toBe(`/castsequence ${singleId()}, ${shared}`);
  });

  it("a typed name with one id still becomes its id", () => {
    expect(formatMacroForGripExport(`/cast ${single}`, flavour)).toBe(`/cast {spell:${singleId()}}`);
    expect(formatMacroToBareSpellIds(`/cast ${single}`, flavour)).toBe(`/cast ${singleId()}`);
  });

  it("a carried id for the shared name still leaves as that id", () => {
    const carried = { [shared.toLowerCase()]: [sharedOther] };
    expect(formatMacroForGripExport(`/cast ${shared}`, flavour, carried)).toBe(`/cast {spell:${sharedOther}}`);
    expect(formatMacroToBareSpellIds(`/cast ${shared}`, flavour, carried)).toBe(`/cast ${sharedOther}`);
  });

  it("a plain shared name survives an import and export round trip, with a carried id after it kept", () => {
    const text = `/castsequence ${shared}, {spell:${sharedOther}}, ${single}`;
    const exported = encodeEMSExport({
      name: "Plain",
      wowPatch: fixture.patch,
      sequence: {
        versions: [{
          keyPress: `/cast ${shared}`,
          actions: [
            { type: "action", macro: text },
            { type: "action", macro: `/cast {spell:${sharedIndex}}` }
          ]
        }]
      }
    });

    const { model } = importToBuilderModel(exported) as any;
    const shown = model.sequences[0].versions[0];
    expect(shown.actions[0].macro).toBe(`/castsequence ${shared}, ${shared}, ${single}`);

    const version = exportModel(model).sequence.versions[0];
    expect(version.keyPress).toBe(`/cast ${shared}`);
    expect(version.actions[0].macro)
      .toBe(`/castsequence ${shared}, {spell:${sharedOther}}, {spell:${singleId()}}`);
    // The index id came in as a token, so it is carried and leaves as that id.
    expect(version.actions[1].macro).toBe(`/cast {spell:${sharedIndex}}`);
  });

  it("the GSE decode keeps a bare id of the shared name as a token, so the export keeps it", () => {
    for (const spellId of [sharedOther, sharedIndex]) {
      const decoded = translateSpellTokensKeepingIds(`/cast ${spellId}`, flavour);
      expect(decoded).toBe(`/cast {spell:${spellId}}`);
      expect(formatMacroForGripExport(decoded, flavour)).toBe(`/cast {spell:${spellId}}`);
      expect(formatMacroToBareSpellIds(decoded, flavour)).toBe(`/cast ${spellId}`);
    }
    // A bare id of a name with one id still shows the name, which exports as that id.
    const decodedSingle = translateSpellTokensKeepingIds(`/cast ${singleId()}`, flavour);
    expect(decodedSingle).toBe(`/cast ${single}`);
    expect(formatMacroForGripExport(decodedSingle, flavour)).toBe(`/cast {spell:${singleId()}}`);
  });

  it("the GSE decode keeps a token of the shared name as a token on a cast line, so the export keeps it", () => {
    // The export tags only /cast, /use and /castsequence lines, and GRIP-EMS
    // translates tokens only on command lines, so a token after #showtooltip
    // would reach the game as raw text. That line shows the name instead.
    for (const spellId of [sharedOther, sharedIndex]) {
      const decoded = translateSpellTokensKeepingIds(`#showtooltip {spell:${spellId}}\n/cast {spell:${spellId}}`, flavour);
      expect(decoded).toBe(`#showtooltip ${shared}\n/cast {spell:${spellId}}`);
      expect(formatMacroForGripExport(decoded, flavour)).toBe(decoded);
    }
    // A token of a name with one id still shows the name, which exports as that id.
    const decodedSingle = translateSpellTokensKeepingIds(`/cast {spell:${singleId()}}`, flavour);
    expect(decodedSingle).toBe(`/cast ${single}`);
    expect(formatMacroForGripExport(decodedSingle, flavour)).toBe(`/cast {spell:${singleId()}}`);
  });
});
