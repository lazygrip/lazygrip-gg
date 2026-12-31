import { describe, expect, it } from "vitest";

import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { compiledStepLengths } from "./compiledLength";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import { buildGripFromModel } from "./gripBuilder";
import { importToBuilderModel } from "./gripImport";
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
    expect(version.actions[1]).toEqual({ ...step("/cast [@focus] Gripping Bolt"), interval: 3, legacyOrder: true });
  });
});

/** The first version of a string after an import into the builder and an export from it, and that export. */
function throughTheBuilder(code: string) {
  const next = buildGripFromModel((importToBuilderModel(code) as any).model).export;
  return { next, actions: actionsIn(next) };
}
const actionsIn = (code: string) => (decodeEMSPayload(code) as any).sequence.versions[0].actions;
const shownIn = (code: string) => (importToBuilderModel(code) as any).model.sequences[0].versions[0].actions;

function convert(Actions: unknown[]) {
  const sequence = { MetaData: { Name: "Block", ClassID: 3, SpecID: 253, Default: 1 }, Versions: { "1": { Actions, StepFunction: "Sequential" } } };
  return convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport({ Sequences: { Block: sequence } }))).export;
}

const off = { ...action("/say off"), Disabled: true };
const loop = (StepFunction: string, ...blocks: object[]) =>
  ({ Type: "Loop", ...(StepFunction ? { StepFunction } : {}), Repeat: 3, ...Object.fromEntries(blocks.map((block, i) => [i + 1, block])) });

// isMarked of LI._MapActionToNodeInner in the addon's LegacyImport.lua says which loops get the mark.
describe("the mark of a block that keeps the order of its source", () => {
  const one = action("/say one");
  const two = action("/say two");

  it.each<[string, object, boolean]>([
    ["a ReversePriority loop", loop("ReversePriority", one, two), true],
    ["a Random loop", loop("Random", one, two), true],
    ["a Random loop in small letters", loop("random", one, two), true],
    ["a Priority loop with a step that is switched off", loop("Priority", one, off), true],
    ["a Priority loop with a Pause", loop("Priority", one, { Type: "Pause", Clicks: 3 }), true],
    ["a Priority loop with a loop in it", loop("Priority", one, loop("Sequential", two)), true],
    ["a Priority loop with an If", loop("Priority", one, { Type: "If", Variable: "= Known()", 1: [two] }), true],
    ["a Priority loop with an Embed", loop("Priority", one, { Type: "Embed", Sequence: "Other" }), true],
    ["a Priority loop of plain steps", loop("Priority", one, two), false],
    ["a Priority loop with a Repeat block, which is a step", loop("Priority", one, { ...two, Type: "Repeat" }), false],
    ["a Sequential loop", loop("Sequential", one, off), false],
    ["a loop that names no step function", loop("", one, off), false]
  ])("is given by the addon's rule: %s", (_name, block, isMarked) => {
    expect(actionsIn(convert([block, action("/say after")]))[0].legacyOrder).toBe(isMarked ? true : undefined);
  });

  it.each<[string, object, object]>([
    ["a Repeat block", { ...one, Type: "Repeat", Interval: 3 }, { ...step("/say one"), interval: 3, legacyOrder: true }],
    ["a ReversePriority loop", loop("ReversePriority", one, two), { stepFunction: "ReversePriority", legacyOrder: true, children: [step("/say one"), step("/say two")] }],
    ["a Random loop", loop("Random", one, two), { stepFunction: "Random", legacyOrder: true, children: [step("/say one"), step("/say two")] }],
    ["a Priority loop with a step that is off", loop("Priority", one, off), { stepFunction: "Priority", legacyOrder: true, children: [step("/say one"), { ...step("/say off"), disabled: true }] }],
    ["a loop without the mark (control)", loop("", one), { stepFunction: "Sequential", children: [step("/say one")] }],
    ["an Embed", { Type: "Embed", Sequence: "Other" }, { type: "embed", sequence: "Other" }]
  ])("comes through the builder and a second import: %s", (_name, block, expected) => {
    const node = "children" in expected ? { type: "loop", repeat: 3, ...expected } : expected;
    const withoutIds = (value: unknown) => JSON.parse(JSON.stringify(value, (key, item) => (key === "id" ? undefined : item)));

    const converted = convert([action("/say first"), block]);
    expect(actionsIn(converted)[1]).toEqual(node);
    expect(withoutIds(shownIn(converted)[1])).toEqual(node);
    const first = throughTheBuilder(converted);
    expect(first.actions[1]).toEqual(node);
    expect(withoutIds(shownIn(first.next)[1])).toEqual(node);
    expect(throughTheBuilder(first.next).actions[1]).toEqual(node);
  });

  it("is kept only when it is true, and on a step only beside an interval", () => {
    const native = (...actions: object[]) => encodeEMSExport({ format: "GRIP-EMS", version: 5, name: "P", sequence: {
      defaultVersion: 1, versions: [{ stepFunction: "Sequential", actions }]
    } });
    const wrong = [1, "true", false].flatMap(legacyOrder => [
      { ...step("/say a"), interval: 3, legacyOrder }, { type: "loop", stepFunction: "Random", repeat: 2, legacyOrder, children: [step("/say b")] }
    ]);
    const code = native({ ...step("/say plain"), legacyOrder: true }, ...wrong);
    expect(JSON.stringify(shownIn(code))).not.toContain("legacyOrder");

    // The builder checks what it is given too.
    const model = { sequences: [{ name: "P", versions: [{ actions: [{ ...step("/say plain"), legacyOrder: true }, ...wrong] }] }] };
    expect(JSON.stringify(actionsIn(buildGripFromModel(model as any).export))).not.toContain("legacyOrder");
  });

  it("is not on a step with Every or a loop made in the builder", () => {
    const made = [{ ...step("/say a"), interval: 2 }, { type: "loop", stepFunction: "Random", repeat: 2, children: [step("/say b")] }];
    const model = { sequences: [{ name: "P", versions: [{ actions: made }] }] };
    expect(actionsIn(buildGripFromModel(model as any).export)).toEqual(made);
  });
});

