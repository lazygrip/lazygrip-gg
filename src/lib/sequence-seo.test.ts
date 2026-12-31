// src/lib/sequence-seo.test.ts
//
// The search-facing wording of a sequence page. Every example the task names
// is pinned here word for word.

import { describe, expect, it } from "vitest";
import type { Sequence } from "@/types";
import {
  sequenceLead,
  sequenceSeoTitle,
  sequenceTagline,
  sequenceVersionLabel,
  type SequenceSeoFields,
} from "./sequence-seo";

const seq = (over: Partial<SequenceSeoFields> = {}): SequenceSeoFields => ({
  title: "mfdoom affliction warlock",
  class_name: "Warlock",
  spec_name: "Affliction",
  patch_version: "12.1.5",
  game_version: "retail",
  ...over,
});

describe("sequenceLead", () => {
  it("joins spec and class with one space", () => {
    expect(sequenceLead(seq())).toBe("Affliction Warlock");
  });
  it("is the class alone when spec_name is null", () => {
    expect(sequenceLead(seq({ spec_name: null }))).toBe("Warlock");
  });
  it("is the class alone when spec_name is an empty string", () => {
    expect(sequenceLead(seq({ spec_name: "" }))).toBe("Warlock");
  });
});

describe("sequenceVersionLabel", () => {
  it("is the patch version on retail", () => {
    expect(sequenceVersionLabel(seq())).toBe("12.1.5");
  });
  it("is WoW Forever on forever, even with a patch version set", () => {
    expect(sequenceVersionLabel(seq({ game_version: "forever", patch_version: "1.15.2" }))).toBe("WoW Forever");
  });
  it("is null with neither", () => {
    expect(sequenceVersionLabel(seq({ patch_version: null }))).toBeNull();
  });
});

describe("sequenceSeoTitle", () => {
  it("builds the spec, class, version and author title", () => {
    expect(sequenceSeoTitle(seq({ title: "mfdoom for keys" }))).toBe(
      "Affliction Warlock one-button macro, 12.1.5: mfdoom for keys",
    );
  });
  it("drops the spec and the version when there are none", () => {
    expect(sequenceSeoTitle(seq({ spec_name: null, patch_version: null, title: "my leveling build" }))).toBe(
      "Warlock one-button macro: my leveling build",
    );
  });
  it("names WoW Forever on forever", () => {
    expect(
      sequenceSeoTitle(
        seq({ class_name: "Mage", spec_name: "Fire", game_version: "forever", patch_version: null, title: "leveling fire" }),
      ),
    ).toBe("Fire Mage one-button macro, WoW Forever: leveling fire");
  });
  it("WoW Forever wins over a patch version", () => {
    expect(
      sequenceSeoTitle(
        seq({ class_name: "Mage", spec_name: "Fire", game_version: "forever", patch_version: "1.15.2", title: "leveling fire" }),
      ),
    ).toBe("Fire Mage one-button macro, WoW Forever: leveling fire");
  });
  it("treats an empty spec_name as no spec", () => {
    expect(sequenceSeoTitle(seq({ spec_name: "", patch_version: null, title: "my leveling build" }))).toBe(
      "Warlock one-button macro: my leveling build",
    );
  });
  it("trims spaces at both ends of the author's title", () => {
    expect(sequenceSeoTitle(seq({ title: "   mfdoom for keys  " }))).toBe(
      "Affliction Warlock one-button macro, 12.1.5: mfdoom for keys",
    );
  });
});

