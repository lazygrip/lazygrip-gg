import { beforeAll, describe, expect, it, vi } from "vitest";

// authorLock.ts refuses to load without its signing secret, so the secret is set before
// the workshop modules are imported. This is a test value, not the site's secret.
vi.stubEnv("LAZYGRIP_AUTHOR_LOCK_SECRET", "test-secret-for-provenance-source");

// The values GRIP-EMS reads as unsigned but legitimate (VerifySequence in Engine/Identity.lua).
// Any other provenanceSource on a sequence with an author and no signature reads as damaged.
const EMS_UNSIGNED_SOURCES = new Set(["no-provenance", "gse-legacy", "offline-fallback", "forge-import", "lazygrip"]);

type Mods = {
  convert: typeof import("./convertGse");
  enc: typeof import("./emsEncoder");
  gse: typeof import("./gseDecoder");
  unit: typeof import("./absoluteUnitOfANonIssue");
  enrich: typeof import("./gripExportEnrich");
};
let m: Mods;

beforeAll(async () => {
  m = {
    convert: await import("./convertGse"),
    enc: await import("./emsEncoder"),
    gse: await import("./gseDecoder"),
    unit: await import("./absoluteUnitOfANonIssue"),
    enrich: await import("./gripExportEnrich"),
  };
});

function gseString(names: string[]) {
  const Sequences: Record<string, unknown> = {};
  for (const name of names) {
    Sequences[name] = {
      MetaData: { Name: name, Author: "Someone-Realm", Help: "help", ClassID: 11, SpecID: 104, Default: 1 },
      Versions: {
        "1": { Actions: ["/cast Mangle", "/cast Thrash"], StepFunction: "Sequential", KeyPress: "/startattack" },
      },
    };
  }
  return m.gse.encodeGSEExport({ Sequences });
}

function provenanceValues(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) {
    node.forEach(item => provenanceValues(item, out));
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (key === "provenanceSource") out.push(String(value));
      provenanceValues(value, out);
    }
  }
  return out;
}

describe("provenanceSource on site exports", () => {
  it("stamps lazygrip, never native, on an author-locked sequence", () => {
    const fields = m.enrich.buildSequenceProvenanceFields({
      exportMeta: { author: "Someone-Realm", lockedAuthor: "Someone-Realm", authorLocked: true },
    });
    expect(fields.provenanceSource).toBe("lazygrip");
    expect(fields.originalAuthor).toBe("Someone-Realm");
  });

  it("stamps lazygrip on a sequence whose author is not locked", () => {
    const fields = m.enrich.buildSequenceProvenanceFields({ exportMeta: { author: "Someone-Realm" } });
    expect(fields.provenanceSource).toBe("lazygrip");
  });

  for (const names of [["One"], ["One", "Two"]]) {
    it(`a converted GSE export of ${names.length} sequence(s) carries only values GRIP-EMS accepts unsigned`, () => {
      const report = m.convert.convertGseToEms(gseString(names));
      const values = provenanceValues(m.enc.decodeEMSPayload(report.export));
      expect(values.length).toBeGreaterThan(0);
      expect(values.filter(value => !EMS_UNSIGNED_SOURCES.has(value))).toEqual([]);
      expect(values).not.toContain("native");
    });

    it(`the intermediate conversion of ${names.length} sequence(s) carries only values GRIP-EMS accepts unsigned`, () => {
      const converted = m.unit.convertDecodedGseToGripExport(m.gse.decodeGSEExport(gseString(names)));
      const values = provenanceValues(m.enc.decodeEMSPayload(converted.export));
      expect(values.length).toBeGreaterThan(0);
      expect(values.filter(value => !EMS_UNSIGNED_SOURCES.has(value))).toEqual([]);
    });
  }
});
