import { describe, expect, it } from "vitest";
import {
  adjustSpecVersionsAfterVersionDelete, defaultVersionAfterVersionDelete, normalizeSpecVersions, summarizeSpecVersions
} from "./gripVersionNumbers";

describe("the default version after a version is deleted", () => {
  it.each([
    ["a lower version goes", 3, 1, 2],
    ["the version just below goes", 2, 1, 1],
    ["a higher version goes", 2, 3, 2],
    ["the default itself goes", 2, 2, 1],
    ["the default is the first and goes", 1, 1, 1]
  ])("%s", (_name, defaultVersion, deleted, expected) => {
    expect(defaultVersionAfterVersionDelete(defaultVersion, deleted)).toBe(expected);
  });
});

describe("versions per spec", () => {
  it("keeps only whole ids with a whole version that exists", () => {
    expect(normalizeSpecVersions({ 62: 1, 63: "2", 64: 3, 65: 0, 66: 1.5, 70: true, 71: null, 0: 1, x: 1, "-5": 1 }, 2)).toEqual({ 62: 1, 63: 2 });
  });

  it("answers an empty map for anything else", () => {
    for (const other of [undefined, null, 5, "62", [1, 2]]) expect(normalizeSpecVersions(other)).toEqual({});
  });

  it("follows a deleted version", () => {
    expect(adjustSpecVersionsAfterVersionDelete({ 62: 1, 63: 2, 64: 3 }, 2)).toEqual({ 62: 1, 64: 2 });
  });

  it("is shown in one line, with the version's name or its number", () => {
    expect(summarizeSpecVersions({ 104: 2, 103: 1, 9999: 1 }, ["", "Raid"])).toBe("Feral: Version 1, Guardian: Raid, spec 9999: Version 1");
    expect(summarizeSpecVersions({}, ["One"])).toBe("");
  });
});
