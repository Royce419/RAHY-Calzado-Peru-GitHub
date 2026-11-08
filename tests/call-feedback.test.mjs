import test from "node:test";
import assert from "node:assert/strict";
import {callErrorFeedback} from "../lib/call-feedback.ts";

test("waiting for an authenticated host is guidance, even if reported as fatal by Jitsi", () => {
  const result = callErrorFeedback({name: "conference.authenticationRequired", type: "CONFERENCE", isFatal: true}, true);
  assert.equal(result.kind, "info");
  assert.match(result.message, /Eres el anfitrión/);
  assert.match(result.message, /Iniciar sala/);
});

test("participants are told to wait for the owner, rather than start as moderators", () => {
  const result = callErrorFeedback({name: "conference.authenticationRequired", isFatal: true}, false);
  assert.equal(result.kind, "info");
  assert.match(result.message, /Esperando al propietario/);
  assert.equal(result.message.includes("Iniciar sala"), false);
});

test("password-protected rooms keep the password prompt instead of reporting network failure", () => {
  const result = callErrorFeedback({name: "conference.passwordRequired", isFatal: true});
  assert.equal(result.kind, "info");
  assert.match(result.message, /contraseña/);
});

test("nonfatal events do not replace meeting status with a loading error", () => {
  for (const event of [undefined, null, "error", {}, {name: "conference.chatError", isFatal: false}, {isFatal: "true"}]) {
    assert.equal(callErrorFeedback(event), null);
  }
});

test("fatal connection errors still show a recovery action without copying provider details", () => {
  const result = callErrorFeedback({name: "conference.connectionError", isFatal: true, message: "private diagnostic"});
  assert.equal(result.kind, "error");
  assert.match(result.message, /reintentar/);
  assert.equal(result.message.includes("private diagnostic"), false);
});
