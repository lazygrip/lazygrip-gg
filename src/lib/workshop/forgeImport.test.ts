import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { encodeEMSExport } from "./emsEncoder";

// authorLock.ts refuses to load without its signing secret, so the secret is set
// before the modules are imported. This is a test value, not the site's secret.
vi.stubEnv("LAZYGRIP_AUTHOR_LOCK_SECRET", "test-secret-for-forge-import");

type Mods = {
  forge: typeof import("./forgeImport");
  idx: typeof import("./index");
  convert: typeof import("./convertGse");
  decodeRoute: typeof import("@/app/api/workshop/decode/route").POST;
  gripRoute: typeof import("@/app/api/decode-grip/route").POST;
  importRoute: typeof import("@/app/api/workshop/import/route").POST;
};
let m: Mods;

beforeAll(async () => {
  m = {
    forge: await import("./forgeImport"),
    idx: await import("./index"),
    convert: await import("./convertGse"),
    decodeRoute: (await import("@/app/api/workshop/decode/route")).POST,
    gripRoute: (await import("@/app/api/decode-grip/route")).POST,
    importRoute: (await import("@/app/api/workshop/import/route")).POST,
  };
});

// THE STRINGS ARE BUILT HERE WITH THE SITE'S OWN ENCODER, from payloads written by
// the format of the addon: the envelope that LI.ValidateForgeEnvelope reads in
// Import/LegacyImport.lua, and for version 2 the fields that GE.BuildCollectionPayload
// writes in Import/ExportPreview.lua. No string here comes from GRIP Forge itself.
const FORGE = {
  author: "MrSataana", notes: "Opener first", tool: "GRIP Forge", toolVersion: "9.9.9",
  exportedAt: "20260610120000", specID: 104,
};
const AUTHOR = { author: "Forged" };

const olderPayload = (author = "MrSataana") => ({
  type: "COLLECTION",
  payload: {
    Sequences: {
      Bear: {
        MetaData: { ...(author ? { Author: author } : {}), ClassID: 11, SpecID: 104, Default: 1 },
        Versions: {
          1: {
            StepFunction: "Sequential",
            Actions: [
              { Type: "Action", type: "macro", macro: "/cast Mangle" },
              { Type: "Action", type: "macro", macro: "/cast Thrash", Disabled: true },
              {
                Type: "If", Variable: "= true",
                1: [{ Type: "Action", type: "macro", macro: "/say yes" }],
                2: [{ Type: "Action", type: "macro", macro: "/say no" }],
              },
            ],
          },
        },
      },
    },
  },
});

const nativePayload = (sequence: Record<string, unknown> = AUTHOR) => ({
  format: "GRIP-EMS", version: 5, addonVersion: "2.4.30", type: "COLLECTION", locale: "enUS",
  exportedAt: 1781092800, schemaRev: 2, wowPatch: "12.1.7", wowBuild: "71586",
  variables: { Ready: { funct: "function() return true end" } },
  Macros: {},
  sequences: {
    Bear: {
      ...sequence, classID: 11, specID: 104, defaultVersion: 1,
      versions: [{
        stepFunction: "Priority",
        steps: ["/cast Mangle", "/say yes", "/say no"],
        actions: [
          { type: "action", macro: "/cast Mangle" },
          { type: "action", macro: "/cast Thrash", disabled: true },
          { type: "if", variable: "= true", children: [[{ type: "action", macro: "/say yes" }], [{ type: "action", macro: "/say no" }]] },
        ],
      }],
    },
  },
});

const forgeString = (formatVersion: number | undefined, payload: unknown, forge: unknown = FORGE) =>
  encodeEMSExport({ type: "FORGE_EXPORT", ...(formatVersion ? { formatVersion } : {}), forge, payload }, "!FRG1!");
const versionOne = () => forgeString(1, olderPayload());
const versionTwo = () => forgeString(2, nativePayload());

async function post(route: (req: NextRequest) => Promise<Response>, code: string) {
  const res = await route(new NextRequest("http://localhost/api", {
    method: "POST", body: JSON.stringify({ code }),
    headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.9" },
  }));
  return { status: res.status, body: await res.json() };
}

const BOTH = [["version 1", versionOne], ["version 2", versionTwo]] as const;
// What both payloads above hold, as ActionTree gets it.
const TREE = [
  { text: "/cast Mangle" },
  { text: "/cast Thrash", disabled: true },
  { kind: "If", children: [{ text: "/say yes", branch: "then" }, { text: "/say no", branch: "else" }] },
];