describe("sequenceSeoTitle, a title that already names the spec or the version", () => {
  const cases: [string, Partial<SequenceSeoFields>, string][] = [
    [
      "leaves out both",
      { patch_version: "12.1.7", title: "12.1.7 MFDOOM - Affliction Warlock" },
      "One-button macro: 12.1.7 MFDOOM - Affliction Warlock",
    ],
    [
      "leaves out WoW Forever",
      { class_name: "Warrior", spec_name: "Fury", game_version: "forever", title: "GRIP's Fury Warrior | WoW Forever 1.60.1 | ST" },
      "One-button macro: GRIP's Fury Warrior | WoW Forever 1.60.1 | ST",
    ],
    [
      "keeps a version that the title does not name",
      { class_name: "Hunter", spec_name: "Survival", patch_version: "12.0.7", title: "[Kohtas] *Survival Hunter Super SBA*" },
      "One-button macro, 12.0.7: [Kohtas] *Survival Hunter Super SBA*",
    ],
    [
      "keeps a class that the title shortens",
      { class_name: "Death Knight", spec_name: "Blood", patch_version: "12.1.7", title: "Slowdog's Blood DK S2 | San'layn | M+ V6 BETA" },
      "Blood Death Knight one-button macro, 12.1.7: Slowdog's Blood DK S2 | San'layn | M+ V6 BETA",
    ],
    [
      "keeps a spec and class that stand the other way round",
      { class_name: "Mage", spec_name: "Frost", title: "CAFE-MAGE-FROST" },
      "Frost Mage one-button macro, 12.1.5: CAFE-MAGE-FROST",
    ],
    [
      "does not find 12.1 in 12.1.7",
      { patch_version: "12.1", title: "Affliction Warlock 12.1.7" },
      "One-button macro, 12.1: Affliction Warlock 12.1.7",
    ],
    [
      "does not find 2.1.7 in 12.1.7",
      { patch_version: "2.1.7", title: "Affliction Warlock 12.1.7" },
      "One-button macro, 2.1.7: Affliction Warlock 12.1.7",
    ],
    [
      "finds a patch behind a v and before a full stop",
      { title: "Keys, v12.1.5." },
      "Affliction Warlock one-button macro: Keys, v12.1.5.",
    ],
    [
      "finds the words in another case",
      { game_version: "forever", title: "AFFLICTION warlock, wow forever" },
      "One-button macro: AFFLICTION warlock, wow forever",
    ],
    [
      "leaves out the class of a sequence without a spec",
      { spec_name: null, title: "my warlock" },
      "One-button macro, 12.1.5: my warlock",
    ],
    [
      "does not find Mage in Damage",
      { class_name: "Mage", spec_name: null, title: "Damage build" },
      "Mage one-button macro, 12.1.5: Damage build",
    ],
  ];
  it.each(cases)("%s", (_name, over, expected) => {
    expect(sequenceSeoTitle(seq(over))).toBe(expected);
  });
});

describe("sequenceTagline", () => {
  it("names content, version and author", () => {
    expect(sequenceTagline(seq(), "Mythic+", "mfdoom")).toBe(
      "Affliction Warlock one-button macro for Mythic+, 12.1.5. A GRIP-EMS sequence by mfdoom.",
    );
  });
  it("ends on A GRIP-EMS sequence. when the author name is empty", () => {
    expect(sequenceTagline(seq(), "Mythic+", "")).toBe(
      "Affliction Warlock one-button macro for Mythic+, 12.1.5. A GRIP-EMS sequence.",
    );
  });
  it("drops the version part when there is none", () => {
    expect(sequenceTagline(seq({ spec_name: null, patch_version: null }), "Raid", "mfdoom")).toBe(
      "Warlock one-button macro for Raid. A GRIP-EMS sequence by mfdoom.",
    );
  });
  it("takes a client Sequence row whose author join came back empty", () => {
    // The shape SequencePageClient passes: the whole Sequence row, extra
    // fields included, with author absent, through its exact expression.
    const sequence = {
      ...seq({ spec_name: null, patch_version: null }),
      id: "00000000-0000-0000-0000-000000000000",
      slug: "my-warlock",
      author: undefined,
    } as unknown as Sequence;
    expect(sequenceTagline(sequence, "Raid", sequence.author?.username ?? "")).toBe(
      "Warlock one-button macro for Raid. A GRIP-EMS sequence.",
    );
  });
  it("names WoW Forever over a patch version", () => {
    expect(sequenceTagline(seq({ game_version: "forever", patch_version: "1.15.2" }), "Solo", "mfdoom")).toBe(
      "Affliction Warlock one-button macro for Solo, WoW Forever. A GRIP-EMS sequence by mfdoom.",
    );
  });
});
