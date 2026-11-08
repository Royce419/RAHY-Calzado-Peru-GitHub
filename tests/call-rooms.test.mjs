import test from "node:test";
import assert from "node:assert/strict";
import {callRooms} from "../lib/call-rooms.ts";
import {staffAllowed} from "../lib/staff-permissions.ts";
import {tsLoader} from "./helpers/load-ts.mjs";

test("all workers reach the call center, without gaining team administration permissions", () => {
  for (const role of ["operator", "manager"]) assert.equal(staffAllowed(role, "GET", "/admin-pedidos/llamadas"), true);
  assert.equal(staffAllowed("customer", "GET", "/admin-pedidos/llamadas"), false);
  assert.equal(staffAllowed("operator", "POST", "/admin-pedidos/llamadas"), false);
  assert.equal(staffAllowed("operator", "GET", "/administrador/equipo"), false);
});

test("workers on different server instances receive the same distinct, unguessable room identifiers", () => {
  const secret = "a-test-secret-not-for-production";
  const rooms = callRooms(secret);
  assert.equal(rooms.length, 3);
  assert.deepEqual(rooms, callRooms(secret));
  assert.equal(new Set(rooms.map(room => room.roomName)).size, 3);
  for (const room of rooms) {
    assert.match(room.roomName, /^RAHY-[a-f0-9]{40}$/);
    assert.equal(room.roomName.includes(secret), false);
    assert.notEqual(room.roomName, callRooms("a-rotated-secret").find(other => other.id === room.id).roomName);
  }
});

test("missing configuration never falls back to a predictable public meeting", () => {
  for (const secret of [undefined, "", "   "]) assert.deepEqual(callRooms(secret), []);
});

test("microphone delegation is restricted to the calls page and the selected provider", async () => {
  const config = tsLoader()("next.config.ts").default;
  const rules = await config.headers();
  const globalPolicy = rules.find(rule => rule.source === "/:path*").headers.find(header => header.key === "Permissions-Policy").value;
  assert.match(globalPolicy, /microphone=\(\)/);
  const calls = rules.find(rule => rule.source === "/admin-pedidos/llamadas");
  const policy = calls.headers.find(header => header.key === "Permissions-Policy").value;
  for (const capability of ["microphone", "camera", "display-capture"]) {
    assert.ok(policy.includes(`${capability}=(self "https://meet.jit.si")`));
  }
  assert.equal(policy.includes("*"), false);
  assert.equal(calls.headers.find(header => header.key === "Cache-Control").value, "private, no-store");
});
