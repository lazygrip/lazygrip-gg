import { describe, expect, it } from "vitest";
import { decodeEMSExport } from "@/lib/workshop/emsDecoder";
import { decodeEMSPayload } from "@/lib/workshop/emsEncoder";
import { buildGripFromModel } from "@/lib/workshop/gripBuilder";
import { importToBuilderModel } from "@/lib/workshop/gripImport";
import { adjustLevelVersionsAfterVersionDelete, normalizeLevelVersions, summarizeLevelVersions } from "@/lib/workshop/gripLevelVersions";

const version = (id: string) => ({
  id, name: id, stepFunction: "Sequential", keyPress: "", keyRelease: "",
  actions: [{ type: "action", macro: "/cast Mangle" }]
});
const build = (levelVersions: unknown, extra: unknown[] = []) => buildGripFromModel({
  exportMeta: { wowPatch: "12.1.7" }, variables: [], standaloneMacros: [],
  sequences: [
    { id: "s", name: "T", classId: 11, specId: 104, defaultVersion: 1, versions: [version("one"), version("two")], levelVersions },
    ...extra
  ]
} as any).export;
const ROWS = [{ min: 11, version: 2 }, { min: 40, version: 1, spell: 5487 }];

describe("versions per level", () => {
  it("writes the rows into the sequence, as EMS v2.5.0 reads them", () => {
    expect((decodeEMSPayload(build(ROWS)) as any).sequence.levelVersions).toEqual(ROWS);
  });

  it("leaves the field out when there are no rows", () => {
    for (const none of [undefined, [], {}]) {
      expect((decodeEMSPayload(build(none)) as any).sequence).not.toHaveProperty("levelVersions");
    }
  });

  it("keeps the rows through an import and a second export", () => {
    const { model } = importToBuilderModel(build(ROWS)) as any;
    expect(model.sequences[0].levelVersions).toEqual(ROWS);
    expect((decodeEMSPayload(buildGripFromModel(model).export) as any).sequence.levelVersions).toEqual(ROWS);
  });

  it("keeps them on their own sequence in a collection", () => {
    const other = { id: "o", name: "Other", classId: 11, specId: 104, defaultVersion: 1, versions: [version("one")] };
    const { model } = importToBuilderModel(build(ROWS, [other])) as any;
    const byName = (name: string) => model.sequences.find((sequence: any) => sequence.name === name);
    expect(byName("T").levelVersions).toEqual(ROWS);
    expect(byName("Other").levelVersions).toEqual([]);
  });

  it("still decodes for the paste page", () => {
    expect((decodeEMSExport(build(ROWS)) as any).sequences[0].versions).toHaveLength(2);
  });

  it("drops a row EMS would drop, and a row for a version that is not there", () => {
    expect(normalizeLevelVersions([
      { min: 0, version: 1 }, { min: 1000, version: 1 }, { min: 2.5, version: 1 }, { min: "3", version: 1 },
      { min: 5, version: 3 }, { min: 6, version: 1, spell: "x" }, null, { min: 7, version: 2 }
    ], 2)).toEqual([{ min: 7, version: 2 }]);
  });

  it("says the rows in one line, and nothing without rows", () => {
    expect(summarizeLevelVersions([{ min: 10, version: 1 }, { min: 40, version: 3 }], ["Leveling", "", "Raid"]))
      .toBe("from level 10: Leveling, from level 40: Raid");
    expect(summarizeLevelVersions([{ min: 40, version: 2, spell: 133 }, { min: 50, version: 3 }], ["Leveling", ""]))
      .toBe("from level 40, once spell 133 is known: Version 2");
    for (const none of [undefined, [], {}]) {
      expect(summarizeLevelVersions(none, ["Leveling"])).toBe("");
    }
  });

  it("follows a deleted version", () => {
    expect(adjustLevelVersionsAfterVersionDelete([{ min: 1, version: 1 }, { min: 10, version: 2 }, { min: 20, version: 3, spell: 99 }], 2))
      .toEqual([{ min: 1, version: 1 }, { min: 20, version: 2, spell: 99 }]);
  });
});
