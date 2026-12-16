import { describe, expect, it } from "vitest";

import { patchForSequence } from "./patchForSequence";

// The build page edits a sequence with the catalog of this patch: the
// sequence's own patch, which an import keeps when it differs from the
// model's, else the model's.
describe("patchForSequence", () => {
  it("gives a sequence with its own patch that patch", () => {
    expect(patchForSequence({ wowPatch: "1.60.1" }, "12.1.7")).toBe("1.60.1");
  });

  it("gives a sequence without its own patch the model's", () => {
    expect(patchForSequence({}, "12.1.7")).toBe("12.1.7");
    expect(patchForSequence({ wowPatch: "" }, "1.60.1")).toBe("1.60.1");
    expect(patchForSequence(undefined, "12.1.7")).toBe("12.1.7");
  });

  it("gives an empty patch when neither has one", () => {
    expect(patchForSequence({}, undefined)).toBe("");
  });
});
