import { describe, expect, it } from "vitest";

import { checkDecoded, conditionWordsInStep, plainCastNamesInStep, spellIdsInStep, spellNamesInStep, splitStep } from "./macroCheck";
import { decodeExport } from "./exportDecode";
import { encodeEMSExport } from "./emsEncoder";

// Hand-built decode results, in the shape the decode route returns. Spell names
// were measured against the bundled catalogs: Fireball is a mage spell on both
// retail and Forever, Death Strike is a death knight spell on retail only.

// A step of exactly `length` bytes that is real macro text, since the decoder
// trims trailing spaces: /cast lines of a known spell, joined with line breaks.
function stepOfLength(length: number): string {
  const line = "/cast Fireball";
  let text = line;
  while (text.length + 1 + line.length <= length) {
    text += "\n" + line;
  }
  // Pad the last line's spell list up to the exact length with semicolons.
  while (text.length < length) {
    text += ";";
  }
  return text;
}

// One step holding the given macro text, run through the checker.
function check(text: string) {
  return checkDecoded(sequence({ steps: [text] }));
}

function sequence(opts: { classId?: number | null; keyPress?: string; keyRelease?: string; steps: string[] }) {
  return {
    meta: { exportMeta: {} },
    sequences: [
      {
        name: "Test",
        classId: opts.classId ?? null,
        versions: [
          {
            name: "Main",
            keyPress: opts.keyPress || "",
            keyRelease: opts.keyRelease || "",
            actions: opts.steps.map((text, i) => ({ index: i + 1, kind: "Action", depth: 0, label: "Step", text }))
          }
        ]
      }
    ]
  };
}

describe("spellNamesInStep", () => {
  it("takes the names off /cast and /castsequence lines, dropping conditions and the ! prefix", () => {
    expect(spellNamesInStep("/cast [@mouseover,harm] !Fireball")).toEqual(["Fireball"]);
    expect(spellNamesInStep("/castsequence reset=5 Fireball, Pyroblast")).toEqual(["Fireball", "Pyroblast"]);
    expect(spellNamesInStep("/cast Fireball; Pyroblast")).toEqual(["Fireball", "Pyroblast"]);
  });

  it("leaves /use alone, since it names items as often as spells", () => {
    expect(spellNamesInStep("/use 13\n/use Healthstone")).toEqual([]);
  });

  it("treats null in a /castsequence as the pacing step it is, not a spell", () => {
    expect(spellNamesInStep("/castsequence reset=target Vampiric Touch, null")).toEqual(["Vampiric Touch"]);
  });

  it("skips spell ids, variables and lines that are not casts", () => {
    expect(spellNamesInStep("/cast 133\n/cast ~spell~\n#showtooltip\n/startattack")).toEqual([]);
  });
});

