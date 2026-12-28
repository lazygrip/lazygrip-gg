import { describe, expect, it } from "vitest";
import { decodeEMSExport } from "./emsDecoder";
import { buildGripFromModel } from "./gripBuilder";
import { importToBuilderModel } from "./gripImport";
import { decodeEMSPayload, encodeEMSExport } from "./emsEncoder";
import zlib from "node:zlib";

const version = (id: string) => ({
  id, name: id, stepFunction: "Sequential", keyPress: "", keyRelease: "",
  actions: [{ type: "action", macro: "/cast Mangle" }]
});
const build = (specVersions: unknown, extra: unknown[] = []) => buildGripFromModel({
  exportMeta: { wowPatch: "12.1.7" }, variables: [], standaloneMacros: [],
  sequences: [
    { id: "s", name: "T", classId: 11, specId: 104, defaultVersion: 1, versions: [version("one"), version("two")], specVersions },
    ...extra
  ]
} as any).export;
const sequenceOf = (code: string) => (decodeEMSPayload(code) as any).sequence;
const MAP = { 103: 1, 104: 2 };

describe("versions per spec", () => {
  it("writes the map into the sequence with numbers as keys, the only kind the addon looks up", () => {
    const code = build(MAP);
    expect(sequenceOf(code).specVersions).toEqual(MAP);
    const cbor = zlib.inflateRawSync(Buffer.from(code.replace("!GRIP1!", ""), "base64"));
    // The text "specVersions", then a map of two pairs: 103 (18 67) with 1, 104 (18 68) with 2.
    expect(cbor.includes(Buffer.concat([Buffer.from("specVersions"), Buffer.from("a2186701186802", "hex")]))).toBe(true);
  });

  it("leaves the field out when the map is empty", () => {
    for (const none of [undefined, null, {}, []]) {
      expect(sequenceOf(build(none))).not.toHaveProperty("specVersions");
    }
  });

  it("keeps the map through an import and a second export", () => {
    const { model, warnings } = importToBuilderModel(build(MAP)) as any;
    expect(model.sequences[0].specVersions).toEqual(MAP);
    expect(sequenceOf(buildGripFromModel(model).export).specVersions).toEqual(MAP);
    expect(warnings).toEqual([]);
  });

  it("keeps it on its own sequence in a collection", () => {
    const other = { id: "o", name: "Other", classId: 11, specId: 104, defaultVersion: 1, versions: [version("one")] };
    const { model } = importToBuilderModel(build(MAP, [other])) as any;
    const byName = (name: string) => model.sequences.find((sequence: any) => sequence.name === name);
    expect(byName("T").specVersions).toEqual(MAP);
    expect(byName("Other").specVersions).toEqual({});
  });

  it("drops a row for a version that is not there, on an import and on an export", () => {
    const code = encodeEMSExport({ format: "GRIP-EMS", version: 5, name: "T", sequence: {
      defaultVersion: 1, specVersions: { 103: 3, 104: 1 }, versions: [{ actions: [{ type: "action", macro: "/say a" }] }]
    } });
    expect((importToBuilderModel(code) as any).model.sequences[0].specVersions).toEqual({ 104: 1 });
    expect(sequenceOf(build({ 103: 3, 104: 1 })).specVersions).toEqual({ 104: 1 });
  });

  it("is in what the paste page decodes", () => {
    expect((decodeEMSExport(build(MAP)) as any).sequences[0].specVersions).toEqual(MAP);
  });
});

describe("versions per talent build", () => {
  const withBuilds = (loadoutVersions: unknown) => importToBuilderModel(encodeEMSExport({
    format: "GRIP-EMS", version: 5, name: "T", sequence: {
      defaultVersion: 1, loadoutVersions, versions: [{ actions: [{ type: "action", macro: "/say a" }] }]
    }
  } as any)) as any;

  it("stay out, and the import says so", () => {
    const { model, warnings } = withBuilds({ 1001: { version: 1, name: "Raid", spec: 104 } });
    expect(model.sequences[0]).not.toHaveProperty("loadoutVersions");
    expect(warnings).toEqual(['Versions tied to a saved talent build were left out of "T", because those builds exist only on the character that made them.']);
  });

  it("raise no warning when there are none", () => {
    for (const none of [null, {}, []]) expect(withBuilds(none).warnings).toEqual([]);
  });
});
