// src/lib/home-stats.test.ts
//
// The homepage "current patch" ticker. On the day a new patch is set, authors have not re-tagged
// their sequences yet, so the row must not swap a full set of working sequences for a nearly empty
// one, and it must not caption an older patch's row "Current". These run against the REAL
// fetchCurrentPatchTicker with only the public Supabase client stubbed.

import { describe, expect, it, vi, beforeEach } from "vitest";

let currentPatch: string | null = "12.1.7";
let rowsByPatch: Record<string, { id: string; title: string }[]> = {};

// A chainable stub shaped like the three query chains the function builds:
//   .from('site_config').select(...).eq(...).single()                         -> { current_patch }
//   .from('sequences').select(...).eq().eq(patch_version, p).eq().order().limit()  -> rows for p
//   .from('sequences').select('patch_version').eq().not()                     -> distinct patch tags
function makeClient() {
  const from = (table: string) => {
    let selected = "";
    let patchFilter: string | null = null;
    const chain: Record<string, unknown> = {
      select: (cols: string) => {
        selected = cols;
        return chain;
      },
      eq: (col: string, value: unknown) => {
        if (col === "patch_version") patchFilter = String(value);
        return chain;
      },
      not: () => chain,
      order: () => chain,
      limit: () => chain,
      single: () => Promise.resolve({ data: table === "site_config" ? { current_patch: currentPatch } : null, error: null }),
      then: (resolve: (v: unknown) => unknown) => {
        if (selected === "patch_version") {
          const tags = Object.entries(rowsByPatch).flatMap(([p, rows]) => rows.map(() => ({ patch_version: p })));
          return Promise.resolve({ data: tags, error: null }).then(resolve);
        }
        return Promise.resolve({ data: rowsByPatch[patchFilter ?? ""] ?? [], error: null }).then(resolve);
      },
    };
    return chain;
  };
  return { from };
}

vi.mock("@/lib/supabase/public", () => ({
  createPublicClient: () => makeClient(),
}));

const rows = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i}`, title: `${prefix} ${i}` }));

async function ticker() {
  const mod = await import("./home-stats");
  return mod.fetchCurrentPatchTicker(10);
}

beforeEach(() => {
  vi.resetModules();
  currentPatch = "12.1.7";
  rowsByPatch = {};
});

describe("fetchCurrentPatchTicker", () => {
  it("shows the current patch once enough sequences carry it, and calls it current", async () => {
    rowsByPatch = { "12.1.7": rows(6, "new"), "12.1.5": rows(23, "old") };
    const result = await ticker();
    expect(result.patch).toBe("12.1.7");
    expect(result.isCurrent).toBe(true);
    expect(result.sequences).toHaveLength(6);
  });

  it("keeps the previous patch's full row while only a few sequences are re-tagged, and does not call it current", async () => {
    rowsByPatch = { "12.1.7": rows(2, "new"), "12.1.5": rows(23, "old") };
    const result = await ticker();
    expect(result.patch).toBe("12.1.5");
    expect(result.isCurrent).toBe(false);
    expect(result.sequences).toHaveLength(10);
  });

  it("falls back the same way on the day nothing is tagged with the new patch", async () => {
    rowsByPatch = { "12.1.5": rows(10, "old") };
    const result = await ticker();
    expect(result.patch).toBe("12.1.5");
    expect(result.isCurrent).toBe(false);
  });

  it("shows a short current-patch row rather than nothing when no other patch has sequences", async () => {
    rowsByPatch = { "12.1.7": rows(2, "new") };
    const result = await ticker();
    expect(result.patch).toBe("12.1.7");
    expect(result.isCurrent).toBe(true);
    expect(result.sequences).toHaveLength(2);
  });

  it("returns an empty row when no current patch is set", async () => {
    currentPatch = null;
    const result = await ticker();
    expect(result).toEqual({ patch: null, sequences: [], isCurrent: false });
  });
});

describe("ticker per-creator cap", () => {
  const by = (author_id: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${author_id}-${i}`, author_id }));

  it("holds each creator to two, even when one uploaded far more than the row holds", async () => {
    rowsByPatch = { "12.1.7": [...by("bulk", 35), ...by("second", 2), ...by("third", 9), ...by("fourth", 25)] as never };
    const result = await ticker();
    expect(result.sequences.map(s => s.id)).toEqual([
      "bulk-0", "bulk-1", "second-0", "second-1", "third-0", "third-1", "fourth-0", "fourth-1",
    ]);
  });

  it("does not cap when only one creator has anything to show", async () => {
    const { capTicker } = await import("./home-stats");
    expect(capTicker(by("bulk", 35), 10)).toHaveLength(10);
  });

  it("repeats a short row in whole passes so the loop has no blank stretch", async () => {
    const { repeatToFill } = await import("./home-stats");
    expect(repeatToFill([1, 2, 3, 4, 5, 6, 7, 8])).toHaveLength(16);
    expect(repeatToFill([1, 2, 3, 4, 5, 6, 7])).toHaveLength(14);
    expect(repeatToFill(Array.from({ length: 14 }, (_, i) => i))).toHaveLength(14);
    expect(repeatToFill([])).toEqual([]);
  });
});