describe("step length", () => {
  it("is an error when the step alone is over 255", () => {
    const report = checkDecoded(sequence({ steps: [stepOfLength(256)] }));
    expect(report.findings.some((f) => f.rule === "step-too-long")).toBe(true);
    expect(report.counts.error).toBe(1);
  });

  it("is fine at exactly 255, which EMS and WoW both accept", () => {
    const report = checkDecoded(sequence({ steps: [stepOfLength(255)] }));
    expect(report.findings.filter((f) => f.tier === "error" || f.tier === "warning")).toEqual([]);
  });

  it("counts characters, not bytes, the way EMS's own TextLength does", () => {
    // 130 two-byte letters are 260 bytes but 130 characters, so they fit.
    const step = "/cast " + "ü".repeat(130);
    expect(Buffer.byteLength(step)).toBeGreaterThan(255);
    const report = checkDecoded(sequence({ steps: [step] }));
    expect(report.findings.filter((f) => f.rule === "step-too-long")).toEqual([]);
    const tooMany = checkDecoded(sequence({ steps: ["/cast " + "ü".repeat(250)] }));
    expect(tooMany.findings.map((f) => f.rule)).toContain("step-too-long");
  });

  it("counts Key Press and Key Release as their length plus one each", () => {
    // 200 + (30 + 1) + (20 + 1) = 252: warns. 205 + 31 + 21 = 257: dropped.
    const kp = stepOfLength(30);
    const kr = stepOfLength(20);
    const near = checkDecoded(sequence({ keyPress: kp, keyRelease: kr, steps: [stepOfLength(200)] }));
    expect(near.findings.map((f) => f.rule)).toContain("step-near-limit");
    const over = checkDecoded(sequence({ keyPress: kp, keyRelease: kr, steps: [stepOfLength(205)] }));
    expect(over.findings.map((f) => f.rule)).toContain("modifiers-dropped");
    expect(over.findings.map((f) => f.rule)).not.toContain("step-too-long");
    // The boundary itself: 203 + 31 + 21 = 255 fits, 204 makes 256 and is dropped.
    expect(checkDecoded(sequence({ keyPress: kp, keyRelease: kr, steps: [stepOfLength(203)] })).findings.map((f) => f.rule)).not.toContain("modifiers-dropped");
    expect(checkDecoded(sequence({ keyPress: kp, keyRelease: kr, steps: [stepOfLength(204)] })).findings.map((f) => f.rule)).toContain("modifiers-dropped");
  });

  it("says nothing about a short step", () => {
    const report = checkDecoded(sequence({ steps: ["/cast Fireball"] }));
    expect(report.findings.filter((f) => f.rule.startsWith("step-") || f.rule === "modifiers-dropped")).toEqual([]);
  });
});

describe("spells", () => {
  it("warns about a spell that only other classes list", () => {
    const report = checkDecoded(sequence({ classId: 6, steps: ["/cast Fireball"] }));
    expect(report.findings.map((f) => f.rule)).toContain("spell-other-class");
  });

  it("does not warn about a spell of the sequence's own class", () => {
    const report = checkDecoded(sequence({ classId: 6, steps: ["/cast Death Strike"] }));
    expect(report.findings).toEqual([]);
  });

  it("gives only a note for a name the lists do not hold", () => {
    const report = checkDecoded(sequence({ classId: 8, steps: ["/cast Notarealspellname"] }));
    expect(report.findings.map((f) => [f.rule, f.tier])).toEqual([["spell-not-in-list", "note"]]);
  });

  it("checks against the Forever list when asked", () => {
    const retail = checkDecoded(sequence({ classId: 6, steps: ["/cast Death Strike"] }), "retail");
    const forever = checkDecoded(sequence({ classId: 6, steps: ["/cast Death Strike"] }), "forever");
    expect(retail.findings).toEqual([]);
    expect(forever.findings.map((f) => f.rule)).toContain("spell-not-in-list");
  });

  it("reports each spell name once", () => {
    const report = checkDecoded(sequence({ classId: 8, steps: ["/cast Notarealspellname", "/cast Notarealspellname"] }));
    expect(report.findings).toHaveLength(1);
  });
});

describe("through the real decoder", () => {
  it("reads plain macro lines", () => {
    const decoded = decodeExport("/cast Fireball\n/cast Pyroblast");
    const report = checkDecoded(decoded);
    expect(report.steps).toBeGreaterThan(0);
    expect(report.counts.error).toBe(0);
  });

  it("warns when pasted lines are over the limit as one macro but each line is short", () => {
    const lines = Array.from({ length: 20 }, () => "/cast Fireball").join("\n");
    const report = checkDecoded(decodeExport(lines));
    expect(report.findings.map((f) => [f.rule, f.tier])).toEqual([["plain-text-over-limit", "warning"]]);
    expect(report.findings[0].suggestion?.length).toBe(2);
  });

  it("stays quiet for pasted lines that fit as one macro", () => {
    const report = checkDecoded(decodeExport("/cast Fireball\n/cast Pyroblast"));
    expect(report.findings).toEqual([]);
  });

  it("finds an over-long plain step", () => {
    const long = "/cast Fireball" + "; Fireball".repeat(30);
    const report = checkDecoded(decodeExport(long));
    expect(report.findings.map((f) => f.rule)).toContain("step-too-long");
  });
});

