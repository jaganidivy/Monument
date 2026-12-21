import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DataError, getErrorMessage, normalizeError } from "./errors.ts";

describe("normalizeError", () => {
  it("returns an existing DataError unchanged", () => {
    const original = new DataError("duplicate_inquiry");
    assert.equal(normalizeError(original), original);
  });

  it("maps custom DB machine-readable codes from code or message", () => {
    assert.equal(
      normalizeError({ code: "not_approved", message: "raw internal detail" })
        .code,
      "not_approved"
    );
    assert.equal(
      normalizeError({
        code: "P0001",
        message: "RAISE: duplicate_inquiry for listing 123",
      }).code,
      "duplicate_inquiry"
    );
    assert.equal(
      normalizeError({ message: "min_photos_required" }).code,
      "min_photos_required"
    );
  });

  it("maps Postgres and HTTP status codes without leaking raw messages", () => {
    const forbidden = normalizeError({
      code: "42501",
      message: "permission denied for table listings",
    });
    assert.equal(forbidden.code, "forbidden");
    assert.equal(forbidden.userMessage, getErrorMessage("forbidden"));
    assert.equal(forbidden.userMessage.includes("listings"), false);

    assert.equal(normalizeError({ code: "PGRST116" }).code, "not_found");
    assert.equal(normalizeError({ code: "23505" }).code, "conflict");
    assert.equal(normalizeError({ status: 401 }).code, "unauthorized");
    assert.equal(normalizeError({ code: "23514" }).code, "invalid_input");
  });

  it("maps network failures and falls back to unknown safely", () => {
    assert.equal(
      normalizeError({ name: "TypeError", message: "Network request failed" })
        .code,
      "network_error"
    );
    const unknown = normalizeError({ message: "secret internal stack trace" });
    assert.equal(unknown.code, "unknown");
    assert.equal(unknown.userMessage.includes("secret"), false);
    assert.equal(normalizeError(null).code, "unknown");
  });
});
