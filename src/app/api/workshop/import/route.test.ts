import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { decodeEMSPayload, encodeEMSExport } from "@/lib/workshop/emsEncoder";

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
});