describe("through a real EMS string", () => {
  function emsString(wowPatch: string, macros: string[], keyPress = "") {
    return encodeEMSExport({
      name: "Check",
      wowPatch,
      sequence: { versions: [{ keyPress, actions: macros.map((macro) => ({ type: "action", macro })) }] }
    });
  }

  it("finds an over-long step and a key press that pushes a step over", () => {
    const long = stepOfLength(260);
    const near = stepOfLength(240);
    const report = checkDecoded(decodeExport(emsString("12.1.7", [long, near, "/cast Fireball"], "/cast Fireball")));
    const rules = report.findings.map((f) => f.rule);
    expect(rules).toContain("step-too-long");
    expect(rules).toContain("modifiers-dropped");
    expect(report.flavour).toBe("retail");
  });

  it("reads the game version off the string, so a Forever string is checked against Forever", () => {
    const report = checkDecoded(decodeExport(emsString("1.60.1", ["/cast Notarealspellname"])), "retail");
    expect(report.flavour).toBe("forever");
  });
});

describe("conditions", () => {
  it("reads the condition words off a line, leaving targets and variables out", () => {
    expect(conditionWordsInStep("/cast [mod:shift,@focus,nocombat] Fireball")).toEqual(["mod", "nocombat"]);
    expect(conditionWordsInStep("/cast [target=player,help][harm] Fireball")).toEqual(["help", "harm"]);
    expect(conditionWordsInStep("/cast [~cond~] Fireball")).toEqual([]);
    expect(conditionWordsInStep("/stopmacro [channeling:Fireball]")).toEqual(["channeling"]);
  });

  it("ignores brackets on lines that are not conditions", () => {
    expect(conditionWordsInStep('/run print("[buff]")')).toEqual([]);
    expect(conditionWordsInStep("#showtooltip [buff] Fireball")).toEqual([]);
  });

  it("accepts real conditions, with or without the no prefix", () => {
    const steps = ["/cast [mod:shift,@focus,nocombat,exists,nodead] Fireball", "/cast [form:1][nostealth,spec:1/2] Fireball"];
    expect(checkDecoded(sequence({ classId: 8, steps })).findings).toEqual([]);
  });

  it("warns about the classic buff check, including its no form", () => {
    const report = checkDecoded(sequence({ classId: 8, steps: ["/cast [buff:Hot Streak] Pyroblast", "/cast [nobuff:Hot Streak] Fireball"] }));
    expect(report.findings.map((f) => [f.rule, f.tier])).toEqual([
      ["condition-not-a-conditional", "warning"],
      ["condition-not-a-conditional", "warning"]
    ]);
  });

  it("says the talent conditional was removed", () => {
    const report = checkDecoded(sequence({ classId: 8, steps: ["/cast [talent:1/1] Fireball"] }));
    expect(report.findings.map((f) => f.rule)).toEqual(["condition-removed"]);
  });

  it("gives only a note for a word it has never seen", () => {
    const report = checkDecoded(sequence({ classId: 8, steps: ["/cast [fooble] Fireball"] }));
    expect(report.findings.map((f) => [f.rule, f.tier])).toEqual([["condition-unknown", "note"]]);
  });

  it("reports each condition word once", () => {
    const report = checkDecoded(sequence({ classId: 8, steps: ["/cast [buff:A] Fireball", "/cast [buff:B] Fireball"] }));
    expect(report.findings).toHaveLength(1);
  });
});

