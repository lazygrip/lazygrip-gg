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
    const out = await convert({ direction: "toids", texts: ["/cast Slow Fall"], wowPatch: FOREVER });
    expect(out.texts[0]).toBe(`/cast ${getSpellIdByName("Slow Fall", "forever")}`);
  });

  // Picking any one id for a shared name gave the wrong spell: Windwalker's
  // Blackout Kick became Brewmaster's, Beast Mastery's Kill Command Survival's.
  it.each([
    ["Monk", 10, "/cast Blackout Kick"],
    ["Hunter", 3, "/cast Kill Command"],
    ["no class", 0, "/cast Blackout Kick"],
    ["Forever ranks", 2, "/cast Holy Light"],
  ])("%s: a name with several ids stays a name", async (_label, classId, text) => {
    const wowPatch = _label === "Forever ranks" ? FOREVER : "";
    const out = await convert({ direction: "toids", texts: [text], classId, wowPatch });
    expect(out.texts[0]).toBe(text);
  });

  it.each([
    ["Hunter", 3, "/cast 24450"],
    ["Druid", 11, "/cast 5215"],
    ["no class", 0, "/cast Prowl"],
  ])("%s: the picked class settles a name two classes share", async (_label, classId, expected) => {
    const out = await convert({ direction: "toids", texts: ["/cast Prowl"], classId });
    expect(out.texts[0]).toBe(expected);
  });

  it("keeps an id the builder carried for a shared name", async () => {
    const out = await convert({ direction: "toids", texts: ["/cast Blackout Kick"], spellIds: [{ "blackout kick": [100784] }], classId: 10 });
    expect(out.texts[0]).toBe("/cast 100784");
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
