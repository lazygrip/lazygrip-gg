import { describe, expect, it } from "vitest";
import { decodeEMSExport } from "./emsDecoder";
import { buildGripFromModel } from "./gripBuilder";
import { importToBuilderModel } from "./gripImport";
import { convertDecodedGseToGripExport } from "./absoluteUnitOfANonIssue";
import { compiledStepLengths } from "./compiledLength";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import { decodeGSEExport, encodeGSEExport } from "./gseDecoder";

// A Pause of the addon waits its gcd, its ms or its clicks, in that order (pausePresses in its ActionCompiler.lua).

const action = { Type: "Action", type: "macro", macro: "/say a" };
const decodeSource = (pause: object) => decodeGSEExport(encodeGSEExport({ Sequences: { P: {
  MetaData: { Name: "P", ClassID: 3, SpecID: 253, Default: 1 },
  Versions: { "1": { Actions: [action, { Type: "Pause", ...pause }], StepFunction: "Sequential" } }
} } }));
const convert = (pause: object) => convertDecodedGseToGripExport(decodeSource(pause)).export;
const native = (pause: object) => encodeEMSExport({ format: "GRIP-EMS", version: 5, name: "P", sequence: {
  defaultVersion: 1, versions: [{ stepFunction: "Sequential", actions: [{ type: "action", macro: "/say a" }, { type: "pause", ...pause }] }]
} });
const versionOf = (code: string) => (decodeEMSPayload(code) as any).sequence.versions[0];
const pauseOf = (code: string) => versionOf(code).actions[1];

/** What the builder shows for the pause in a string, and what its next export holds. */
function throughTheBuilder(code: string) {
  const { model } = importToBuilderModel(code) as any;
  const { id: _id, ...shown } = model.sequences[0].versions[0].actions[1];
  return { shown, version: versionOf(buildGripFromModel(model).export) };
}

describe("a pause in a source string", () => {
  it.each([
    ["GCD", { MS: "GCD" }, { gcd: 1 }],
    ["~~GCD~~", { MS: "~~GCD~~" }, { gcd: 1 }],
    ["a GCD and clicks", { MS: "GCD", Clicks: 4 }, { gcd: 1 }],
    ["milliseconds", { MS: 1500 }, { ms: 1500 }],
    ["milliseconds as text", { MS: "750" }, { ms: 750 }],
    ["milliseconds and clicks", { MS: 1000, Clicks: 9 }, { ms: 1000 }],
    ["a time that is no number, 1000 ms in the addon", { MS: "soon", Clicks: 9 }, { ms: 1000 }],
    ["clicks", { Clicks: 3 }, { clicks: 3 }],
    ["clicks as text", { Clicks: "3" }, { clicks: 3 }],
    ["clicks beside an empty time", { MS: " ", Clicks: 3 }, { clicks: 3 }],
    ["zero milliseconds, which win over clicks", { MS: 0, Clicks: 3 }, { clicks: 1 }],
    ["milliseconds below zero", { MS: "-5", Clicks: 3 }, { clicks: 1 }],
    ["zero clicks", { Clicks: 0 }, { clicks: 1 }],
    ["clicks below zero", { Clicks: "-2" }, { clicks: 1 }],
    ["nothing", {}, { clicks: 1 }]
  ])("keeps its length through the conversion, the builder and the export: %s", (_name, source, length) => {
    const converted = convert(source);
    expect(pauseOf(converted)).toEqual({ type: "pause", ...length });
    const { shown, version } = throughTheBuilder(converted);
    expect(shown).toEqual({ type: "pause", ...length });
    expect(version.actions[1]).toEqual({ type: "pause", ...length });
  });

  it("names a GCD in both spellings", () => {
    for (const MS of ["GCD", "~~GCD~~"]) {
      expect((decodeSource({ MS }) as any).sequences[0].versions[0].blocks[1].label).toBe("Pause · GCD");
    }
  });
});

describe("a pause in an EMS string", () => {
  it.each([
    ["a time in ms", { ms: 750 }, { ms: 750 }, "Pause · 750 ms", "/pause 750ms"],
    ["two GCDs", { gcd: 2 }, { gcd: 2 }, "Pause · 2 GCD", "/pause 2 gcd"],
    ["part of a GCD", { gcd: "1.5" }, { gcd: 1.5 }, "Pause · 1.5 GCD", "/pause 1.5 gcd"],
    ["clicks", { clicks: 3 }, { clicks: 3 }, "Pause · 3 clicks", "/pause 3 clicks"],
    ["a time as text", { ms: "750" }, { ms: 750 }, "Pause · 750 ms", "/pause 750ms"],
    ["a time beside clicks", { ms: 750, clicks: 3 }, { ms: 750 }, "Pause · 750 ms", "/pause 750ms"],
    ["a GCD beside a time", { gcd: 1, ms: 750 }, { gcd: 1 }, "Pause · 1 GCD", "/pause 1 gcd"],
    ["zero ms", { ms: 0, clicks: 3 }, { clicks: 1 }, "Pause · 1 clicks", "/pause 1 clicks"],
    ["a GCD below zero", { gcd: "-1" }, { clicks: 1 }, "Pause · 1 clicks", "/pause 1 clicks"],
    ["a time past 32 bits", { ms: "5000000000" }, { ms: 5000000000 }, "Pause · 5000000000 ms", "/pause 5000000000ms"]
  ])("keeps %s", (_name, source, length, label, step) => {
    const code = native(source);
    expect((decodeEMSExport(code) as any).sequences[0].versions[0].actions[1].label).toBe(label);
    const { shown, version } = throughTheBuilder(code);
    expect(shown).toEqual({ type: "pause", ...length });
    expect(version.actions[1]).toEqual({ type: "pause", ...length });
    expect(version.steps[1]).toBe(step);
  });

  it("is read from flat steps when a string has no blocks", () => {
    const code = encodeEMSExport({ format: "GRIP-EMS", version: 5, name: "P", sequence: { defaultVersion: 1, versions: [
      { stepFunction: "Sequential", steps: ["/say a", "/pause 750ms", "/pause 1.5 gcd", "/pause 3 clicks"] }
    ] } });
    const [, ...pauses] = (importToBuilderModel(code) as any).model.sequences[0].versions[0].actions;
    expect(pauses.map(({ id: _id, ...pause }: any) => pause))
      .toEqual([{ type: "pause", ms: 750 }, { type: "pause", gcd: 1.5 }, { type: "pause", clicks: 3 }]);
  });
});

describe("the step lengths of an If", () => {
  // Then and Else join into one line only when each side is exactly one step, and a pause is one step per press.
  const joined = (pause: object) => compiledStepLengths([{
    id: "i", type: "if", variable: "[mod:shift]",
    then: [{ id: "p", type: "pause", ...pause }], else: [{ id: "a", type: "action", macro: "/cast A" }]
  }]).get("a")?.joined;

  it.each([
    [{ clicks: 1 }, true], [{ ms: 250 }, true], [{ clicks: 3 }, false], [{ ms: 251 }, false], [{ gcd: 1 }, false]
  ])("counts the presses of a pause at the default click rate: %j", (pause, one) => {
    expect(joined(pause)).toBe(one);
  });
});
