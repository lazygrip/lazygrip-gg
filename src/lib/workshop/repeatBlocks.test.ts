import { describe, expect, it } from "vitest";

import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { decodeEMSPayload } from "./emsEncoder";
import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";

// Lines that every step starts with go to Key Press. That may not take the last line of a step, because a
// version without a step converts to nothing. A Repeat block runs between the steps beside it, at the
// interval it names, wherever it stands; with no step beside it, it is a step of its own. The addon's own
// import has done the same since v2.3.6.

const repeat = (macro: string, Interval?: number) => ({ Type: "Repeat", type: "macro", macro, ...(Interval ? { Interval } : {}) });
const action = (macro: string) => ({ Type: "Action", type: "macro", macro });

function sequence(Actions: unknown[], Name = "Block") {
  return {
    MetaData: { Name, ClassID: 10, SpecID: 268, Default: 1 },
    Versions: { "1": { Actions, StepFunction: "Sequential" } }
  };
}

function convert(Sequences: Record<string, unknown>) {
  const converted = convertDecodedGseToGripExport(decodeGSEExport(encodeGSEExport({ Sequences })));
  return { converted, payload: decodeEMSPayload(converted.export) as any };
}

function versionOf(Actions: unknown[]) {
  return convert({ Block: sequence(Actions) }).payload.sequence.versions[0];
}

describe("a version made only of Repeat blocks", () => {
  it.each([
    ["one block", [repeat("/say one", 3)]],
    ["one block without an interval", [repeat("/say one")]],
    ["two blocks", [repeat("/say one", 3), repeat("/say two", 5)]],
    ["three blocks", [repeat("/say one", 3), repeat("/say two", 5), repeat("/say three", 2)]]
  ])("%s: every block is a plain step, in order", (_name, blocks) => {
    const version = versionOf(blocks);
    const texts = blocks.map(block => block.macro);
    expect(version.actions).toEqual(texts.map(macro => ({ type: "action", macro })));
    expect(version.steps).toEqual(texts);
    expect(version.keyPress).toBe("");
    expect(version.keyRelease).toBe("");
  });
});

describe("a version with a step beside its Repeat blocks", () => {
  const nodesOf = (blocks: unknown[]) => versionOf(blocks).actions.map((node: any) => [node.macro, node.interval]);

  it("keeps a Repeat block at either end as its own block, with its interval", () => {
    const blocks = [repeat("/say one", 3), action("/say two"), repeat("/say three", 5)];
    expect(nodesOf(blocks)).toEqual([["/say one", 3], ["/say two", undefined], ["/say three", 5]]);
    expect(versionOf(blocks).keyPress).toBe("");
    expect(versionOf(blocks).keyRelease).toBe("");
  });

  it("makes a Repeat block without an interval a plain step at either end, and every second step between others", () => {
    const blocks = [repeat("/say one"), action("/say two"), repeat("/say three"), action("/say four"), repeat("/say five")];
    expect(nodesOf(blocks)).toEqual([
      ["/say one", undefined], ["/say two", undefined], ["/say three", 2], ["/say four", undefined], ["/say five", undefined]
    ]);
  });

  it("keeps the interval of a Repeat block in the middle (control)", () => {
    const version = versionOf([action("/say one"), repeat("/say two", 4), action("/say three")]);
    expect(version.actions[1]).toEqual({ type: "action", macro: "/say two", interval: 4 });
  });

  it("counts a switched-off step as no step beside it", () => {
    expect(nodesOf([repeat("/say one", 3), { ...action("/say two"), Disabled: true }])).toEqual([["/say one", undefined], ["/say two", undefined]]);
  });
});

describe("lines that the blocks share", () => {
  const loop = (Actions: unknown[]) => ({ Type: "Loop", StepFunction: "Sequential", Repeat: 2, ...Actions });
  const macrosOf = (version: any) => version.actions.map((node: any) => node.macro ?? node.type);

  it("stay in the steps when nothing else would be left", () => {
    const version = versionOf([action("/say one"), action("/say one")]);
    expect(version.steps).toEqual(["/say one", "/say one"]);
    expect(version.keyPress).toBe("");
  });

  it("move to Key Press when every step starts with them and keeps text of its own (control)", () => {
    const version = versionOf([action("/startattack\n/say one"), action("/startattack\n/say two")]);
    expect(version.keyPress).toBe("/startattack");
    expect(version.steps).toEqual(["/say one", "/say two"]);
  });

  it("leave one line in each of several equal steps", () => {
    const version = versionOf([action("/startattack\n/say one"), action("/startattack\n/say one")]);
    expect(version.keyPress).toBe("/startattack");
    expect(version.steps).toEqual(["/say one", "/say one"]);
  });

  it.each([
    ["the spell that every step falls back on", ["/say big\n/say filler", "/say bigger\n/say filler", "/say biggest\n/say filler"]],
    ["a step that comes back more often than another", ["/say one", "/say one", "/say two"]],
    ["a first line that one step does not have", ["/startattack\n/say one", "/startattack\n/say two", "/say three"]]
  ])("stay where they are, so that a press tries them in the same order: %s", (_name, texts) => {
    const version = versionOf(texts.map(action));
    expect(version.keyPress).toBe("");
    expect(macrosOf(version)).toEqual(texts);
  });

  it("of a loop stay in the loop, so that the steps beside it do not get them", () => {
    const version = versionOf([loop([action("/startattack\n/say one"), action("/startattack\n/say two")]), action("/say three")]);
    expect(version.keyPress).toBe("");
    expect(macrosOf({ actions: version.actions[0].children })).toEqual(["/startattack\n/say one", "/startattack\n/say two"]);
    expect(macrosOf(version)).toEqual(["loop", "/say three"]);
  });

  it("stay in the steps beside a pause, which would send them too", () => {
    const version = versionOf([action("/say one\n/say two"), { Type: "Pause", Clicks: 3 }, action("/say one\n/say three")]);
    expect(version.keyPress).toBe("");
    expect(macrosOf(version)).toEqual(["/say one\n/say two", "pause", "/say one\n/say three"]);
  });
});

describe("a sequence that cannot be converted", () => {
  const embed = [{ Type: "Embed", Sequence: "Elsewhere" }];
  const empty = sequence(embed, "Empty");

  it("is left out of a collection with a warning, and the others convert", () => {
    const { converted, payload } = convert({ Good: sequence([action("/say one")], "Good"), Empty: empty });
    expect(Object.keys(payload.sequences)).toEqual(["Good"]);
    expect(converted.sequenceCount).toBe(1);
    expect(converted.sequenceNames).toEqual(["Good"]);
    expect(converted.warnings).toContain('Sequence "Empty" has no macro blocks that can be converted, so it was left out.');
  });

  it("stops the conversion when it is the only one (control)", () => {
    expect(() => convert({ Empty: empty })).toThrow('Sequence "Empty" has no convertible macro blocks.');
  });

  it("stops the conversion when no sequence of a collection is left (control)", () => {
    expect(() => convert({ Empty: empty, Other: sequence(embed, "Other") })).toThrow(/no convertible macro blocks/);
  });
});
