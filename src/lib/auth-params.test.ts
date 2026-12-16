// src/lib/auth-params.test.ts
//
// The auth pages read auth_error, token_hash and type from their search params
// on the server and pass the result to AuthForm. Until this file existed, AuthForm
// read the same three values from window.location.search inside two effects
// after mount. Each case below pins one rule those effects applied, so the
// server read gives the form what the effects used to give it.

import { describe, expect, it } from "vitest";
import {
  AUTH_FAILED_MESSAGE,
  AUTH_NO_EMAIL_MESSAGE,
  authErrorMessage,
  recoveryTokenHash,
} from "./auth-params";

describe("authErrorMessage", () => {
  it("gives the no-email message for auth_error=no_email", () => {
    expect(authErrorMessage({ auth_error: "no_email" })).toBe(AUTH_NO_EMAIL_MESSAGE);
  });

  it("gives the generic message for any other non-empty reason", () => {
    expect(authErrorMessage({ auth_error: "failed" })).toBe(AUTH_FAILED_MESSAGE);
    expect(authErrorMessage({ auth_error: "<script>" })).toBe(AUTH_FAILED_MESSAGE);
  });

  it("never returns text from the URL", () => {
    const reason = "Your account is locked, call 555-0100";
    expect(authErrorMessage({ auth_error: reason })).not.toContain(reason);
  });

  it("gives no message when auth_error is missing or empty", () => {
    expect(authErrorMessage({})).toBe("");
    expect(authErrorMessage({ auth_error: "" })).toBe("");
    expect(authErrorMessage({ auth_error: undefined })).toBe("");
  });

  it("reads the first value when the key repeats, as URLSearchParams.get did", () => {
    expect(authErrorMessage({ auth_error: ["no_email", "failed"] })).toBe(AUTH_NO_EMAIL_MESSAGE);
    expect(authErrorMessage({ auth_error: ["", "no_email"] })).toBe("");
  });
});

describe("recoveryTokenHash", () => {
  it("returns token_hash when type is recovery", () => {
    expect(recoveryTokenHash({ token_hash: "abc123", type: "recovery" })).toBe("abc123");
  });

  it("returns null for any other type, or none", () => {
    expect(recoveryTokenHash({ token_hash: "abc123", type: "signup" })).toBeNull();
    expect(recoveryTokenHash({ token_hash: "abc123" })).toBeNull();
  });

  it("returns null when token_hash is missing or empty", () => {
    expect(recoveryTokenHash({ type: "recovery" })).toBeNull();
    expect(recoveryTokenHash({ token_hash: "", type: "recovery" })).toBeNull();
  });

  it("reads the first value when a key repeats", () => {
    expect(recoveryTokenHash({ token_hash: ["first", "second"], type: ["recovery", "signup"] })).toBe("first");
    expect(recoveryTokenHash({ token_hash: "abc123", type: ["signup", "recovery"] })).toBeNull();
  });
});
