import { describe, expect, it } from "vitest";

import { decodeShareFragment, encodeShareFragment, MAX_SHARE_ENCODED_CHARS } from "./checkShare";

describe("check share links", () => {
  it("round trips plain text, line breaks and non-ASCII characters", () => {
    const code = "/cast [mod:shift] Fireball\n/cast Pyroblast ✓ ü";
    const fragment = encodeShareFragment(code, "forever");
    expect(fragment).not.toBeNull();
    expect(decodeShareFragment(fragment!)).toEqual({ code, flavour: "forever" });
  });

  it("round trips an export string", () => {
    const code = "!EMS1!" + "Zm9vYmFy".repeat(200);
    expect(decodeShareFragment("#" + encodeShareFragment(code, "retail")!)?.code).toBe(code);
  });

  it("gives no link for something too long to paste into a chat", () => {
    expect(encodeShareFragment("x".repeat(MAX_SHARE_ENCODED_CHARS), "retail")).toBeNull();
  });

  it("returns null for anything that is not one of ours", () => {
    expect(decodeShareFragment("")).toBeNull();
    expect(decodeShareFragment("#other=1")).toBeNull();
    expect(decodeShareFragment("#c=!!!&v=retail")).toBeNull();
    expect(decodeShareFragment("#c=" + "A".repeat(MAX_SHARE_ENCODED_CHARS + 1))).toBeNull();
  });

  it("falls back to retail for a version it does not know", () => {
    const fragment = encodeShareFragment("/cast Fireball", "retail")!.replace("v=retail", "v=other");
    expect(decodeShareFragment(fragment)?.flavour).toBe("retail");
  });
});
