import { describe, expect, it } from "vitest";
import { playedSteps } from "@/lib/sequence-steps";
import { decodeEMSExport } from "./emsDecoder";
import { pausePresses } from "./gripPause";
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
function throughTheBuilder(source: string, place = 1) {
  const { model } = importToBuilderModel(source) as any;
  const { id: _id, ...shown } = model.sequences[0].versions[0].actions[place];
  const code = buildGripFromModel(model).export;
  return { shown, code, version: versionOf(code) };
}

/** What the addon's import makes of a Pause that waits nothing at its source (pauseClicks in its LegacyImport.lua). */
const off = { gcd: 1, disabled: true };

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
    ["zero milliseconds, which win over clicks", { MS: 0, Clicks: 3 }, { ms: 0 }],
    ["milliseconds below zero", { MS: "-5", Clicks: 3 }, { ms: -5 }],
    ["two clicks", { Clicks: 2 }, { clicks: 2 }],
    ["one click", { Clicks: 1 }, off],
    ["more than one click but less than two", { Clicks: "1.9" }, off],
    ["zero clicks", { Clicks: 0 }, off],
    ["clicks below zero", { Clicks: "-2" }, off],
    ["clicks that are no number", { Clicks: "soon" }, off],
    ["nothing", {}, off],
    ["three clicks, switched off by the author", { Clicks: 3, Disabled: true }, { clicks: 3, disabled: true }]
  ])("keeps its mark and its length through the conversion, the builder and a second import: %s", (_name, source, length) => {
    const pause = { type: "pause", legacyOrder: true, ...length };
    const converted = convert(source);
    expect(pauseOf(converted)).toEqual(pause);
    const first = throughTheBuilder(converted);
    expect(first.shown).toEqual(pause);
    expect(first.version.actions[1]).toEqual(pause);
    const second = throughTheBuilder(first.code);
    expect(second.shown).toEqual(pause);
    expect(second.version).toEqual(first.version);
  });

  it("keeps its place in a loop when it is switched off, and is no step there", () => {
    const decoded = decodeGSEExport(encodeGSEExport({ Sequences: { P: {
      MetaData: { Name: "P", ClassID: 3, SpecID: 253, Default: 1 },
      Versions: { "1": { StepFunction: "Sequential", Actions: [
        { Type: "Loop", Repeat: 2, "1": action, "2": { Type: "Pause", Clicks: 1 }, "3": { ...action, macro: "/say b" } }
      ] } }
    } } }));
    const converted = convertDecodedGseToGripExport(decoded).export;
    const { version } = throughTheBuilder(converted, 0);
    for (const { actions } of [versionOf(converted), version]) {
      expect(actions[0].children).toEqual([
        { type: "action", macro: "/say a" }, { type: "pause", legacyOrder: true, ...off }, { type: "action", macro: "/say b" }
      ]);
    }
    expect(versionOf(converted).steps.join(" ")).not.toContain("/pause");
    expect(version.steps).toEqual(["/say a", "/say b", "/say a", "/say b"]);
  });

  it.each([[{ MS: 100 }], [{ Clicks: 1 }]])("is no step beside a Repeat block when it waits nothing: %j", pause => {
    const decoded = decodeGSEExport(encodeGSEExport({ Sequences: { P: {
      MetaData: { Name: "P", ClassID: 3, SpecID: 253, Default: 1 },
      Versions: { "1": { StepFunction: "Sequential", Actions: [
        { Type: "Repeat", type: "macro", macro: "/say a", Interval: 3 }, { Type: "Pause", ...pause }
      ] } }
    } } }));
    const version = versionOf(convertDecodedGseToGripExport(decoded).export);
    expect(version.actions[0]).toEqual({ type: "action", macro: "/say a", interval: 3, legacyOrder: true });
    expect(version.steps).toEqual(["/say a"]);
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

  it.each([
    ["a time of one press", { ms: 250 }, "Pause · 250 ms", "/pause 250ms", false],
    ["zero ms", { ms: 0 }, "Pause · 0 ms", "/pause 0ms", false],
    ["part of a GCD", { gcd: 0.2 }, "Pause · 0.2 GCD", "/pause 0.2 gcd", false],
    ["a switched-off GCD", { gcd: 1, disabled: true }, "Pause · 1 GCD", "/pause 1 gcd", false],
    ["a time of two presses", { ms: 251 }, "Pause · 251 ms", "/pause 251ms", true],
    ["one click", { clicks: 1 }, "Pause · 1 clicks", "/pause 1 clicks", true]
  ])("counts as a step with the mark only when it waits: %s", (_name, length, label, text, waits) => {
    const code = native({ ...length, legacyOrder: true });
    const version = (decodeEMSExport(code) as any).sequences[0].versions[0];
    expect(version.actions[1].label).toBe(label);
    expect(version.steps.map((step: any) => step.text)).toEqual(["/say a", text]);
    const texts = waits ? ["/say a", text] : ["/say a"];
    expect(playedSteps<any>(version.steps).map(step => step.text)).toEqual(texts);
    const { shown, version: built } = throughTheBuilder(code);
    expect(shown).toEqual({ type: "pause", legacyOrder: true, ...length });
    expect(built.steps).toEqual(texts);
  });

  it("carries the mark only when it is true, as the addon does", () => {
    for (const legacyOrder of [1, "true", false]) {
      expect(throughTheBuilder(native({ ms: 750, legacyOrder })).version.actions[1]).toEqual({ type: "pause", ms: 750 });
    }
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

describe("a sequence made in the builder", () => {
  const step = (macro: string, more: object = {}) => ({ id: macro, type: "action", macro, ...more });
  const build = (actions: object[]) => versionOf(buildGripFromModel({ sequences: [
    { id: "s", name: "P", classId: 3, specId: 253, defaultVersion: 1, versions: [{ id: "v", name: "V", stepFunction: "Sequential", actions }] }
  ] } as any).export);

  it("has no mark on its pauses, and a short one waits one press", () => {
    const pauses = [{ clicks: 1 }, { ms: 100 }, { gcd: 0.1 }, { clicks: 3 }];
    const { actions, steps } = build([step("/say a"), ...pauses.map((pause, i) => ({ id: `p${i}`, type: "pause", ...pause }))]);
    expect(actions.slice(1)).toEqual(pauses.map(pause => ({ type: "pause", ...pause })));
    expect(steps).toEqual(["/say a", "/pause 1 clicks", "/pause 100ms", "/pause 0.1 gcd", "/pause 3 clicks"]);
  });

  it("leaves out of its flat steps what is switched off", () => {
    const loop = { id: "l", type: "loop", repeat: 2, disabled: true, children: [step("/say b"), { id: "p", type: "pause", clicks: 2 }] };
    const { actions, steps } = build([step("/say a"), step("/say off", { disabled: true }), loop]);
    expect(actions).toHaveLength(3);
    expect(steps).toEqual(["/say a"]);
  });
});

describe("the presses of a pause at the default click rate", () => {
  it.each([
    [{ clicks: 1 }, 1, 1], [{ clicks: 3 }, 3, 3], [{}, 1, 1], [{ clicks: 1500 }, 1500, 1000],
    [{ ms: 0 }, 1, 0], [{ ms: -5 }, 1, 0], [{ ms: 250 }, 1, 0], [{ ms: 251 }, 2, 2], [{ ms: 5000000 }, 1000, 1000],
    [{ gcd: 0 }, 1, 0], [{ gcd: 0.3 }, 1, 0], [{ gcd: 0.34 }, 2, 2], [{ gcd: 1 }, 6, 6],
    [{ clicks: 3, disabled: true }, 0, 0], [{ gcd: 1, disabled: true }, 0, 0]
  ])("of %j are %i, and with the mark %i", (pause, plain, marked) => {
    expect(pausePresses(pause)).toBe(plain);
    expect(pausePresses({ ...pause, legacyOrder: true })).toBe(marked);
  });
});

describe("the step lengths of an If", () => {
  // Then and Else join into one line only when each side is exactly one step, and a pause is one step per press.
  const joined = (pause: object, beside: any[] = []) => compiledStepLengths([{
    id: "i", type: "if", variable: "[mod:shift]",
    then: [{ id: "p", type: "pause", ...pause }, ...beside], else: [{ id: "a", type: "action", macro: "/cast A" }]
  }]).get("a")?.joined;

  it("counts no press for a pause that waits nothing", () => {
    const cast = { id: "b", type: "action", macro: "/cast B" };
    expect(joined({ ms: 250, legacyOrder: true }, [cast])).toBe(true);
    expect(joined({ gcd: 1, disabled: true, legacyOrder: true }, [cast])).toBe(true);
    expect(joined({ ms: 250 }, [cast])).toBe(false);
    const loop = { id: "l", type: "loop", repeat: 1, children: [{ id: "q", type: "pause", ms: 100, legacyOrder: true }, cast] };
    expect(joined({ gcd: 1, disabled: true }, [loop])).toBe(true);
  });

  it.each([
    [{ clicks: 1 }, true], [{ ms: 250 }, true], [{ clicks: 3 }, false], [{ ms: 251 }, false], [{ gcd: 1 }, false]
  ])("counts the presses of a pause at the default click rate: %j", (pause, one) => {
    expect(joined(pause)).toBe(one);
  });
});
