import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {tsLoader} from "./helpers/load-ts.mjs";
import {callInvitationPath, callRoomId} from "../lib/call-invitations.ts";

function hostApi(owner) {
  return tsLoader({"../../../../../lib/owner-request": {ownerRequest: async () => owner}})("app/api/owner/calls/start/route.ts");
}
function withSecret(t) {
  const previous = process.env.CALLS_ROOM_SECRET;
  process.env.CALLS_ROOM_SECRET = "test-call-host-secret-not-for-production";
  t.after(() => {if (previous === undefined) delete process.env.CALLS_ROOM_SECRET; else process.env.CALLS_ROOM_SECRET = previous;});
}

test("only the owner can use RAHY's host launch, including through direct API calls", async t => {
  withSecret(t);
  const request = () => new Request("https://rahy.test/api/owner/calls/start?sala=equipo");
  assert.equal((await hostApi(false).GET(request())).status, 403);
  const response = await hostApi(true).GET(request());
  assert.equal(response.status, 303);
  assert.match(response.headers.get("location"), /^https:\/\/meet\.jit\.si\/RAHY-[a-f0-9]{40}$/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("host launch accepts only configured rooms, never caller-provided redirect URLs", async t => {
  withSecret(t);
  for (const room of ["", "unknown", "https://evil.test", "../../admin"]) {
    assert.equal((await hostApi(true).GET(new Request(`https://rahy.test/api/owner/calls/start?sala=${encodeURIComponent(room)}`))).status, 400);
  }
});

test("invitations target the exact RAHY room and expose no provider room secret", () => {
  assert.equal(callInvitationPath("ventas"), "/admin-pedidos/llamadas?sala=ventas");
  for (const invalid of ["https://evil.test", "../", undefined, ["equipo"]]) assert.equal(callRoomId(invalid), "");
  assert.throws(() => callInvitationPath("https://evil.test"));
});

const nativeRequire = createRequire(import.meta.url);
const source = readFileSync(new URL("../app/admin-pedidos/llamadas/CallCenter.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true}}).outputText;
const module = {exports: {}};
vm.runInNewContext(compiled, {module, exports: module.exports, require(name) {
  if (name.endsWith(".css")) return {default: {}};
  if (name.startsWith("../../../lib/")) return tsLoader()(`lib/${name.split("/").pop()}.ts`);
  return nativeRequire(name);
}});
const CallCenter = module.exports.default;
const rooms = [{id: "equipo", name: "Todo el equipo", description: "Equipo", roomName: "private-equipo"}, {id: "ventas", name: "Ventas y pedidos", description: "Pedidos", roomName: "private-ventas"}];

test("owner controls start the chosen room and provide an invitation without a duplicate participant connection", () => {
  const html = renderToStaticMarkup(React.createElement(CallCenter, {rooms, initialName: "Propietario", isHost: true, initialRoomId: "ventas"}));
  assert.ok(html.includes("/api/owner/calls/start?sala=ventas"));
  assert.ok(html.includes("Copiar invitación al equipo"));
  assert.ok(html.includes("/admin-pedidos/llamadas?sala=ventas"));
  assert.equal(html.includes("Unirse a la sala"), false);
});

test("team members see joining controls for the invitation room, without owner launch or invite controls", () => {
  const html = renderToStaticMarkup(React.createElement(CallCenter, {rooms, initialName: "Trabajador", isHost: false, initialRoomId: "ventas"}));
  assert.ok(html.includes("Unirse a la sala"));
  assert.ok(html.includes("El propietario es el anfitrión"));
  assert.equal(html.includes("/api/owner/calls/start"), false);
  assert.equal(html.includes("Copiar invitación al equipo"), false);
});
