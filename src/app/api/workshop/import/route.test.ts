import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { decodeEMSPayload, encodeEMSExport } from "@/lib/workshop/emsEncoder";
import { encodeGSEExport } from "@/lib/workshop/gseDecoder";

// authorLock.ts refuses to load without its signing secret, so the secret is set
// before the routes are imported. This is a test value, not the site's secret.
vi.stubEnv("LAZYGRIP_AUTHOR_LOCK_SECRET", "test-secret-for-import-route");

let importRoute: typeof import("./route").POST;
let buildRoute: typeof import("../build/route").POST;

beforeAll(async () => {
  importRoute = (await import("./route")).POST;
  buildRoute = (await import("../build/route")).POST;
});

// The site round trip as the build page runs it: the import route turns an
// export into a builder model, the page holds that model and sends it back as
// JSON, and the build route exports it. The import route copies the fields of
// a version and of a standalone macro one by one, so it must copy the ids the
// builder carries, or an unchanged export loses them.

// Two monk ids named Blackout Kick; the name index holds 205523.
const BLACKOUT_KICK_LOW = 100784;
const BLACKOUT_KICK_INDEX = 205523;

function post(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" }
  });
}

describe("the site round trip keeps each spell id", () => {
  it("an export imported and built again unchanged re-emits the exact ids", async () => {
    const code = encodeEMSExport({
      name: "Exact",
      wowPatch: "12.1.7",
      sequence: {
        versions: [{
          keyPress: `/cast {spell:${BLACKOUT_KICK_LOW}}`,
          keyRelease: `/cast {spell:${BLACKOUT_KICK_LOW}}`,
          actions: [
            { type: "action", macro: `/cast {spell:${BLACKOUT_KICK_LOW}}` },
            { type: "action", macro: `/cast {spell:${BLACKOUT_KICK_INDEX}}` }
          ]
        }]
      },
      Macros: { Kick: { name: "Kick", text: `/cast {spell:${BLACKOUT_KICK_LOW}}` } }
    });

    const imported = await importRoute(post("http://localhost/api/workshop/import", { code }));
    expect(imported.status).toBe(200);
    const { model } = await imported.json();
    expect(model.sequences[0].versions[0].actions[0].macro).toBe("/cast Blackout Kick");

    const built = await buildRoute(post("http://localhost/api/workshop/build", model));
    expect(built.status).toBe(200);
    const { export: exportString } = await built.json();
    const payload = decodeEMSPayload(exportString) as any;
    const version = payload.sequence.versions[0];
    expect(version.keyPress).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(version.keyRelease).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(version.actions[0].macro).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
    expect(version.actions[1].macro).toBe(`/cast {spell:${BLACKOUT_KICK_INDEX}}`);
    expect(payload.Macros.Kick.text).toBe(`/cast {spell:${BLACKOUT_KICK_LOW}}`);
  });

  it("the route keeps the category of a macro and the events of a variable", async () => {
    const code = encodeEMSExport({
      name: "Fields",
      wowPatch: "12.1.7",
      sequence: { versions: [{ actions: [{ type: "action", macro: "/cast Tiger Palm" }] }] },
      Macros: { Mine: { name: "Mine", text: "/cast Tiger Palm", category: "p" } },
      variables: { Ready: { name: "Ready", function: "function() return true end", events: "PLAYER_TARGET_CHANGED" } }
    });

    const imported = await importRoute(post("http://localhost/api/workshop/import", { code }));
    const { model } = await imported.json();
    expect(model.standaloneMacros[0].category).toBe("p");
    expect(model.variables[0].events).toBe("PLAYER_TARGET_CHANGED");

    const built = await buildRoute(post("http://localhost/api/workshop/build", model));
    const payload = decodeEMSPayload((await built.json()).export) as any;
    expect(payload.Macros.Mine.category).toBe("p");
    expect(payload.variables.Ready.events).toBe("PLAYER_TARGET_CHANGED");
  });

  it("the route keeps the versions per level of a sequence", async () => {
    const levelVersions = [{ min: 11, version: 2 }, { min: 40, version: 1, spell: 5487 }];
    const action = { type: "action", macro: "/cast Tiger Palm" };
    const code = encodeEMSExport({
      name: "Levels",
      wowPatch: "12.1.7",
      sequence: { versions: [{ actions: [action] }, { actions: [action] }], levelVersions }
    });

    const imported = await importRoute(post("http://localhost/api/workshop/import", { code }));
    const { model } = await imported.json();
    expect(model.sequences[0].levelVersions).toEqual(levelVersions);

    const built = await buildRoute(post("http://localhost/api/workshop/build", model));
    expect((decodeEMSPayload((await built.json()).export) as any).sequence.levelVersions).toEqual(levelVersions);
  });
});

// A GSE collection can mix a sequence saved on WoW Forever (TOC 16001) with one
// saved on retail (TOC 120100). The Forever one carries its own patch through the
// builder model, so the build page and the build route read it with the Forever
// catalog. Chaos Bolt is 403629 in Forever and 116858 in retail.
describe("the site round trip keeps a sequence's own patch", () => {
  function gseSequence(name: string, toc: number): Record<string, unknown> {
    return {
      MetaData: { Name: name, ClassID: 9, SpecID: 267, Default: 1, TOC: toc },
      Versions: { "1": { Actions: ["/cast Chaos Bolt"], StepFunction: "Sequential" } }
    };
  }

  it("a mixed GSE collection keeps the Forever patch on its sequence and each sequence's own ids", async () => {
    const code = encodeGSEExport({ Sequences: { Forever: gseSequence("Forever", 16001), Retail: gseSequence("Retail", 120100) } });

    const imported = await importRoute(post("http://localhost/api/workshop/import", { code }));
    expect(imported.status).toBe(200);
    const { model } = await imported.json();
    const forever = model.sequences.find((sequence: any) => sequence.name === "Forever");
    const retail = model.sequences.find((sequence: any) => sequence.name === "Retail");
    expect(forever.wowPatch).toBe("1.60.1");
    expect("wowPatch" in retail).toBe(false);

    const built = await buildRoute(post("http://localhost/api/workshop/build", model));
    expect(built.status).toBe(200);
    const payload = decodeEMSPayload((await built.json()).export) as any;
    expect(payload.sequences.Forever.versions[0].actions[0].macro).toBe("/cast {spell:403629}");
    expect(payload.sequences.Forever.wowPatch).toBe("1.60.1");
    expect(payload.sequences.Retail.versions[0].actions[0].macro).toBe("/cast {spell:116858}");
    expect(payload.sequences.Retail.wowPatch).toBeUndefined();
  });
});

describe("the site round trip keeps what the builder only carries", () => {
  it("the version per spec and the time of a pause", async () => {
    const code = encodeEMSExport({ format: "GRIP-EMS", version: 5, name: "T", sequence: {
      defaultVersion: 1, specVersions: { 104: 1 },
      versions: [{ actions: [{ type: "action", macro: "/say a" }, { type: "pause", gcd: 2 }, { type: "pause", ms: 750 }] }]
    } });
    const { model } = await (await importRoute(post("http://localhost/api/workshop/import", { code }))).json();
    expect(model.sequences[0].specVersions).toEqual({ 104: 1 });

    const built = await buildRoute(post("http://localhost/api/workshop/build", model));
    const { sequence } = decodeEMSPayload((await built.json()).export) as any;
    expect(sequence.specVersions).toEqual({ 104: 1 });
    expect(sequence.versions[0].actions.slice(1)).toEqual([{ type: "pause", gcd: 2 }, { type: "pause", ms: 750 }]);
  });
});
