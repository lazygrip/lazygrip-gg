import { describe, expect, it } from "vitest";

import { getSpellIdByName, getSpellName, translateSpellTokens } from "./spellCatalog";
import { decodeEMSExport } from "./emsDecoder";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import { importToBuilderModel } from "./gripImport";
import { buildGripFromModel } from "./gripBuilder";

// One spell name can belong to several spell ids. The decode view shows the name
// for every id the catalog knows, and the builder keeps, for each name it shows,
// the id that the import gave it. So a sequence imported and exported again
// with no change carries the same ids as before. A name the user types or
// changes gets the id from the name index when only one id has that name, and
// stays a plain name when several do, so EMS picks the spell for the character
// (plainNameExport.test.ts covers that rule on its own).
//
// The fixtures were measured against the catalogs EMS ships (retail
// 12.1.7.71423, Forever 1.60.1.71346). The first block checks them, so a catalog
// refresh that moves them turns this file red.

const RETAIL_PATCH = "12.1.7";
const FOREVER_PATCH = "1.60.1";

// Two monk ids named Blackout Kick. The index holds 205523.
const BLACKOUT_KICK = "Blackout Kick";
const BLACKOUT_KICK_LOW = 100784;
const BLACKOUT_KICK_INDEX = 205523;

// Forever Fireball has one id for each rank. 8400 is rank 5; the index holds 25306.
const FIREBALL = "Fireball";
const FIREBALL_RANK_5 = 8400;
const FIREBALL_INDEX = 25306;

// A name that two classes share: the death knight ghoul's Gnaw has 47481 and
// 91800, the hunter pet's Gnaw has 263856. The index holds 263856.
const GNAW = "Gnaw";
const GNAW_DEATH_KNIGHT = 47481;
const GNAW_INDEX = 263856;

function retailExport(): string {
  return encodeEMSExport({
    name: "Exact",
    wowPatch: RETAIL_PATCH,
    sequence: {
      versions: [{
        keyPress: `/cast {spell:${BLACKOUT_KICK_LOW}}`,
        keyRelease: `/cast {spell:${BLACKOUT_KICK_INDEX}}`,
        actions: [
          { type: "action", macro: `/cast {spell:${BLACKOUT_KICK_LOW}}` },
          { type: "action", macro: `/cast {spell:${BLACKOUT_KICK_INDEX}}` },
          {
            type: "loop",
            repeat: 2,
            children: [{ type: "action", macro: `/cast [combat] {spell:${BLACKOUT_KICK_LOW}}; {spell:${BLACKOUT_KICK_INDEX}}` }]
          },
          { type: "action", macro: `/cast ${BLACKOUT_KICK_LOW}` },
          { type: "action", macro: `/cast {spell:${GNAW_DEATH_KNIGHT}}` }
        ]
      }]
    },
    Macros: { Kick: { name: "Kick", text: `/cast {spell:${BLACKOUT_KICK_LOW}}` } }
  });
}

function foreverExport(): string {
  return encodeEMSExport({
    name: "Ranks",
    wowPatch: FOREVER_PATCH,
    sequence: {
      versions: [{
        keyPress: `/cast {spell:${FIREBALL_RANK_5}}`,
        actions: [
          { type: "action", macro: `/cast {spell:${FIREBALL_RANK_5}}` },
          { type: "action", macro: `/castsequence reset=3 {spell:${FIREBALL_RANK_5}}, {spell:${FIREBALL_INDEX}}, {spell:${FIREBALL_RANK_5}}` },
          { type: "action", macro: `/cast ${FIREBALL_RANK_5}` }
        ]
      }]
    }
  });
}

function exportModel(model: unknown): any {
  // The build page sends the model as JSON, so the carrier has to survive that.
  const sent = JSON.parse(JSON.stringify(model));
  return decodeEMSPayload(buildGripFromModel(sent).export) as any;
}

