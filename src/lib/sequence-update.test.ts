// src/lib/sequence-update.test.ts
//
// /sequences/[slug]/update was a client page that loaded the sequence in an
// effect after mount (fetchSequence) and then set eleven form fields from it.
// The load now runs on the server: fetchUpdatePage makes the same three queries
// and updateFormDefaults gives the same field values. These cases pin each
// branch of the old fetchSequence: a missing sequence, a single sequence with and
// without its current version, and a collection with and without a version row.
// The stub client records every filter, so a case can also assert what was asked.

import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchUpdatePage, updateFormDefaults } from "./sequence-update";
import type { Sequence, SequenceVersion } from "@/types";

type Row = Record<string, unknown>;

interface Stub {
  sequence: Row | null;
  versionsById?: Record<string, Row>;
  latestVersion?: Row | null;
  calls: { table: string; select: string; eq: [string, unknown][]; order?: [string, unknown]; limit?: number; end: string }[];
}

function stubClient(stub: Stub): SupabaseClient {
  const from = (table: string) => {
    const call: Stub["calls"][number] = { table, select: "", eq: [], end: "" };
    stub.calls.push(call);
    const result = () => {
      if (table === "sequences") return stub.sequence;
      if (call.end === "maybeSingle") return stub.latestVersion ?? null;
      const id = call.eq.find(([col]) => col === "id")?.[1];
      return stub.versionsById?.[String(id)] ?? null;
    };
    const chain: Record<string, unknown> = {
      select: (cols: string) => {
        call.select = cols;
        return chain;
      },
      eq: (col: string, value: unknown) => {
        call.eq.push([col, value]);
        return chain;
      },
      order: (col: string, opts: unknown) => {
        call.order = [col, opts];
        return chain;
      },
      limit: (n: number) => {
        call.limit = n;
        return chain;
      },
      single: () => {
        call.end = "single";
        const data = result();
        return Promise.resolve({ data, error: data ? null : { code: "PGRST116" } });
      },
      maybeSingle: () => {
        call.end = "maybeSingle";
        return Promise.resolve({ data: result(), error: null });
      },
    };
    return chain;
  };
  return { from } as unknown as SupabaseClient;
}

const SINGLE: Row = {
  id: "seq-1",
  slug: "fire-mage",
  author_id: "author-1",
  current_version_id: "ver-3",
  current_version_label: "v3.0",
  collection_sequences: null,
  grip_string: "GRIP1:single",
  content_type: "raid",
  step_function: "Sequential",
  grip_version: "2.4",
  hero_talent: "Sunfury",
  warcraftlogs_url: null,
  performance_notes: null,
  created_at: "2026-01-01T00:00:00Z",
};

const VERSION_3: Row = {
  id: "ver-3",
  sequence_id: "seq-1",
  version_number: 3,
  version_label: "v3.0",
  hero_talent: "Spellslinger",
  content_type: null,
  step_function: null,
  grip_version: null,
  talent_string: "BcQA",
  warcraftlogs_url: "https://www.warcraftlogs.com/reports/abc",
  performance_notes: "Tested on dummies",
};

const ENTRIES = [
  { name: "Single Target", steps: [{ text: "/cast Fireball" }], actions: null, stepFunction: null, talent_string: "AAA" },
  { name: "AoE", steps: null, actions: null, stepFunction: "Priority", talent_string: null },
];

const COLLECTION: Row = {
  ...SINGLE,
  id: "seq-2",
  slug: "mage-pack",
  current_version_id: null,
  current_version_label: null,
  collection_sequences: ENTRIES,
  grip_string: "GRIP1:collection",
  warcraftlogs_url: "https://www.warcraftlogs.com/reports/xyz",
  performance_notes: "Pack notes",
};

const newStub = (s: Omit<Stub, "calls">): Stub => ({ ...s, calls: [] });

