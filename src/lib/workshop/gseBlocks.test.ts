import { describe, expect, it } from "vitest";

import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { decodeEMSPayload } from "./emsEncoder";
import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";

// What the blocks of a GSE string turn into. The shapes are those that GSE 3 writes and those that older strings hold,
// read the way the addon's own import reads them. The spell, item and toy names are made up, so no catalog answers.

const action = (macro: string) => ({ Type: "Action", type: "macro", macro });

function versionOf(Actions: unknown[]) {
  const sequence = {
    MetaData: { Name: "Block", ClassID: 3, SpecID: 253, Default: 1 },
    Versions: { "1": { Actions, StepFunction: "Sequential" } }
  };
  const converted = convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport({ Sequences: { Block: sequence } })));
  return { ...(decodeEMSPayload(converted.export) as any).sequence.versions[0], warnings: converted.warnings };
}

const step = (macro: string) => ({ type: "action", macro });

describe("an If block", () => {
  it.each([
    ["a list of blocks for each branch", { 1: [action("/say yes"), action("/say yes too")], 2: [action("/say no")] }, [step("/say yes"), step("/say yes too")]],
    ["one block for each branch", { 1: action("/say yes"), 2: action("/say no") }, [step("/say yes")]],
    ["the older Actions and ElseActions", { Actions: [action("/say yes")], ElseActions: [action("/say no")] }, [step("/say yes")]]
  ])("keeps the two branches apart: %s", (_name, branches, whenTrue) => {
    const version = versionOf([{ Type: "If", Variable: "= Known()", ...branches }, action("/say after")]);
    expect(version.actions).toEqual([{ type: "if", variable: "= Known()", children: [whenTrue, [step("/say no")]] }, step("/say after")]);
    expect(version.warnings).toEqual([]);
  });

  it("converts when only its false branch holds a block", () => {
    const version = versionOf([{ Type: "If", Variable: "= Known()", 1: [], 2: [action("/say no")] }, action("/say after")]);
    expect(version.actions[0].children).toEqual([[], [step("/say no")]]);
  });

  it("is left out with a warning when both branches are empty (control)", () => {
    const version = versionOf([{ Type: "If", Variable: "= Known()", 1: [], 2: [] }, action("/say after")]);
    expect(version.actions).toEqual([step("/say after")]);
    expect(version.warnings).toEqual(["Block \u00b7 Version 1: skipped empty If block."]);
  });

  it("gives Key Press only what the steps of both branches start with", () => {
    const branches = (no: string) => ({ Type: "If", Variable: "= Known()", 1: [action("/startattack\n/say yes")], 2: [action(no)] });
    expect(versionOf([branches("/startattack\n/say no"), action("/startattack\n/say after")]).keyPress).toBe("/startattack");
    expect(versionOf([branches("/say no"), action("/startattack\n/say after")]).keyPress).toBe("");
  });
});

describe("a block its author switched off", () => {
  const off = (block: object) => ({ ...block, Disabled: true });

  it("stays switched off, and the flat steps leave it out", () => {
    const version = versionOf([off(action("/say off")), action("/say on")]);
    expect(version.actions).toEqual([{ ...step("/say off"), disabled: true }, step("/say on")]);
    expect(version.steps).toEqual(["/say on"]);
  });

  it("stays switched off as a whole loop, and as one step inside a loop", () => {
    const loop = { Type: "Loop", StepFunction: "Sequential", Repeat: 2, 1: action("/say in"), 2: off(action("/say off")) };
    const version = versionOf([off(loop), loop, action("/say after")]);
    expect(version.actions[0].disabled).toBe(true);
    expect(version.actions[1].disabled).toBeUndefined();
    expect(version.actions[1].children).toEqual([step("/say in"), { ...step("/say off"), disabled: true }]);
    expect(version.steps.join(" ")).not.toContain("/say off");
  });
});

describe("a block that names what it does", () => {
  it.each([
    ["a spell on a unit", { type: "spell", spell: "Gripping Bolt", unit: "focus" }, "/cast [@focus] Gripping Bolt"],
    ["a spell on no unit (control)", { type: "spell", spell: "Gripping Bolt" }, "/cast Gripping Bolt"],
    ["a spell in the older capital field", { type: "spell", Spell: "Gripping Bolt" }, "/cast Gripping Bolt"],
    ["a spell with the text of an older macro still in it", { type: "spell", spell: "Gripping Bolt", macro: "/say old" }, "/cast Gripping Bolt"],
    ["an item on a unit", { type: "item", item: "Gripping Bandage", unit: "player" }, "/use [@player] Gripping Bandage"],
    ["a toy", { type: "toy", toy: "Gripping Toy" }, "/use Gripping Toy"],
    ["a slot of the pet bar", { type: "pet", action: 4 }, "/click PetActionButton4"],
    ["a spell of the pet", { type: "pet", action: "Gripping Bite", unit: "pettarget" }, "/cast [@pettarget] Gripping Bite"]
  ])("becomes one macro line: %s", (_name, block, macro) => {
    expect(versionOf([{ Type: "Action", ...block }, action("/say after")]).actions[0]).toEqual(step(macro));
  });

  it("does so in a Repeat block too", () => {
    const version = versionOf([action("/say one"), { Type: "Repeat", type: "spell", spell: "Gripping Bolt", unit: "focus", Interval: 3 }, action("/say two")]);
    expect(version.actions[1]).toEqual({ ...step("/cast [@focus] Gripping Bolt"), interval: 3 });
  });
});
