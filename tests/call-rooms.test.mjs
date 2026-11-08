import test from "node:test";
import assert from "node:assert/strict";
import {callRooms} from "../lib/call-rooms.ts";
import {staffAllowed} from "../lib/staff-permissions.ts";
import {tsLoader} from "./helpers/load-ts.mjs";

test("all workers reach the call center without gaining owner controls", () => {
  for (const role of ["operator", "manager"]) assert.equal(staffAllowed(role, "GET", "/admin-pedidos/llamadas"), true);
  assert.equal(staffAllowed("customer", "GET", "/admin-pedidos/llamadas"), false);
  assert.equal(staffAllowed("operator", "GET", "/api/owner/calls/start"), false);
  assert.equal(staffAllowed("operator", "POST", "/api/owner/calls"), false);
});

test("the three room labels are stable and contain no invented provider meeting URLs", () => {
  const rooms = callRooms();
  assert.deepEqual(rooms.map(room => room.id), ["equipo", "ventas", "reunion"]);
  for (const room of rooms) {
    assert.ok(room.name);
    assert.equal(Object.hasOwn(room, "roomName"), false);
  }
});

test("Teams opens externally without delegating microphone access to a third-party iframe", async () => {
  const rules = await tsLoader()("next.config.ts").default.headers();
  const policy = rules.find(rule => rule.source === "/:path*").headers.find(header => header.key === "Permissions-Policy").value;
  assert.match(policy, /microphone=\(\)/);
  const calls = rules.find(rule => rule.source === "/admin-pedidos/llamadas");
  assert.equal(calls.headers.some(header => header.key === "Permissions-Policy"), false);
  assert.equal(calls.headers.find(header => header.key === "Cache-Control").value, "private, no-store");
});
