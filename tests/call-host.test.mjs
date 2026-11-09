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

test("only the owner can use RAHY's host launch, including through direct API calls", async () => {
  const request = () => new Request("https://rahy.test/api/owner/calls/start?sala=equipo");
  assert.equal((await hostApi(false).GET(request())).status, 403);
  const response = await hostApi(true).GET(request());
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "https://teams.live.com/");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("host launch accepts only configured rooms, never caller-provided redirect URLs", async () => {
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
const componentModule = {exports: {}};
vm.runInNewContext(compiled, {module: componentModule, exports: componentModule.exports, require(name) {
  if (name.endsWith(".css")) return {default: {}};
  if (name.startsWith("../../../lib/")) return tsLoader()(`lib/${name.split("/").pop()}.ts`);
  return nativeRequire(name);
}});
const CallCenter = componentModule.exports.default;
const rooms = [{id: "equipo", name: "Todo el equipo", description: "Equipo"}, {id: "ventas", name: "Ventas y pedidos", description: "Pedidos"}];

test("owner controls open Teams and accept a real meeting link", () => {
  const html = renderToStaticMarkup(React.createElement(CallCenter, {rooms, initialName: "Propietario", isHost: true, initialRoomId: "ventas"}));
  assert.ok(html.includes("/api/owner/calls/start?sala=ventas"));
  assert.ok(html.includes("Guardar enlace para el equipo"));
  assert.equal(html.includes("Jitsi"), false);
  assert.ok(html.includes("Microsoft Teams"));
  assert.equal(html.includes("<iframe"), false);
});

test("team members see joining controls for the invitation room, without owner launch or invite controls", () => {
  const html = renderToStaticMarkup(React.createElement(CallCenter, {rooms, initialName: "Trabajador", isHost: false, initialRoomId: "ventas"}));
  assert.ok(html.includes("El propietario crea la reunión en Teams"));
  assert.ok(html.includes("Buscando la reunión del equipo"));
  assert.equal(html.includes("/api/owner/calls/start"), false);
  assert.equal(html.includes("Copiar invitación al equipo"), false);
});
