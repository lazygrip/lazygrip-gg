import { describe, expect, it } from "vitest";

import { checkStep } from "./macroCheck";
import { keyLinesLength, macroLength } from "./macroLength";

const rules = (text: string, context = {}) => checkStep(text, context).map((f) => f.rule);

describe("checkStep", () => {
  it("says nothing about an empty box or a sound line", () => {
    expect(checkStep("  ")).toEqual([]);
    expect(checkStep("/cast Fireball", { classId: 8 })).toEqual([]);
  });

  it("uses the class and game version of the sequence", () => {
    expect(rules("/cast Death Strike", { classId: 8 })).toEqual(["spell-other-class"]);
    expect(rules("/cast Death Strike", { classId: 0 })).toEqual([]);
    expect(rules("/cast Death Strike", { wowPatch: "1.60.1" })).toEqual(["spell-not-in-list"]);
  });

  it("does not call a half-typed condition a spell", () => {
    expect(rules("/cast [mod:shi")).toEqual(["brackets-unbalanced"]);
  });

  it("counts Key Press with its line break", () => {
    const step = "/cast Fireball\n".repeat(16) + "/cast Fireball";
    const keyPress = "x".repeat(255 - macroLength(step));
    const found = checkStep(step, { classId: 8, keyPress });
    expect(found.map((f) => f.rule)).toContain("modifiers-dropped");
    expect(found.find((f) => f.rule === "modifiers-dropped")?.detail).toBe("256 characters with Key Press and Key Release added, the most that fits is 255.");
  });

  it("leaves the near-limit note to the counter", () => {
    expect(rules("/cast Fireball\n".repeat(14), { classId: 8 })).not.toContain("step-near-limit");
  });
});

describe("macroLength", () => {
  it("counts a letter outside ASCII once", () => {
    expect(macroLength("é火")).toBe(2);
  });

  it("adds nothing for an empty Key Press or Key Release", () => {
    expect(keyLinesLength("", "")).toBe(0);
    expect(keyLinesLength("abc", "")).toBe(4);
    expect(keyLinesLength("abc", "de")).toBe(7);
  });
});
