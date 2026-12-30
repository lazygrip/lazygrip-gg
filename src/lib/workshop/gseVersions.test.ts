import { describe, expect, it, vi } from "vitest";

import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { decodeEMSPayload } from "./emsEncoder";
import { buildGripFromModel } from "./gripBuilder";
import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";

vi.stubEnv("LAZYGRIP_AUTHOR_LOCK_SECRET", "test-secret-for-gse-versions");
// Read after the secret is set: the lock reads it when it is loaded.
const { convertGseToEms } = await import("./convertGse");

// What a GSE string says about its versions, read the way the addon's own import reads it.

const action = (macro: string) => ({ Type: "Action", type: "macro", macro });
const loop = (StepFunction: string) => ({ Type: "Loop", Repeat: 2, StepFunction, 1: action("/say one"), 2: action("/say two") });

function sequenceOf(Versions: Record<string, unknown>, MetaData: Record<string, unknown> = {}) {
  const sequence = { MetaData: { Name: "Fields", ClassID: 3, SpecID: 253, Default: 1, ...MetaData }, Versions };
  const converted = convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport({ Sequences: { Fields: sequence } })));
  return (decodeEMSPayload(converted.export) as any).sequence;
}

const versionOf = (version: Record<string, unknown>) => sequenceOf({ "1": version }).versions[0];

describe("the step function of a version", () => {
  it.each([
    ["Sequential", "beside a Priority loop", [action("/say first"), loop("Priority")]],
    ["Sequential", "with two loops of which the first is a Priority loop", [loop("Priority"), loop("Sequential")]],
    ["Sequential", "beside a ReversePriority loop", [loop("ReversePriority"), action("/say last")]],
    ["Sequential", "beside a Random loop", [action("/say first"), loop("Random")]]
  ])("is %s %s when the version names none", (stepFunction, _name, Actions) => {
    expect(versionOf({ Actions }).stepFunction).toBe(stepFunction);
  });

  it("is the one that the version names (control)", () => {
    expect(versionOf({ StepFunction: "Priority", Actions: [action("/say one"), loop("Sequential")] }).stepFunction).toBe("Priority");
  });

  it("comes from the older field Step first, as in the addon", () => {
    expect(versionOf({ Step: "Priority", StepFunction: "Random", Actions: [action("/say one")] }).stepFunction).toBe("Priority");
  });

  it("stays with the loop that holds it", () => {
    expect(versionOf({ Actions: [action("/say first"), loop("Priority")] }).actions[1].stepFunction).toBe("Priority");
  });
});

describe("a version", () => {
  const Actions = [action("/say one")];

  it("resets on combat when the string says so", () => {
    expect(versionOf({ Actions, InbuiltVariables: { Combat: true } }).resetOnCombat).toBe(true);
    expect(versionOf({ Actions, InbuiltVariables: { Combat: false } }).resetOnCombat).toBe(false);
    expect(versionOf({ Actions }).resetOnCombat).toBe(false);
  });

  it("keeps the name its author gave it", () => {
    expect(versionOf({ Actions, Label: "Shield_Charge" }).name).toBe("Shield_Charge");
  });

  it.each(["Default", "Version", "Version 2", ""])("gets no name from the placeholder %j", Label => {
    expect(versionOf({ Actions, Label })).not.toHaveProperty("name");
  });
});

describe("the version that a kind of content plays", () => {
  const version = (text: string) => ({ Actions: [action(text)] });
  const empty = { Actions: [] };

  it("is carried over where it is not the default", () => {
    const sequence = sequenceOf({ "1": version("/say one"), "2": version("/say two") }, { Default: 1, Raid: 2, Dungeon: 1 });
    expect(sequence.defaultVersion).toBe(1);
    expect(sequence.contextOverrides).toEqual({ Raid: 2 });
  });

  it("is still the same one after a version without a step is left out", () => {
    const sequence = sequenceOf(
      { "1": empty, "2": version("/say two"), "3": version("/say three"), "4": version("/say four") },
      { Default: 4, Raid: 3, PVP: 1 }
    );
    expect(sequence.versions.map((one: any) => one.steps[0])).toEqual(["/say two", "/say three", "/say four"]);
    expect(sequence.defaultVersion).toBe(3);
    expect(sequence.contextOverrides).toEqual({ Raid: 2 });
  });

  it("adds nothing when each kind of content plays the default (control)", () => {
    expect(sequenceOf({ "1": version("/say one") }, { Raid: 1 })).not.toHaveProperty("contextOverrides");
  });
});

