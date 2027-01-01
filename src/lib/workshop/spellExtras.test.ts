import { describe, expect, it } from "vitest";
import extras from "../data/spell-extras.json";
import { formatMacroForGripExport, getSpellName, searchSpells, translateSpellTokens } from "./spellCatalog";

describe("spells the GRIP-EMS lists lack", () => {
  it("offers a racial with every class and a class spell with its own", () => {
    for (const classId of [1, 5, 13]) {
      expect(searchSpells({ query: "Shadowmeld", classId }).map(s => s.name)).toContain("Shadowmeld");
    }
    expect(searchSpells({ query: "Retribution", classId: 2 }).length).toBeGreaterThan(0);
    expect(searchSpells({ query: "Spell Lock", classId: 9, flavour: "forever" }).map(s => s.name)).toContain("Spell Lock");
    expect(searchSpells({ query: "Treant Form", classId: 1 })).toEqual([]);
  });

  it("shows the name for an id and keeps a name with several ids plain on export", () => {
    expect(getSpellName(26297)).toBe("Berserking");
    expect(translateSpellTokens("/cast {spell:58984}")).toBe("/cast Shadowmeld");
    expect(formatMacroForGripExport("/cast Arcane Torrent")).toBe("/cast Arcane Torrent");
    expect(formatMacroForGripExport("/cast Berserking")).toBe("/cast {spell:26297}");
  });

  it("holds each name once per game and only positive whole ids", () => {
    for (const list of [extras.retail, extras.forever] as Array<Array<[string, string, number[]]>>) {
      const names = list.map(([name]) => name.toLowerCase());
      expect(new Set(names).size).toBe(names.length);
      for (const [, , ids] of list) {
        expect(ids.length).toBeGreaterThan(0);
        expect(ids.every(id => Number.isInteger(id) && id > 0)).toBe(true);
      }
    }
  });
});