// loopRepeats and loopBlocks in the addon's LegacyImport.lua.
describe("a loop", () => {
  const blocks = { 1: action("/say one"), 2: action("/say two") };
  const sourceOf = (fields: object) => encodeGSEExport({ Sequences: { Block: {
    MetaData: { SpecID: 253 }, Versions: { "1": { Actions: [{ Type: "Loop", StepFunction: "Sequential", ...fields }, action("/say after")] } }
  } } });

  it.each<[string, object, number]>([
    ["Count alone", { Count: 3 }, 3],
    ["Count as text", { Count: "3" }, 3],
    ["Repeat beside Count", { Repeat: 2, Count: 3 }, 2],
    ["Count, where Repeat is no number", { Repeat: "often", Count: 3 }, 3],
    ["1, where neither is there", {}, 1],
    ["1, where Repeat is 0, which is a number and wins over Count", { Repeat: 0, Count: 3 }, 1],
    ["Repeat alone (control)", { Repeat: 4 }, 4]
  ])("repeats by %s, in the block and in its label", (_name, fields, repeat) => {
    const code = sourceOf({ ...fields, ...blocks });
    const [block] = (decodeGSEExport(code) as any).sequences[0].versions[0].blocks;
    expect([block.repeat, block.label]).toEqual([repeat, `Loop \u00b7 Sequential \u00b7 \u00d7${repeat}`]);
    expect(actionsIn(convertDecodedGseToGripExport(decodeGSEExport(code)).export)[0].repeat).toBe(repeat);
  });

  it("can hold its blocks in Actions", () => {
    const version = versionOf([{ Type: "Loop", StepFunction: "Sequential", Count: 2, Actions: [action("/say one"), action("/say two")] }]);
    expect(version.actions).toEqual([{ type: "loop", stepFunction: "Sequential", repeat: 2, children: [step("/say one"), step("/say two")] }]);
  });
});