describe("fixture premise", () => {
  it("each name is carried by the ids this file says, and the index holds the one it says", () => {
    expect(getSpellName(BLACKOUT_KICK_LOW)).toBe(BLACKOUT_KICK);
    expect(getSpellName(BLACKOUT_KICK_INDEX)).toBe(BLACKOUT_KICK);
    expect(getSpellIdByName(BLACKOUT_KICK)).toBe(BLACKOUT_KICK_INDEX);
    expect(getSpellName(FIREBALL_RANK_5, "forever")).toBe(FIREBALL);
    expect(getSpellIdByName(FIREBALL, "forever")).toBe(FIREBALL_INDEX);
    expect(getSpellName(GNAW_DEATH_KNIGHT)).toBe(GNAW);
    expect(getSpellName(GNAW_INDEX)).toBe(GNAW);
    expect(getSpellIdByName(GNAW)).toBe(GNAW_INDEX);
  });
});

describe("the decode view names every catalog id", () => {
  it("both Blackout Kick ids show the name, as a token and as a bare id", () => {
    const version = (decodeEMSExport(retailExport()).sequences as any[])[0].versions[0];
    expect(version.keyPress).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(version.keyRelease).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(version.actions[0].text).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(version.actions[1].text).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(version.actions[2].children[0].text).toBe(`/cast [combat] ${BLACKOUT_KICK}; ${BLACKOUT_KICK}`);
    expect(version.actions[3].text).toBe(`/cast ${BLACKOUT_KICK}`);
  });

  it("Fireball rank 5 of a Forever export shows Fireball, as a token and as a bare id", () => {
    const version = (decodeEMSExport(foreverExport()).sequences as any[])[0].versions[0];
    expect(version.keyPress).toBe(`/cast ${FIREBALL}`);
    expect(version.actions[0].text).toBe(`/cast ${FIREBALL}`);
    expect(version.actions[1].text).toBe(`/castsequence reset=3 ${FIREBALL}, ${FIREBALL}, ${FIREBALL}`);
    expect(version.actions[2].text).toBe(`/cast ${FIREBALL}`);
  });

  it("an id that no catalog knows stays as the user wrote it", () => {
    expect(translateSpellTokens("/cast {spell:999999999}")).toBe("/cast {spell:999999999}");
    expect(translateSpellTokens("/cast 999999999")).toBe("/cast 999999999");
  });
});

describe("an unchanged import and export keeps every id", () => {
  it("the builder shows names and re-emits both Blackout Kick ids exactly", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    const shown = model.sequences[0].versions[0];
    expect(shown.keyPress).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(shown.actions[0].macro).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(shown.actions[3].macro).toBe(`/cast ${BLACKOUT_KICK}`);
    expect(model.standaloneMacros[0].macro).toBe(`/cast ${BLACKOUT_KICK}`);

    const payload = exportModel(model);
    const version = payload.sequence.versions[0];
    expect(version.keyPress).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(version.keyRelease).toBe(`/cast {spell:${BLACKOUT_KICK_INDEX}}`);
    expect(version.actions[0].macro).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(version.actions[1].macro).toBe(`/cast {spell:${BLACKOUT_KICK_INDEX}}`);
    expect(version.actions[2].children[0].macro)
      .toBe(`/cast [combat] {spell:${BLACKOUT_KICK_LOW}}; {spell:${BLACKOUT_KICK_INDEX}}`);
    expect(version.actions[3].macro).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    // The flat steps beside the actions: one per action, the loop twice.
    expect(version.steps[0]).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(version.steps[1]).toBe(`/cast {spell:${BLACKOUT_KICK_INDEX}}`);
    expect(version.steps[4]).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(payload.Macros.Kick.text).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
  });

  it("the builder re-emits Fireball rank 5 exactly, in the order each rank came", () => {
    const { model } = importToBuilderModel(foreverExport()) as any;
    expect(model.sequences[0].versions[0].actions[0].macro).toBe(`/cast ${FIREBALL}`);

    const version = exportModel(model).sequence.versions[0];
    expect(version.keyPress).toBe(`/cast {spell:${FIREBALL_RANK_5}}`);
    expect(version.actions[0].macro).toBe(`/cast {spell:${FIREBALL_RANK_5}}`);
    expect(version.actions[1].macro)
      .toBe(`/castsequence reset=3 {spell:${FIREBALL_RANK_5}}, {spell:${FIREBALL_INDEX}}, {spell:${FIREBALL_RANK_5}}`);
    expect(version.actions[2].macro).toBe(`/cast {spell:${FIREBALL_RANK_5}}`);
  });

  it("a step carries the id of a shared name even when it is the id the index holds", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    expect(model.sequences[0].versions[0].actions[1].spellIds).toEqual({ [BLACKOUT_KICK.toLowerCase()]: [BLACKOUT_KICK_INDEX] });
    expect(model.sequences[0].versions[0].actions[0].spellIds).toBeDefined();
  });

  it("a step whose spell has one id carries nothing", () => {
    const tigerPalm = getSpellIdByName("Tiger Palm") as number;
    const { model } = importToBuilderModel(encodeEMSExport({
      name: "One",
      wowPatch: RETAIL_PATCH,
      sequence: { versions: [{ keyPress: "", actions: [{ type: "action", macro: `/cast {spell:${tigerPalm}}` }] }] }
    })) as any;
    expect(model.sequences[0].versions[0].actions[0].macro).toBe("/cast Tiger Palm");
    expect(model.sequences[0].versions[0].actions[0].spellIds).toBeUndefined();
  });
});

