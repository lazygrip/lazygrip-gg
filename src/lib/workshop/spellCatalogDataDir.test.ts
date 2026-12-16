import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Pins where the bundled spell catalogs are read from. They live in
// src/lib/data, resolved from process.cwd(), which is the project root in local
// dev, in npm test and in the deployed function. The read is kept to that one
// folder so that Turbopack's file tracing can see it at build time and copy only
// that folder into the function. A path it cannot work out makes it trace, and
// ship, the whole project.

const CATALOG_FILES = {
  retail: ["spell-catalog.json", "CrossClassSpellCatalog.lua"],
  forever: ["spell-catalog-forever.json", "CrossClassSpellCatalogForever.lua"]
} as const;

const OVERRIDES = ["SPELL_CATALOG_JSON", "SPELL_CATALOG_PATH", "GRIP_EMS_ADDON_DIR"];

// The module picks its data folder when it is first imported and caches each
// catalog after the first load, so every case imports a fresh copy.
async function freshCatalog() {
  vi.resetModules();
  return import("./spellCatalog");
}

function catalogReads(spy: { mock: { calls: unknown[][] } }): string[] {
  const names = new Set<string>([...CATALOG_FILES.retail, ...CATALOG_FILES.forever]);
  return spy.mock.calls
    .map((call) => String(call[0]))
    .filter((filePath) => names.has(path.basename(filePath)));
}

describe("bundled spell catalog location", () => {
  beforeEach(() => {
    for (const name of OVERRIDES) {
      vi.stubEnv(name, "");
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  for (const flavour of ["retail", "forever"] as const) {
    it(`reads the ${flavour} catalog from process.cwd()/src/lib/data`, async () => {
      const readSpy = vi.spyOn(fs, "readFileSync");
      const { getCatalogInfo } = await freshCatalog();

      const info = getCatalogInfo(flavour);

      const dataDir = path.join(process.cwd(), "src", "lib", "data");
      expect(catalogReads(readSpy)).toEqual(CATALOG_FILES[flavour].map((file) => path.join(dataDir, file)));
      expect(info?.source).toBe(`bundled ${CATALOG_FILES[flavour][0]}`);
      expect(info?.spellCount).toBeGreaterThan(0);
    });
  }

  it("reads no catalog from anywhere else when process.cwd() has no src/lib/data", async () => {
    const emptyRoot = fs.mkdtempSync(path.join(os.tmpdir(), "spell-catalog-cwd-"));
    try {
      vi.spyOn(process, "cwd").mockReturnValue(emptyRoot);
      const readSpy = vi.spyOn(fs, "readFileSync");
      const { getCatalogInfo } = await freshCatalog();

      const retail = getCatalogInfo("retail");
      const forever = getCatalogInfo("forever");

      expect(catalogReads(readSpy)).toEqual([]);
      expect(retail?.spellCount).toBe(0);
      expect(forever?.spellCount).toBe(0);
    } finally {
      fs.rmdirSync(emptyRoot);
    }
  });

  it("still reads a retail catalog named by SPELL_CATALOG_JSON first", async () => {
    const overridePath = path.join(process.cwd(), "src", "lib", "data", "spell-catalog.json");
    vi.stubEnv("SPELL_CATALOG_JSON", overridePath);
    const readSpy = vi.spyOn(fs, "readFileSync");
    const { getCatalogInfo } = await freshCatalog();

    const info = getCatalogInfo("retail");

    expect(catalogReads(readSpy)[0]).toBe(path.resolve(overridePath));
    expect(info?.source).toBe(overridePath);
  });

  it("still reads the Forever catalog from GRIP_EMS_ADDON_DIR/Data after the bundled files", async () => {
    const addonDir = fs.mkdtempSync(path.join(os.tmpdir(), "spell-catalog-addon-"));
    const addonLua = path.join(addonDir, "Data", "CrossClassSpellCatalogForever.lua");
    try {
      fs.mkdirSync(path.dirname(addonLua));
      fs.copyFileSync(path.join(process.cwd(), "src", "lib", "data", "CrossClassSpellCatalogForever.lua"), addonLua);
      vi.stubEnv("GRIP_EMS_ADDON_DIR", addonDir);
      const readSpy = vi.spyOn(fs, "readFileSync");
      const { getCatalogInfo } = await freshCatalog();

      getCatalogInfo("forever");

      const dataDir = path.join(process.cwd(), "src", "lib", "data");
      expect(catalogReads(readSpy)).toEqual([
        ...CATALOG_FILES.forever.map((file) => path.join(dataDir, file)),
        path.join(path.resolve(addonDir), "Data", "CrossClassSpellCatalogForever.lua")
      ]);
    } finally {
      fs.rmSync(addonDir, { recursive: true });
    }
  });
});