describe("spell ids where a name belongs", () => {
  it("finds a bare spell ID after /cast, /castsequence and /castrandom", () => {
    expect(spellIdsInStep("/cast [nochanneling] 1250273")).toEqual(["1250273"]);
    expect(spellIdsInStep("/castsequence reset=combat 264178, Shadow Bolt, 1251778")).toEqual(["264178", "1251778"]);
    expect(spellIdsInStep("/castrandom 12345; 67890")).toEqual(["12345", "67890"]);
    expect(spellIdsInStep("/cast !1250273")).toEqual(["1250273"]);
  });

  it("leaves alone an ID inside a condition, a trinket slot, a bag slot and a plain name", () => {
    expect(spellIdsInStep("/cast [known:1250273] Demonbolt")).toEqual([]);
    expect(spellIdsInStep("/cast 13")).toEqual([]);
    expect(spellIdsInStep("/cast 0 1")).toEqual([]);
    expect(spellIdsInStep("/cast Demonbolt")).toEqual([]);
    expect(spellIdsInStep("/use 1250273")).toEqual([]);
  });

  it("reports one warning per version with the count and a quoted line", () => {
    const report = check("/cast [nochanneling] 1250273\n/cast [nochanneling] 264178\n/cast [nochanneling] 1250273\n/cast Shadow Bolt");
    const found = report.findings.filter((f) => f.rule === "cast-spell-id");
    expect(found).toHaveLength(1);
    expect(found[0].tier).toBe("warning");
    expect(found[0].detail).toContain("2 spells are written as a number");
    expect(found[0].quote).toBe("/cast [nochanneling] 1250273");
    expect(report.counts.warning).toBeGreaterThanOrEqual(1);
  });

  it("stays silent when every spell is a name", () => {
    expect(check("/cast Demonbolt\n/cast [known:1250273] Shadow Bolt").findings.filter((f) => f.rule === "cast-spell-id")).toHaveLength(0);
  });
});

describe("line-level syntax checks", () => {
  const rulesOf = (text: string) => check(text).findings.map((f) => f.rule);

  it("flags commands EMS lists as blocked in combat, hard ones as warnings and partial ones as notes", () => {
    const hard = check("/cast Fireball\n/equipset Raid\n/changeactionbar 2");
    const found = hard.findings.find((f) => f.rule === "combat-blocked-hard");
    expect(found?.tier).toBe("warning");
    expect(found?.detail).toBe("/equipset, /changeactionbar are blocked in combat.");
    const soft = check("/focus [@mouseover]").findings.find((f) => f.rule === "combat-blocked-partial");
    expect(soft?.tier).toBe("note");
    expect(rulesOf("/cast Fireball\n/startattack")).not.toContain("combat-blocked-hard");
  });

  it("flags a condition together with its own no version, and harm with help", () => {
    expect(rulesOf("/cast [combat,nocombat] Fireball")).toContain("condition-contradiction");
    expect(rulesOf("/cast [mod:shift,nomod] Fireball")).toContain("condition-contradiction");
    expect(rulesOf("/cast [harm,help] Fireball")).toContain("condition-contradiction");
    expect(rulesOf("/cast [form:1,noform:1] Fireball")).toContain("condition-contradiction");
  });

  it("leaves alone conditions that only look alike", () => {
    expect(rulesOf("/cast [combat][nocombat] Fireball")).not.toContain("condition-contradiction");
    expect(rulesOf("/cast [mod:shift,nomod:ctrl] Fireball")).not.toContain("condition-contradiction");
    expect(rulesOf("/cast [harm,nodead,@focus] Fireball")).not.toContain("condition-contradiction");
    expect(rulesOf("/cast [] Fireball")).not.toContain("condition-contradiction");
  });

  it("flags brackets that do not pair up, on lines that take conditions only", () => {
    expect(rulesOf("/cast [mod:shift Fireball")).toContain("brackets-unbalanced");
    expect(rulesOf("/cast mod:shift] Fireball")).toContain("brackets-unbalanced");
    expect(rulesOf("/cast [mod:shift] Fireball")).not.toContain("brackets-unbalanced");
    expect(rulesOf("/run local t = {}; t[1] = 2")).not.toContain("brackets-unbalanced");
  });

  it("does not call a half-typed condition a spell", () => {
    expect(rulesOf("/cast [mod:shift Fireball")).toContain("brackets-unbalanced");
    expect(rulesOf("/cast [mod:shift Fireball")).not.toContain("spell-not-in-list");
    expect(rulesOf("/cast [mod:shift")).not.toContain("spell-not-in-list");
    expect(rulesOf("/cast [mod:shift] Fireball; [mod:ctrl Fireball")).not.toContain("spell-not-in-list");
    expect(spellNamesInStep("/cast [mod:shift] Fireball; [mod:ctrl Frostbolt")).toEqual(["Fireball"]);
  });

  it("checks the reset option of /castsequence against the wiki's list", () => {
    for (const ok of ["reset=5", "reset=combat/5", "reset=target/combat", "reset=alt/shift/ctrl", "reset=2.5"]) {
      expect(rulesOf(`/castsequence ${ok} Fireball, Ice Lance`)).not.toContain("castsequence-reset-unknown");
    }
    expect(rulesOf("/castsequence reset=banana Fireball, Ice Lance")).toContain("castsequence-reset-unknown");
    expect(rulesOf("/castsequence reset=combat/bannana Fireball, Ice Lance")).toContain("castsequence-reset-unknown");
  });

  it("groups each kind once per version", () => {
    const text = Array(5).fill("/cast [combat,nocombat] Fireball").join("\n");
    expect(check(text).findings.filter((f) => f.rule === "condition-contradiction")).toHaveLength(1);
  });
});

