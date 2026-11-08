import test from "node:test";
import assert from "node:assert/strict";
import {tsLoader} from "./helpers/load-ts.mjs";
import {TEAM_FILE_MAX_BYTES, teamFileName, validateTeamFile} from "../lib/team-files.ts";
import {staffAllowed} from "../lib/staff-permissions.ts";
import * as security from "../lib/request-security.ts";

const id = "d94b869b-17b7-44df-8ce7-5e8f49408bdf";
function fixture() {
  const state = {allowed: true, failSave: false, reads: 0, uploads: [], removed: [], saved: []};
  const load = tsLoader({
    "../../../../lib/admin-auth": {isAdminRequest: async () => state.allowed},
    "../../../../lib/staff-auth": {staffFromRequest: async () => ({name: "Trabajador RAHY"})},
    "../../../../lib/owner-request": {ownerRequest: async () => false},
    "../../../../lib/request-security": security,
    "../../../../db/team-files": {
      ensureTeamFilesTable: async () => {},
      listTeamFiles: async () => {state.reads++; return {items: [], nextCursor: null};},
      findTeamFile: async () => {state.reads++; return {file_name: 'reunión\r\n.pdf', file_key: `team-files/${id}`};},
      saveTeamFile: async item => {if (state.failSave) throw new Error("database unavailable"); state.saved.push(item); return {id: item.id, message: item.message};},
    },
    "../../../../lib/team-file-storage": {
      storeTeamFile: async (key, file) => {state.uploads.push({key, file});},
      removeTeamFile: async key => {state.removed.push(key);},
      readTeamFile: async () => ({stream: new Response("private document").body}),
    },
  });
  return {state, api: load("app/api/admin/team-files/route.ts")};
}
function post(message = "Para el equipo", file) {
  const body = new FormData(); body.set("message", message); body.set("authorName", "Nombre falsificado");
  if (file) body.set("file", file);
  return new Request("https://rahy.test/api/admin/team-files", {method: "POST", headers: {origin: "https://rahy.test"}, body});
}

test("only known team roles can list and share; operators cannot delete internal files", () => {
  for (const role of ["operator", "manager"]) for (const method of ["GET", "POST"]) assert.equal(staffAllowed(role, method, "/api/admin/team-files"), true);
  for (const role of ["customer", "", "unknown"]) assert.equal(staffAllowed(role, "GET", "/api/admin/team-files"), false);
  assert.equal(staffAllowed("operator", "DELETE", "/api/admin/team-files"), false);
});

test("file validation handles size, empty files, supported formats and hostile names", () => {
  assert.equal(validateTeamFile({name: "plan.PDF", size: TEAM_FILE_MAX_BYTES}), "");
  for (const file of [{name: "plan.pdf", size: TEAM_FILE_MAX_BYTES + 1}, {name: "empty.docx", size: 0}, {name: "program.exe", size: 20}, {name: "web.html", size: 10}, {name: "image.svg", size: 10}]) assert.notEqual(validateTeamFile(file), "");
  assert.equal(teamFileName('C:\\fakepath\\reunión\r\n.pdf'), "reunión.pdf");
});

test("unauthorized lists, downloads and uploads stop before accessing data or storage", async () => {
  const {state, api} = fixture(); state.allowed = false;
  for (const query of ["", `?download=${id}`]) assert.equal((await api.GET(new Request(`https://rahy.test/api/admin/team-files${query}`))).status, 403);
  assert.equal((await api.POST(post("", new File(["pdf"], "internal.pdf")))).status, 403);
  assert.equal(state.reads, 0); assert.equal(state.uploads.length, 0); assert.equal(state.saved.length, 0);
});

test("CSRF and oversized requests are rejected before uploads", async () => {
  const {state, api} = fixture();
  for (const headers of [{origin: "https://attacker.test"}, {origin: "https://rahy.test", "content-length": String(22 * 1024 * 1024)}]) {
    const response = await api.POST(new Request("https://rahy.test/api/admin/team-files", {method: "POST", headers, body: "file"}));
    assert.ok([403, 413].includes(response.status));
  }
  assert.equal(state.uploads.length, 0);
});

test("messages and files use the server identity and return no private storage keys", async () => {
  const {state, api} = fixture();
  const response = await api.POST(post("  Revisar este documento  ", new File(["pdf bytes"], "documento.pdf")));
  assert.equal(response.status, 201);
  assert.equal(state.saved[0].authorName, "Trabajador RAHY");
  assert.equal(state.saved[0].message, "Revisar este documento");
  assert.match(state.uploads[0].key, /^team-files\/[a-f0-9-]{36}$/);
  assert.equal(JSON.stringify(await response.json()).includes("team-files/"), false);
  assert.equal((await api.POST(post("Solo un mensaje"))).status, 201);
  assert.equal(state.saved[1].fileKey, "");
  assert.equal(state.uploads.length, 1);
});

test("invalid messages and files never reach storage", async () => {
  const {state, api} = fixture();
  for (const request of [post(""), post("x".repeat(2001)), post("", new File(["payload"], "script.html")), post("", new File([], "empty.pdf"))]) assert.equal((await api.POST(request)).status, 400);
  assert.equal(state.uploads.length, 0); assert.equal(state.saved.length, 0);
});

test("failed metadata writes clean up the uploaded object", async () => {
  const {state, api} = fixture(); state.failSave = true;
  assert.equal((await api.POST(post("Documento", new File(["pdf"], "documento.pdf")))).status, 503);
  assert.deepEqual(state.removed, [state.uploads[0].key]);
});

test("downloads are authenticated attachments, not cacheable or executable pages", async () => {
  const {api} = fixture();
  const response = await api.GET(new Request(`https://rahy.test/api/admin/team-files?download=${id}`));
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "private document");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("content-type"), "application/octet-stream");
  assert.match(response.headers.get("content-disposition"), /^attachment;.*UTF-8''reuni%C3%B3n.pdf$/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});

test("invalid download and pagination identifiers do not query the database", async () => {
  const {state, api} = fixture();
  for (const query of ["?download=../../../receipt", "?before=not-a-uuid", "?download="]) assert.equal((await api.GET(new Request(`https://rahy.test/api/admin/team-files${query}`))).status, 400);
  assert.equal(state.reads, 0);
});

test("storage wrapper always uses the private store and rejects other namespaces", async () => {
  const options = [];
  const api = tsLoader({"@vercel/blob": {
    put: async (_key, _file, config) => {options.push(config);},
    get: async (_key, config) => {options.push(config);}, del: async () => {},
  }, "./receipt-storage": {receiptToken: () => "test-private-token"}})("lib/team-file-storage.ts");
  await api.storeTeamFile(`team-files/${id}`, new File(["pdf"], "file.pdf"));
  await api.readTeamFile(`team-files/${id}`);
  for (const option of options) {assert.equal(option.access, "private"); assert.equal(option.token, "test-private-token");}
  assert.throws(() => api.readTeamFile("receipts/other-user"));
});
