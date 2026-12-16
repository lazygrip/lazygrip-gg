import { describe, expect, it } from "vitest";
import { POST } from "./route";
import { formatMacroForGripExport } from "@/lib/workshop/spellCatalog";
import { translateSpellTokensKeepingIds } from "@/lib/workshop/spellCatalog";

const FOREVER = "1.60.1.71346";

async function convert(body: Record<string, unknown>) {
  const res = await POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }) as any);
  return res.json();
}

describe("convert-spell-texts", () => {
  it("uses the Forever catalog for a Forever patch", async () => {
    // Chaos Bolt has one id in each catalog, and the two ids differ. Holy Light,
    // used here before, has one id for each rank in Forever, so it now stays
    // the name.
    const out = await convert({ direction: "toids", texts: ["/cast Chaos Bolt"], wowPatch: FOREVER });
    const expected = formatMacroForGripExport("/cast Chaos Bolt", "forever").match(/\d+/)![0];
    expect(expected).not.toBe(formatMacroForGripExport("/cast Chaos Bolt", "retail").match(/\d+/)![0]);
    expect(out.texts[0]).toBe(`/cast ${expected}`);
  });

  it.each([
    ["retail", "", "/cast 100784"],
    ["retail", "", "/cast 205523"],
    ["retail", "", "/cast 20271"],
    ["Forever", FOREVER, "/cast 635"],
    ["Forever", FOREVER, "/cast 639"],
  ])("%s: ids survive a flip to names and back (%s %s)", async (_name, wowPatch, text) => {
    const names = await convert({ direction: "tonames", texts: [text], wowPatch });
    const ids = await convert({ direction: "toids", texts: names.texts, spellIds: names.spellIds, wowPatch });
    expect(ids.texts[0]).toBe(text);
  });

  it("the text path to an export keeps a bare id the name index would swap", () => {
    for (const text of ["/cast 100784", "/cast 20271"]) {
      const exported = formatMacroForGripExport(translateSpellTokensKeepingIds(text));
      expect(exported).toBe(text.replace(/(\d+)/, "{spell:$1}"));
    }
  });
});
