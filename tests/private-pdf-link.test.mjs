import assert from "node:assert/strict";
import test from "node:test";
import { createPdfLink, validPdfLink } from "../lib/private-pdf-link.ts";

test("private PDF links expire and cannot grant access to another file", () => {
  const now = Date.now(), key = "order-pdf/2026-10-09/RAHY-123-abcdef.pdf";
  const params = createPdfLink(key, "test-secret", now);
  assert.equal(validPdfLink(params, "test-secret", now), true);
  assert.equal(validPdfLink(params, "other-secret", now), false);
  assert.equal(validPdfLink(params, "test-secret", now + 86400000), false);
  for (const [name, value] of [["key", "order-pdf/2026-10-09/OTHER.pdf"], ["key", "yape/secret.jpg"], ["expires", String(Math.floor(now / 1000) + 86401)], ["signature", "0".repeat(64)]]) {
    const altered = new URLSearchParams(params); altered.set(name, value);
    assert.equal(validPdfLink(altered, "test-secret", now), false);
  }
  assert.throws(() => createPdfLink("../secret.pdf", "test-secret"));
});