describe("quote", () => {
  it("carries the macro line a finding is about, shortened to one line", () => {
    const report = check("/cast Fireball\n/cast [buff:Metamorphosis] Fel Rush");
    const cond = report.findings.find((f) => f.rule === "condition-not-a-conditional");
    expect(cond?.quote).toBe("/cast [buff:Metamorphosis] Fel Rush");
  });

  it("quotes the start of a step that is too long and cuts the quote at 70 characters", () => {
    const report = check("/cast " + "Fireball; ".repeat(40).trim());
    const long = report.findings.find((f) => f.rule === "step-too-long");
    expect(long).toBeDefined();
    expect(long?.quote?.length).toBeLessThanOrEqual(70);
    expect(long?.quote?.endsWith("...")).toBe(true);
  });
});

describe("grouping", () => {
  it("gives one finding per version for steps near the limit, not one per step", () => {
    const steps = [stepOfLength(210), stepOfLength(220), stepOfLength(230)];
    const report = checkDecoded(sequence({ steps }));
    expect(report.findings.map((f) => f.rule)).toEqual(["step-near-limit"]);
    expect(report.findings[0].detail).toContain("3 steps");
  });

  it("gives one finding per version for steps that lose Key Press and Key Release", () => {
    const steps = [stepOfLength(100), stepOfLength(110)];
    const report = checkDecoded(sequence({ keyPress: stepOfLength(160), keyRelease: "", steps }));
    expect(report.findings.map((f) => f.rule)).toEqual(["modifiers-dropped"]);
    expect(report.findings[0].detail).toContain("2 steps (1, 2)");
  });
});

describe("splitStep", () => {
  const line = "/cast [mod:shift,@focus] Fireball";

  it("declines to split a line whose parts are separate slash commands instead of doubling the command", () => {
    const line = Array(14).fill("/cast [@focus] Fireball").join(";");
    expect(splitStep(line, 255)).toBeNull();
  });

  it("packs whole lines into pieces that fit, and keeps every line in order", () => {
    const text = Array.from({ length: 12 }, () => line).join("\n");
    const pieces = splitStep(text, 254);
    expect(pieces).not.toBeNull();
    expect(pieces!.length).toBe(2);
    expect(pieces!.every((p) => Buffer.byteLength(p, "utf8") <= 254)).toBe(true);
    expect(pieces!.join("\n").split("\n")).toEqual(text.split("\n"));
  });

  it("cuts one long line at its semicolons and repeats the command", () => {
    const text = "/cast " + Array.from({ length: 10 }, (_, i) => `[mod:shift,@party${i + 1}] Fireball`).join("; ");
    const pieces = splitStep(text, 120);
    expect(pieces).not.toBeNull();
    expect(pieces!.every((p) => p.startsWith("/cast ") && Buffer.byteLength(p, "utf8") <= 120)).toBe(true);
    // Every alternative is still there, in the same order.
    const rejoined = pieces!.map((p) => p.replace(/^\/cast /, "")).join("; ");
    expect(rejoined).toBe(text.replace(/^\/cast /, ""));
  });

  it("will not cut a /castsequence or a line with no semicolons", () => {
    expect(splitStep("/castsequence " + "Fireball, ".repeat(40) + "Pyroblast", 100)).toBeNull();
    expect(splitStep("/run " + "x".repeat(300), 254)).toBeNull();
  });

  it("returns null for a step that already fits", () => {
    expect(splitStep(line, 254)).toBeNull();
  });

  it("puts the suggestion on an over-long step finding", () => {
    const text = Array.from({ length: 12 }, () => line).join("\n");
    const report = checkDecoded(sequence({ steps: [text] }));
    const f = report.findings.find((x) => x.rule === "step-too-long");
    expect(f?.suggestion?.length).toBe(2);
  });

  it("leaves room for Key Press and Key Release in the pieces", () => {
    const text = Array.from({ length: 12 }, () => line).join("\n");
    const kp = "/cast Fireball".padEnd(14, " ") + ";".repeat(0);
    const report = checkDecoded(sequence({ keyPress: kp, steps: [text] }));
    const f = report.findings.find((x) => x.rule === "step-too-long");
    for (const p of f!.suggestion!) {
      expect(Buffer.byteLength(p, "utf8") + Buffer.byteLength(kp, "utf8") + 1).toBeLessThanOrEqual(255);
    }
  });
});

