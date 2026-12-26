import { describe, expect, it, vi } from "vitest";

import { playedSteps, toSequenceStep } from "@/lib/sequence-steps";
import { encodeEMSExport } from "./emsEncoder";
import { stepsFromActions } from "./emsDecoder";
import { decodeExport } from "./exportDecode";
import { checkDecoded } from "./macroCheck";

vi.stubEnv("LAZYGRIP_AUTHOR_LOCK_SECRET", "test-secret-for-switched-off-steps");
// Read after the secret is set: the lock reads it when it is loaded.
const { convertGseToEms } = await import("./convertGse");

// A step that is switched off, or that is inside a switched-off block, does not run in
// the game. The strings are built here with the site's own encoder and go through the
// real decoders.

type Raw = Record<string, unknown>;
const FORMATS = {
  native: {
    code: (actions: Raw[]) => encodeEMSExport({ format: "GRIP-EMS", version: 5, name: "T", sequence: { versions: [{ actions }] } }, "!GRIP1!"),
    step: (macro: string, more: Raw = {}): Raw => ({ type: "action", macro, ...more }),
    loop: (children: Raw[], more: Raw = {}): Raw => ({ type: "loop", stepFunction: "Sequential", repeat: 1, children, ...more }),
    when: (yes: Raw[], no: Raw[], more: Raw = {}): Raw => ({ type: "if", variable: "Ready", children: [yes, no], ...more }),
    off: { disabled: true }
  },
  GSE: {
    code: (actions: Raw[]) => encodeEMSExport({ Sequences: { T: { MetaData: { Name: "T" }, Versions: { 1: { Actions: actions } } } } }, "!GSE3!"),
    step: (macro: string, more: Raw = {}): Raw => ({ Type: "Action", type: "macro", macro, ...more }),
    loop: (children: Raw[], more: Raw = {}): Raw => ({ Type: "Loop", StepFunction: "Sequential", Repeat: 1, ...Object.fromEntries(children.map((c, i) => [i + 1, c])), ...more }),
    when: (yes: Raw[], no: Raw[], more: Raw = {}): Raw => ({ Type: "If", Variable: "Ready", 1: yes, 2: no, ...more }),
    off: { Disabled: true }
  }
};

describe.each(["native", "GSE"] as const)("a switched-off step of a %s export", format => {
  const { code, step, loop, when, off } = FORMATS[format];
  const BAD = "/cast [nosuchcondition] Fireball";
  const check = (...actions: Raw[]) => checkDecoded(decodeExport(code(actions)));
  // The flat list, without the entries that a GSE list has for a loop and an If block.
  const flat = (...actions: Raw[]) => (decodeExport(code(actions)).sequences[0].steps as any[])
    .filter(one => one.text).map(one => [one.text, Boolean(one.disabled)]);

  it.each([
    ["the step itself", () => step(BAD, off)],
    ["a step in a switched-off loop", () => loop([step(BAD)], off)],
    ["a step in a loop in a switched-off If block", () => when([loop([step(BAD)])], [step(BAD)], off)]
  ])("gives no finding in the checker and no number: %s", (_name, block) => {
    const report = check(block(), step("/say a"), step(BAD.replace("nosuch", "other")));
    expect(report.findings.filter(one => one.rule === "condition-unknown").map(one => [one.where, one.detail])).toEqual([
      ["T, step 2", '"othercondition" is not on the list of macro conditions.']
    ]);
    expect(report.steps).toBe(2);
  });

  it("still gives a finding when it is switched on (control)", () => {
    expect(check(step(BAD)).findings.some(one => one.rule === "condition-unknown")).toBe(true);
  });

  it("stays in the flat list with its mark, and so does all that a switched-off block holds", () => {
    expect(flat(step("/say a"), step("/say b", off), loop([step("/say c"), when([step("/say d")], [step("/say e")])], off), step("/say f"))).toEqual([
      ["/say a", false], ["/say b", true], ["/say c", true], ["/say d", true], ["/say e", true], ["/say f", false]
    ]);
  });
});

describe("the checker", () => {
  const BAD = "/cast [nosuchcondition] Fireball";
  const places = (decoded: unknown) => checkDecoded(decoded).findings.filter(one => one.rule === "condition-unknown").map(one => one.where);

  it("leaves a switched-off step out of a version that has no tree", () => {
    const steps = [{ text: BAD, disabled: true }, { text: "/say a" }, { text: BAD.replace("nosuch", "other") }];
    expect(places({ sequences: [{ name: "T", versions: [{ steps }] }] })).toEqual(["T, step 2"]);
  });

  // The tree on the page gives a Repeat block a number, so the checker counts and reads it too.
  it("reads a Repeat block of a GSE export, unless it is switched off", () => {
    const repeat = { Type: "Repeat", Interval: 2, type: "macro", macro: BAD };
    const { code, step, off } = FORMATS.GSE;
    expect(places(decodeExport(code([repeat, { ...repeat, ...off }, step(BAD.replace("nosuch", "other"))])))).toEqual(["T, step 1", "T, step 2"]);
  });
});

describe("the flat list of a native tree without its switched-off steps", () => {
  const { code, step, loop, when, off } = FORMATS.native;
  const plain = (steps: any[]) => steps.map(({ text, preMarkers, postMarkers, chars }) => ({ text, preMarkers, postMarkers, chars }));

  // The lines that mark a loop or an If block must not go away with a switched-off step beside them.
  it("is the list of the same tree without the switched-off blocks", () => {
    const all = [
      step("/say a"), step("/say off", off),
      loop([step("/say off", off), step("/say b"), step("/say off", off)]),
      loop([step("/say off")], off), when([step("/say off")], [], off),
      when([step("/say off", off), step("/say c")], [step("/say d")]), step("/say off", off)
    ];
    const live = [step("/say a"), loop([step("/say b")]), when([step("/say c")], [step("/say d")])];
    expect(plain(playedSteps(stepsFromActions(all)))).toEqual(plain(stepsFromActions(live)));
  });

  it("puts the start of a loop on the first step that plays, when no step plays before it", () => {
    const steps = playedSteps(stepsFromActions([step("/say off", off), loop([step("/say off", off), step("/say b")])]));
    expect(plain(steps)).toMatchObject([{ text: "/say b", preMarkers: ["(/Loop-Sequential-Start)"], postMarkers: ["(/Loop-Sequential-End)"] }]);
  });

  it("keeps the mark in the shape that is stored, and leaves the step out of what plays", () => {
    const decoded = decodeExport(code([step("/say a"), step("/say b", off)])).sequences[0].steps as any[];
    const stored = decoded.map(toSequenceStep);
    expect(stored).toEqual([
      { index: 1, text: "/say a", char_count: 6 },
      { index: 2, text: "/say b", char_count: 6, disabled: true }
    ]);
    expect(playedSteps(stored).map(one => one.text)).toEqual(["/say a"]);
  });

  it("keeps every step of a list stored before the mark, also one stored as text (control)", () => {
    expect(playedSteps<unknown>(["/say a", { index: 2, text: "/say b", char_count: 6 }])).toHaveLength(2);
  });
});

describe("the Convert page", () => {
  it("counts the steps that play", () => {
    const { code, step, loop, off } = FORMATS.GSE;
    const report = convertGseToEms(code([step("/say a"), step("/say b", off), loop([step("/say c")], off)]));
    expect(report.sequences[0].stepCount).toBe(1);
  });
});