// LI.RepairSequence in the addon's Import/LegacyImport.lua looks at Versions, Macros and
// MacroVersions in that order, and takes the first one that holds something.
describe("the field that holds the versions", () => {
  const versions = (text: string) => ({ "1": { Actions: [action(text)] } });
  const MetaData = { Name: "Old", ClassID: 3, SpecID: 253, Default: 1 };
  const textsOf = (payload: unknown) =>
    (decodeGSEExport(encodeGSEExport(payload)).sequences as any[]).map(one => one.steps.map((step: any) => step.text));

  it.each([
    ["MacroVersions alone", { MacroVersions: versions("/say old") }, "/say old"],
    ["MacroVersions beside an empty Versions", { Versions: {}, MacroVersions: versions("/say old") }, "/say old"],
    ["MacroVersions beside an empty list in Macros", { Macros: [], MacroVersions: versions("/say old") }, "/say old"],
    ["Versions beside MacroVersions (control)", { MacroVersions: versions("/say old"), Versions: versions("/say new") }, "/say new"],
    ["Macros beside MacroVersions (control)", { MacroVersions: versions("/say old"), Macros: versions("/say new") }, "/say new"],
    ["Versions beside Macros (control)", { Macros: versions("/say old"), Versions: versions("/say new") }, "/say new"]
  ])("is read: %s", (_name, fields, text) => {
    expect(textsOf({ Sequences: { Old: { MetaData, ...fields } } })).toEqual([[text]]);
  });

  it.each([
    ["on its own", { MacroVersions: versions("/say old") }],
    ["under its name", { Old: { MacroVersions: versions("/say old") } }]
  ])("is found as MacroVersions in a sequence without MetaData, %s", (_name, payload) => {
    expect(textsOf(payload)).toEqual([["/say old"]]);
  });

  it("is carried by a conversion", () => {
    const report = convertGseToEms(encodeGSEExport({ Sequences: { Old: { MetaData, MacroVersions: versions("/say old") } } }));
    expect((decodeEMSPayload(report.export) as any).sequence.versions[0].steps).toEqual(["/say old"]);
  });

  // The older versions hold these two as lists of lines, and an empty list can arrive as {}.
  it.each([
    ["a list of lines", ["/say one", "/say two"], "/say one\n/say two"],
    ["an empty table", {}, ""],
    ["one text (control)", "/say one", "/say one"]
  ])("can hold Key Press and Key Release as %s", (_name, lines, text) => {
    const Versions = { "1": { KeyPress: lines, KeyRelease: lines, Actions: [action("/say old")] } };
    const [version] = decodeGSEExport(encodeGSEExport({ Sequences: { Old: { MetaData, Versions } } })).sequences[0].versions as any[];
    expect([version.keyPress, version.keyRelease]).toEqual([text, text]);
  });
});

// The oldest strings have no MetaData table (MV1 and MV5 in the addon's Test/test_legacy_import_archive.lua).
describe("metadata beside MacroVersions", () => {
  const contexts = ["Normal", "Raid", "Arena", "PVP", "Mythic", "MythicPlus", "Heroic", "Dungeon", "Timewalking", "Party", "Scenario"];
  const versions = { "1": { 1: "/say one" }, "2": { 1: "/say two" } };
  const fields = {
    Name: "Oldest", SpecID: 258, Author: "Someone@Realm", Help: "Press it.", Default: 2,
    ...Object.fromEntries(contexts.map(context => [context, 1]))
  };
  const oldest = { ...fields, MacroVersions: versions };
  const payloadOf = (payload: unknown) =>
    decodeEMSPayload(convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport(payload))).export) as any;
  const decode = (sequence: object) => (decodeGSEExport(encodeGSEExport(sequence)) as any).sequences[0];

  const Two = { MetaData: { Default: 1, SpecID: 253 }, Versions: { "1": { Actions: [action("/say new")] } } };
  it.each<[string, unknown]>([
    ["alone", oldest],
    ["as a pair of its name and the sequence", ["Oldest", oldest]],
    ["as a pair without a name", [false, oldest]],
    ["in a list", [oldest]],
    ["in a collection", { type: "COLLECTION", payload: { Sequences: { Oldest: oldest, Two } } }],
    ["in a collection as a pair", { type: "COLLECTION", payload: { Sequences: { Oldest: ["Oldest", oldest], Two } } }]
  ])("is read %s", (_name, source) => {
    const payload = payloadOf(source);
    if (!payload.sequences) expect(payload.name).toBe("Oldest");
    expect(payload.sequences?.Oldest ?? payload.sequence).toMatchObject({
      classID: 5, specID: 258, author: "Someone@Realm", description: "Press it.", defaultVersion: 2,
      contextOverrides: Object.fromEntries(contexts.map(context => [context, 1]))
    });
  });

  it.each([["filled", { Author: "Inside" }, "Inside"], ["empty", {}, undefined]])("gives way to a MetaData table, %s", (_name, own, author) => {
    for (const field of ["MetaData", "metaData"]) {
      const { name, metaData, defaultVersion, spec } = decode({ ...oldest, [field]: own });
      expect([name, metaData.Author, defaultVersion, spec]).toEqual(["Sequence", author, 1, ""]);
    }
  });

  it("is not read beside Versions or Macros, also when MacroVersions is there too", () => {
    for (const moved of [{ Versions: versions }, { Macros: versions }, { Versions: versions, MacroVersions: versions }]) {
      const { name, metaData, defaultVersion } = decode({ ...fields, ...moved });
      expect([name, metaData, defaultVersion]).toEqual(["Sequence", {}, 1]);
    }
  });

  it("holds no table and no name with a small first letter", () => {
    const { metaData } = decode({ ...oldest, Extra: { 1: "x" }, List: ["x"], originalAuthor: "First", _Odd: 1 });
    expect(metaData).toEqual(fields);
  });

  it("gives no spec for a SpecID from 0 to 13, which was the number of a class", () => {
    for (const SpecID of [0, 5, "5", 13]) {
      for (const one of [{ ...oldest, SpecID }, { MetaData: { SpecID, ClassID: 5 }, Versions: versions }]) {
        expect(decode(one)).toMatchObject({ spec: "", specId: null });
        expect(payloadOf(one).sequence.specID ?? null).toBeNull();
      }
    }
  });
});