describe("a name the user changes or types: one id is tagged, several stay plain", () => {
  it("a step whose spell the user changes takes the index id of the new spell", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    const version = model.sequences[0].versions[0];
    const tigerPalm = getSpellIdByName("Tiger Palm") as number;
    expect(tigerPalm).toBeTruthy();
    // The build page edits a step by spreading it, so its other fields stay.
    version.actions[0] = { ...version.actions[0], macro: "/cast Tiger Palm" };
    version.keyPress = "/cast Tiger Palm";

    const exported = exportModel(model).sequence.versions[0];
    expect(exported.actions[0].macro).toBe(`/cast {spell:${tigerPalm}}`);
    expect(exported.keyPress).toBe(`/cast {spell:${tigerPalm}}`);
  });

  it("a name the user types in a new step stays a plain name when two ids share it", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    model.sequences[0].versions[0].actions.push({ id: "typed", type: "action", macro: `/cast ${BLACKOUT_KICK}` });
    const exported = exportModel(model).sequence.versions[0];
    expect(exported.actions[5].macro).toBe(`/cast ${BLACKOUT_KICK}`);
  });

  it("a Forever name the user types stays a plain name when the ranks share it", () => {
    const { model } = importToBuilderModel(foreverExport()) as any;
    model.sequences[0].versions[0].actions.push({ id: "typed", type: "action", macro: `/cast ${FIREBALL}` });
    const exported = exportModel(model).sequence.versions[0];
    expect(exported.actions[3].macro).toBe(`/cast ${FIREBALL}`);
  });

  it("a carried id whose catalog name no longer matches the name falls back to the plain name", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    const action = model.sequences[0].versions[0].actions[0];
    action.spellIds = { [BLACKOUT_KICK.toLowerCase()]: [GNAW_DEATH_KNIGHT] };
    const exported = exportModel(model).sequence.versions[0];
    expect(exported.actions[0].macro).toBe(`/cast ${BLACKOUT_KICK}`);
  });
});

describe("a name that two classes share", () => {
  // Measured on the code before this change: the decode view showed Gnaw for
  // {spell:47481}, a typed Gnaw took 263856, and a builder round trip of
  // {spell:47481} re-emitted 263856, the hunter pet's id.
  it("the decode view shows the name, as before", () => {
    expect(translateSpellTokens(`/cast {spell:${GNAW_DEATH_KNIGHT}}`)).toBe(`/cast ${GNAW}`);
  });

  it("a typed name stays plain, so EMS picks the class's own spell", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    model.sequences[0].versions[0].actions.push({ id: "typed", type: "action", macro: `/cast ${GNAW}` });
    const exported = exportModel(model).sequence.versions[0];
    expect(exported.actions[5].macro).toBe(`/cast ${GNAW}`);
  });

  it("an imported id comes back as the same id, not as the other class's id", () => {
    const { model } = importToBuilderModel(retailExport()) as any;
    expect(model.sequences[0].versions[0].actions[4].macro).toBe(`/cast ${GNAW}`);
    const exported = exportModel(model).sequence.versions[0];
    expect(exported.actions[4].macro).toBe(`/cast {spell:${GNAW_DEATH_KNIGHT}}`);
  });
});