describe("a Random loop in the flat step list", () => {
  const random = (fields: object) => ({ type: "loop", stepFunction: "Random", repeat: 3, children: [step("/say one"), step("/say two")], ...fields });
  const stepsOf = (...actions: object[]) =>
    (decodeEMSPayload(buildGripFromModel({ sequences: [{ name: "P", versions: [{ actions }] }] } as any).export) as any).sequence.versions[0].steps;
  const once = ["/say one", "/say two"];

  it("is one pass with the mark, and all of its repeats without it", () => {
    expect(stepsOf(random({ legacyOrder: true }))).toEqual(once);
    expect(stepsOf(random({ legacyOrder: true, stepFunction: "random" }))).toEqual(once);
    expect(stepsOf(random({}))).toEqual([...once, ...once, ...once]);
    expect(stepsOf(random({ legacyOrder: true, stepFunction: "ReversePriority" }))).toEqual([...once, ...once, ...once]);
  });

  it("is one pass when it comes from a GSE string", () => {
    const { next } = throughTheBuilder(convert([loop("Random", action("/say one"), action("/say two"))]));
    expect((decodeEMSPayload(next) as any).sequence.versions[0].steps).toEqual(once);
  });

  it("counts as one pass in the step budget", () => {
    const nested = (fields: object) => random({ repeat: 50, ...fields, children: [random({ repeat: 50, ...fields, children: [random({ repeat: 50, ...fields })] })] });
    expect(stepsOf(nested({ legacyOrder: true }))).toEqual(once);
    expect(() => stepsOf(nested({}))).toThrow("too many steps");
  });

  it("is one pass in the measured lengths as well", () => {
    const node = random({ id: "loop", legacyOrder: true, stepFunction: "random", children: [{ ...step("/cast One"), id: "one" }] });
    const other = { ...step("/cast Two"), id: "two" };
    const inIf = { id: "if", type: "if", variable: "combat", then: [node], else: [other] };
    expect(compiledStepLengths([inIf] as any).get("one")?.joined).toBe(true);
  });
});

// LI.PlainText in the addon's LegacyImport.lua.
describe("the markup of an editor in a text", () => {
  it.each([
    ["colours", "/cast |cffffffffGripping Bolt|r", "/cast Gripping Bolt"],
    ["a named colour", "/cast |cnWHITE_FONT_COLOR:Gripping Bolt|r", "/cast Gripping Bolt"],
    ["doubled bars", "/cast ||cffffffffGripping Bolt||r", "/cast Gripping Bolt"],
    ["a link", "/cast |cff71d5ff|Hspell:1|h[Gripping Bolt]|h|r", "/cast [Gripping Bolt]"],
    ["icons", "/say |T136243:0|t|A:star:16:16|aone", "/say one"],
    ["a bar for the slash of cast", "/say one\n |cast Gripping Bolt", "/say one\n /cast Gripping Bolt"],
    ["none (control)", "/say one", "/say one"]
  ])("is left out of a step and of Key Press: %s", (_name, macro, text) => {
    const Versions = { "1": { Label: "|cffffffffName|r", KeyPress: macro, Actions: [action(macro), action("/say after")] } };
    const converted = convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport({ Sequences: { Block: { MetaData: {}, Versions } } })));
    const [version] = (decodeEMSPayload(converted.export) as any).sequence.versions;
    expect(version.actions[0].macro).toBe(text);
    expect(version.keyPress.split("\n").map((line: string) => line.trim())).toEqual(text.split("\n").map(line => line.trim()));
    expect(version.name).toBe("|cffffffffName|r");
  });

  it("goes from the Lua of a condition only as far as colours", () => {
    const version = versionOf([{ Type: "If", Variable: "= |cffffffffF|r(\"|Ta|t\")", 1: [action("/say yes")] }]);
    expect(version.actions[0].variable).toBe("= F(\"|Ta|t\")");
  });
});

// LI.EmbeddedName in the addon's LegacyImport.lua: Sequence, then Spell, then the id.
describe("an Embed block", () => {
  it.each<[string, object, string]>([
    ["Sequence", { Sequence: "Other", Spell: "Older", SequenceID: 7 }, "Other"],
    ["Spell, where Sequence is blank", { Sequence: " ", Spell: "Older", SequenceID: 7 }, "Older"],
    ["SequenceID, as text", { SequenceID: 7 }, "7"]
  ])("names its sequence with %s", (_name, fields, sequence) => {
    const version = versionOf([{ Type: "Embed", ...fields }]);
    expect(version.actions).toEqual([{ type: "embed", sequence }]);
    expect(version.steps).toEqual([`/embed ${sequence}`]);
    expect(version.warnings).toEqual([]);
  });

  it("is left out with a warning when it has no name", () => {
    const version = versionOf([action("/say one"), { Type: "Embed" }]);
    expect(version.actions).toEqual([step("/say one")]);
    expect(version.warnings).toEqual(["Block \u00b7 Version 1: skipped an Embed block that names no sequence."]);
  });

  it("stays switched off when its author switched it off", () => {
    expect(versionOf([action("/say one"), { Type: "Embed", Sequence: "Other", Disabled: true }]).actions[1])
      .toEqual({ type: "embed", sequence: "Other", disabled: true });
  });
});