describe("a GRIP Forge export of either version", () => {
  it.each(BOTH)("is decoded for the Decode page with its tree and its forge block: %s", async (_name, code) => {
    const { status, body } = await post(m.decodeRoute, code());
    expect(status).toBe(200);
    expect(body.meta).toMatchObject({
      format: "FRG1", specId: 104, forge: FORGE,
      exportMeta: { author: "MrSataana", description: "Opener first" },
    });
    expect(body.sequences[0]).toMatchObject({ name: "Bear", class: "Druid", spec: "Guardian" });
    expect(body.sequences[0].versions[0].actions).toMatchObject(TREE);
  });

  it.each(BOTH)("is decoded by /api/decode-grip: %s", async (_name, code) => {
    const { status, body } = await post(m.gripRoute, code());
    expect(status).toBe(200);
    expect(body.meta).toMatchObject({ format: "FRG1", classId: 11, exportMeta: { author: "MrSataana" } });
    expect(body.sequences[0].versions[0].actions).toMatchObject(TREE);
  });

  it.each(BOTH)("is imported into the builder: %s", async (_name, code) => {
    const { status, body } = await post(m.importRoute, code());
    expect(status).toBe(200);
    expect(body.type).toBe("COLLECTION");
    expect(body.warnings[0]).toBe("Imported from GRIP Forge (author: MrSataana). Source tool: GRIP Forge 9.9.9.");
    expect(body.model.sequences[0]).toMatchObject({ name: "Bear", classId: 11, specId: 104, changelog: "Opener first" });
    expect(body.model.sequences[0].versions[0].actions).toMatchObject([
      { macro: "/cast Mangle" },
      { macro: "/cast Thrash", disabled: true },
      { type: "if", then: [{ macro: "/say yes" }], else: [{ macro: "/say no" }] },
    ]);
  });

  it.each(BOTH)("is converted to a !GRIP1! export: %s", (_name, code) => {
    const report = m.convert.convertGseToEms(code());
    expect(report.source).toBe("FRG1");
    expect(report.sequences[0]).toMatchObject({ name: "Bear", className: "Druid", specName: "Guardian" });
    const again = m.idx.decodeEMSExport(report.export).sequences[0] as any;
    expect(again.versions[0].actions).toMatchObject(TREE);
  });

  it("keeps the step function, the variables and the patch of a native payload", () => {
    const { model } = m.idx.importToBuilderModel(versionTwo()) as any;
    expect(model.sequences[0].versions[0].stepFunction).toBe("Priority");
    expect(model.variables[0]).toMatchObject({ name: "Ready", function: "function() return true end" });
    expect(model.exportMeta.wowPatch).toBe("12.1.7");
  });

  // The post form and the Discord card show envelope.addonVersion as the version of GRIP-EMS.
  it("never gives the version of the Forge tool as a version of GRIP-EMS", () => {
    expect(m.forge.decodeForgeForInspect(versionOne()).meta.envelope?.addonVersion).toBeNull();
    expect(m.forge.decodeForgeForInspect(versionTwo()).meta.envelope).toMatchObject({ addonVersion: "2.4.30", wowBuild: "71586" });
  });

  it.each([
    ["version 1", () => forgeString(1, olderPayload(""))],
    ["version 2", () => forgeString(2, nativePayload({}))],
  ])("keeps the forge author on a conversion when no sequence names one: %s", (_name, code) => {
    const report = m.convert.convertGseToEms(code());
    expect(report.author).toBe("MrSataana");
    expect(report.warnings.join(" ")).not.toContain("does not name an author");
    expect((m.idx.importToBuilderModel(report.export) as any).model.exportMeta.author).toBe("MrSataana");
  });
});

describe("a GRIP Forge export that does not fit its version", () => {
  // The addon reads the payload by its shape, whatever version the envelope names:
  // "payload kind follows the shape, not formatVersion" in its Test/TestSuite.lua.
  it.each([
    ["a native payload under version 1", 1, nativePayload, true],
    ["a native payload without a version", undefined, nativePayload, true],
    ["an older payload under version 2", 2, olderPayload, false],
  ])("is read by the shape of its payload: %s", (_name, version, payload, native) => {
    const code = forgeString(version, payload());
    expect(m.forge.decodeForgeExport(code).native).toBe(native);

    const inspected = m.forge.decodeForgeForInspect(code);
    expect(inspected.meta).toMatchObject({ format: "FRG1", forge: FORGE });
    const [seen] = inspected.sequences[0].versions as any[];
    expect(seen.actions ?? seen.blocks).toMatchObject(TREE);

    const { model } = m.idx.importToBuilderModel(code) as any;
    expect(model.sequences[0]).toMatchObject({ name: "Bear", classId: 11, specId: 104 });

    const converted = m.idx.decodeEMSExport(m.convert.convertGseToEms(code).export).sequences[0] as any;
    expect(converted.versions[0].actions).toMatchObject(TREE);
  });

  it("keeps the message for a version above 2", () => {
    expect(() => m.forge.decodeForgeExport(forgeString(3, nativePayload())))
      .toThrow("Forge export format v3 is newer than this tool supports.");
  });

  it("still reads an older payload without a version (control)", () => {
    expect(m.forge.decodeForgeExport(forgeString(undefined, olderPayload())).native).toBe(false);
  });

  it("still refuses a payload that is no collection, and a missing author (control)", () => {
    expect(() => m.forge.decodeForgeExport(forgeString(1, { type: "PROFILE" }))).toThrow("not a COLLECTION");
    expect(() => m.forge.decodeForgeExport(forgeString(2, nativePayload(), {}))).toThrow("missing required attribution");
  });
});

describe("/api/decode-grip for the other formats (control)", () => {
  it("still reads !GRIP1! and !GSE3!", async () => {
    const grip = await post(m.gripRoute, encodeEMSExport(nativePayload(), "!GRIP1!"));
    expect(grip.body.sequences[0].versions[0].actions).toHaveLength(3);
    const gse = await post(m.gripRoute, encodeEMSExport(olderPayload(), "!GSE3!"));
    expect(gse.body.meta.format).toBe("GSE3");
    expect(gse.body.sequences[0].versions[0].actions).toHaveLength(3);
  });

  it("still refuses plain text, and names !FRG1! in the message", async () => {
    const { status, body } = await post(m.gripRoute, "/cast Mangle");
    expect(status).toBe(422);
    expect(body.error).toBe("Paste an !EMS1!, !GRIP1!, !FRG1!, or GSE export code.");
  });
});