describe("fetchUpdatePage", () => {
  it("returns nothing when no published sequence has the slug", async () => {
    const stub = newStub({ sequence: null });
    const data = await fetchUpdatePage(stubClient(stub), "missing");
    expect(data).toEqual({ sequence: null, currentVersion: null });
    expect(stub.calls).toHaveLength(1);
    expect(stub.calls[0].table).toBe("sequences");
    expect(stub.calls[0].eq).toEqual([["slug", "missing"], ["status", "published"]]);
  });

  it("loads a single sequence's current version by current_version_id", async () => {
    const stub = newStub({ sequence: SINGLE, versionsById: { "ver-3": VERSION_3 } });
    const data = await fetchUpdatePage(stubClient(stub), "fire-mage");
    expect(data.sequence).toBe(SINGLE);
    expect(data.currentVersion).toBe(VERSION_3);
    expect(stub.calls[1].table).toBe("sequence_versions");
    expect(stub.calls[1].eq).toEqual([["sequence_id", "seq-1"], ["id", "ver-3"]]);
  });

  it("gives no current version when a single sequence's version row is missing", async () => {
    const stub = newStub({ sequence: SINGLE, versionsById: {} });
    const data = await fetchUpdatePage(stubClient(stub), "fire-mage");
    expect(data.sequence).toBe(SINGLE);
    expect(data.currentVersion).toBeNull();
  });

  it("loads a collection's newest version row by sequence_id", async () => {
    const latest = { ...VERSION_3, id: "ver-9", sequence_id: "seq-2", version_number: 9 };
    const stub = newStub({ sequence: COLLECTION, latestVersion: latest });
    const data = await fetchUpdatePage(stubClient(stub), "mage-pack");
    expect(data.currentVersion).toBe(latest);
    expect(stub.calls[1].eq).toEqual([["sequence_id", "seq-2"]]);
    expect(stub.calls[1].order).toEqual(["version_number", { ascending: false }]);
    expect(stub.calls[1].limit).toBe(1);
  });

  it("stands in a version 0 for a collection that has no version row", async () => {
    const stub = newStub({ sequence: COLLECTION, latestVersion: null });
    const data = await fetchUpdatePage(stubClient(stub), "mage-pack");
    expect(data.currentVersion).toMatchObject({
      id: "seq-2",
      sequence_id: "seq-2",
      version_number: 0,
      version_label: "unversioned",
      grip_string: "GRIP1:collection",
      collection_sequences: ENTRIES,
      author_id: "author-1",
      talent_string: null,
      warcraftlogs_url: "https://www.warcraftlogs.com/reports/xyz",
    });
  });

  it("labels the stand-in with current_version_label when the sequence has one", async () => {
    const stub = newStub({ sequence: { ...COLLECTION, current_version_label: "v2.0" }, latestVersion: null });
    const data = await fetchUpdatePage(stubClient(stub), "mage-pack");
    expect(data.currentVersion?.version_label).toBe("v2.0");
  });
});

describe("updateFormDefaults", () => {
  it("leaves every field blank when there is no sequence", () => {
    expect(updateFormDefaults({ sequence: null, currentVersion: null })).toEqual({
      isCollection: false,
      collectionEntries: null,
      gripString: "",
      versionLabel: "",
      heroTalent: "",
      contentType: "",
      stepFunction: "",
      gripVersion: "",
      talentString: "",
      warcraftlogsUrl: "",
      performanceNotes: "",
    });
  });

  it("fills a single sequence's form from its current version, falling back to the sequence", () => {
    const defaults = updateFormDefaults({
      sequence: SINGLE as unknown as Sequence,
      currentVersion: VERSION_3 as unknown as SequenceVersion,
    });
    expect(defaults).toEqual({
      isCollection: false,
      collectionEntries: null,
      gripString: "",
      versionLabel: "v4.0",
      heroTalent: "Spellslinger",
      contentType: "raid",
      stepFunction: "Sequential",
      gripVersion: "2.4",
      talentString: "BcQA",
      warcraftlogsUrl: "https://www.warcraftlogs.com/reports/abc",
      performanceNotes: "Tested on dummies",
    });
  });

  it("fills a collection's form from the version 0 stand-in", async () => {
    const stub = newStub({ sequence: COLLECTION, latestVersion: null });
    const defaults = updateFormDefaults(await fetchUpdatePage(stubClient(stub), "mage-pack"));
    expect(defaults).toEqual({
      isCollection: true,
      collectionEntries: [
        { name: "Single Target", steps: [{ text: "/cast Fireball" }], actions: null, stepFunction: "Sequential", talent_string: "AAA", checked: true },
        { name: "AoE", steps: [], actions: null, stepFunction: "Priority", talent_string: "", checked: true },
      ],
      gripString: "GRIP1:collection",
      versionLabel: "v1.0",
      heroTalent: "Sunfury",
      contentType: "raid",
      stepFunction: "Sequential",
      gripVersion: "2.4",
      talentString: "",
      warcraftlogsUrl: "https://www.warcraftlogs.com/reports/xyz",
      performanceNotes: "Pack notes",
    });
  });

  it("never fills the single-sequence talent string for a collection", () => {
    const defaults = updateFormDefaults({
      sequence: COLLECTION as unknown as Sequence,
      currentVersion: { ...VERSION_3, version_number: 9 } as unknown as SequenceVersion,
    });
    expect(defaults.talentString).toBe("");
    expect(defaults.versionLabel).toBe("v10.0");
    expect(defaults.heroTalent).toBe("Spellslinger");
  });

  it("gives no version fields when a single sequence has no current version", () => {
    const defaults = updateFormDefaults({ sequence: SINGLE as unknown as Sequence, currentVersion: null });
    expect(defaults.versionLabel).toBe("");
    expect(defaults.contentType).toBe("");
  });
});
