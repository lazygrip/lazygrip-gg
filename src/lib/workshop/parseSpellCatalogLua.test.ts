import { describe, expect, it } from "vitest";

import { parseLuaCatalog } from "./scripts/parseSpellCatalogLua";

// The 12.1.5 catalog gives some entries a nested table, `b = { ... }`, that lists
// the spells the entry replaces. In a multi-line entry that table comes BEFORE
// `cs`. A block pattern that stops at the first closing brace ends the entry at
// the end of `b`, so the `cs` list after it is never read and the spell drops out
// of every class index except its own. Tiger Dash, Chi Torpedo and Shimmer lost a
// class that way when the site moved to 12.1.5.70529.
const SOURCE = `-- GRIP-EMS: CrossClassSpellCatalog
-- Patch: 12.1.5.70529 Midnight (Retail LIVE)

local ADDON_NAME, GRIPEMS = ...

local CATALOG = {
    { id = 46584, n = "Raise Dead", c = "deathknight", b = { 46585 }, bs = "t" },
    {
        id = 252216,
        n = "Tiger Dash",
        c = "druid",
        b = { 1850 },
        bs = "t",
        cs = { "druid", "evoker" },
    },
    { id = 3714, n = "Path of Frost", c = "deathknight" },
}

GRIPEMS.CrossClassSpellCatalog = CATALOG
`;

describe("parseLuaCatalog on the 12.1.5 format", () => {
  const parsed = parseLuaCatalog(SOURCE);
  // The parser is plain JavaScript, so TypeScript infers byClass as {}.
  const byClass = parsed.byClass as Record<string, Record<string, string>>;

  it("reads the version from the Patch line", () => {
    expect(parsed.version).toBe("12.1.5.70529 Midnight (Retail LIVE)");
  });

  it("reads every entry, with or without a nested table", () => {
    expect(parsed.spells).toEqual({
      "46584": "Raise Dead",
      "252216": "Tiger Dash",
      "3714": "Path of Frost"
    });
  });

  it("keeps the cs classes that follow a b table", () => {
    expect(byClass.evoker).toEqual({ "252216": "Tiger Dash" });
    expect(byClass.druid).toEqual({ "252216": "Tiger Dash" });
  });

  it("does not take a class from the bs field", () => {
    expect(Object.keys(byClass).sort()).toEqual(["deathknight", "druid", "evoker"]);
  });
});