describe("two different spells on plain /cast lines", () => {
  it("finds the distinct spell names on plain /cast lines", () => {
    expect(plainCastNamesInStep("/cast Claw\n/cast Rake")).toEqual(["Claw", "Rake"]);
    expect(plainCastNamesInStep("/cast !Ice Barrier\n/cast ice barrier")).toEqual(["Ice Barrier"]);
  });

  it("leaves out conditioned lines, alternatives, numbers, sequences and other commands", () => {
    expect(plainCastNamesInStep("/cast [mod:shift] Revenge\n/cast Shield Slam")).toEqual(["Shield Slam"]);
    expect(plainCastNamesInStep("/cast Claw; Rake")).toEqual([]);
    expect(plainCastNamesInStep("/cast 13\n/cast !205")).toEqual([]);
    expect(plainCastNamesInStep("/castsequence Claw, Rake\n/use Healthstone")).toEqual([]);
  });

  it("reports one note per version with the count and a quoted line", () => {
    const report = checkDecoded(sequence({ steps: ["/cast Fireball\n/cast Pyroblast", "/cast Fireball", "/cast Fireball\n/cast Scorch"] }));
    const found = report.findings.filter((f) => f.rule === "two-spells-one-step");
    expect(found).toHaveLength(1);
    expect(found[0].tier).toBe("note");
    expect(found[0].detail).toContain("2 steps have two or more different spells");
    expect(found[0].detail).toContain("Fireball and Pyroblast");
    expect(found[0].quote).toBe("/cast Fireball");
  });

  it("stays silent for one spell, a repeated spell and conditioned fallbacks", () => {
    const rules = (text: string) => check(text).findings.map((f) => f.rule);
    expect(rules("/cast Fireball")).not.toContain("two-spells-one-step");
    expect(rules("/cast Fireball\n/cast fireball")).not.toContain("two-spells-one-step");
    expect(rules("/cast [mod:shift] Fireball\n/cast Scorch")).not.toContain("two-spells-one-step");
  });

  it("states the game stops at the first global cooldown spell and does not call it a fallback", () => {
    const found = check("/cast Fireball\n/cast Scorch").findings.find((f) => f.rule === "two-spells-one-step");
    expect(found?.why).toContain("stops a step at its first spell");
    expect(found?.why).not.toContain("fallback");
    expect(found?.tested).toContain("untested here");
  });

  it("says what was and was not tested in game", () => {
    const found = check("/cast Fireball\n/cast Scorch").findings.find((f) => f.rule === "two-spells-one-step");
    expect(found?.tested).toContain("WoW Forever");
    expect(found?.tested).toContain("Retail has not been tested");
  });
});

describe("the rules file", () => {
  it("names each rule once, because a repeated key silently keeps only the last one", async () => {
    const { readFileSync } = await import("fs");
    const raw = readFileSync("src/data/macro-check-rules.json", "utf8");
    const ids = [...raw.matchAll(/^ {4}"([a-z0-9-]+)": \{$/gm)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(10);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