describe("the description of a sequence", () => {
  it.each([["Help"], ["Notes"], ["HelpTxt"]])("comes from %s", field => {
    expect(sequenceOf({ "1": { Actions: [action("/say one")] } }, { [field]: "How to use it" }).description).toBe("How to use it");
  });
});

describe("a version built in the Workshop", () => {
  const build = (name: string) => {
    const version = { name, stepFunction: "Sequential", actions: [{ type: "action", macro: "/say one" }] };
    const built = buildGripFromModel({ sequences: [{ name: "Built", versions: [version] }] } as any);
    return (decodeEMSPayload(built.export) as any).sequence.versions[0];
  };

  it("keeps the name typed for it, and the preset one adds none", () => {
    expect(build("Mass pull").name).toBe("Mass pull");
    expect(build("Default")).not.toHaveProperty("name");
  });
});

describe("a collection", () => {
  const member = (text: string, MetaData: Record<string, unknown> = {}) =>
    ({ MetaData: { Default: 1, ...MetaData }, Versions: { "1": { Actions: [action(text)] } } });
  const convert = (Sequences: Record<string, unknown>) =>
    (decodeEMSPayload(convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport({ type: "COLLECTION", payload: { Sequences } }))).export) as any).sequences;

  it.each([
    ["the sequence itself", member("/say one")],
    ["a pair of its name and the sequence", ["One", member("/say one")]],
    ["an export string", encodeGSEExport(["One", member("/say one")])]
  ])("holds a sequence as %s", (_name, one) => {
    const sequences = convert({ One: one, Two: member("/say two") });
    expect(Object.keys(sequences)).toEqual(["One", "Two"]);
    expect(sequences.One.versions[0].steps).toEqual(["/say one"]);
  });

  it("keeps two sequences whose own data carries the same name", () => {
    expect(Object.keys(convert({ One: member("/say one", { Name: "Copy" }), Two: member("/say two", { Name: "Copy" }) }))).toEqual(["One", "Two"]);
  });

  it("is refused as encrypted when a sequence in it is", () => {
    expect(() => convert({ One: "!GSE3!+AAAA" })).toThrow("encrypted");
  });
});

describe("the string that the Convert page gives", () => {
  it("still says all of it", () => {
    const Versions = {
      "1": { Label: "Raid", InbuiltVariables: { Combat: true }, Actions: [
        { ...action("/say each time"), Type: "Repeat", Interval: 1 },
        action("/say one"),
        { ...action("/say off"), Disabled: true },
        { Type: "If", Variable: "= Known()", 1: [action("/say yes")], 2: [action("/say no")] },
        loop("Priority")
      ] },
      "2": { Label: "Dungeon", Actions: [action("/say two")] }
    };
    const sequence = { MetaData: { Name: "Whole", SpecID: 1491, TOC: 16001, Default: 1, Dungeon: 2, Notes: "How to use it" }, Versions };
    const page = (decodeEMSPayload(convertGseToEms(encodeGSEExport(["Whole", sequence])).export) as any).sequence;

    expect(page).toMatchObject({ classID: 1, defaultVersion: 1, contextOverrides: { Dungeon: 2 }, description: "How to use it" });
    expect(page.versions.map((version: any) => version.name)).toEqual(["Raid", "Dungeon"]);
    expect(page.versions[0]).toMatchObject({
      stepFunction: "Sequential",
      resetOnCombat: true,
      actions: [
        { type: "action", macro: "/say each time", interval: 1, legacyOrder: true },
        { type: "action", macro: "/say one" },
        { type: "action", macro: "/say off", disabled: true },
        { type: "if", variable: "= Known()", children: [[{ macro: "/say yes" }], [{ macro: "/say no" }]] },
        { type: "loop", stepFunction: "Priority", repeat: 2 }
      ]
    });
  });
});
