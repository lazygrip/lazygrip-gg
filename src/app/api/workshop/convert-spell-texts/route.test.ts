import { describe, expect, it } from "vitest";
import { POST } from "./route";
import { formatMacroForGripExport, getSpellIdByName, translateSpellTokensKeepingIds } from "@/lib/workshop/spellCatalog";

const FOREVER = "1.60.1.71346";

async function convert(body: Record<string, unknown>) {
  const res = await POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }) as any);
  return res.json();
}

describe("convert-spell-texts", () => {
  it("uses the Forever catalog for a Forever patch", async () => {
    const out = await convert({ direction: "toids", texts: ["/cast Holy Light"], wowPatch: FOREVER });
    // The converter's "to ids" direction asks for numbers, so a name that several
    // ids share still takes the id the name index holds.
    expect(out.texts[0]).toBe(`/cast ${getSpellIdByName("Holy Light", "forever")}`);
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
