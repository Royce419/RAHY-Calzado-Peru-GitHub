import test from "node:test";
import assert from "node:assert/strict";
import {tsLoader} from "./helpers/load-ts.mjs";
import * as auth from "../lib/owner-gmail-auth.ts";
import * as security from "../lib/request-security.ts";

function fixture(t) {
  const previous = process.env.OWNER_GMAIL_CLIENT_SECRET;
  process.env.OWNER_GMAIL_CLIENT_SECRET = "test-mail-client-secret";
  const previousId = process.env.OWNER_GMAIL_CLIENT_ID; process.env.OWNER_GMAIL_CLIENT_ID = "test-client-id";
  t.after(() => {
    if (previous === undefined) delete process.env.OWNER_GMAIL_CLIENT_SECRET; else process.env.OWNER_GMAIL_CLIENT_SECRET = previous;
    if (previousId === undefined) delete process.env.OWNER_GMAIL_CLIENT_ID; else process.env.OWNER_GMAIL_CLIENT_ID = previousId;
  });
  const state = {owner: true, sessionId: "owner-session-1", reads: 0, saved: [], deleted: 0, exchange: 0};
  const overrides = {};
  for (const prefix of ["../../../../", "../../../../../"]) {
    overrides[`${prefix}lib/owner-request`] = {ownerRequest: async () => state.owner};
    overrides[`${prefix}lib/device-sessions`] = {deviceSessionFromRequest: async () => ({id: state.sessionId})};
    overrides[`${prefix}lib/request-security`] = security;
    overrides[`${prefix}lib/owner-gmail-auth`] = {...auth, exchangeOwnerMailCode: async () => {state.exchange++; return {refreshToken: "private-refresh", accountEmail: "owner@example.test"};}};
    overrides[`${prefix}db/owner-mail`] = {
      ownerMailConnection: async () => {state.reads++; return {connection_id: "id", refresh_ciphertext: "private-cipher", account_email: "owner@example.test"};},
      saveOwnerMailConnection: async (...args) => {state.saved.push(args);}, deleteOwnerMailConnection: async () => {state.deleted++;},
    };
    overrides[`${prefix}lib/owner-gmail`] = {listSalesMail: async () => ({messages: [], nextPageToken: ""}), readSalesMail: async () => ({text: "Sales only"})};
  }
  const load = tsLoader(overrides);
  return {state, api: load("app/api/owner/mail/route.ts"), connect: load("app/api/owner/mail/connect/route.ts"), callback: load("app/api/owner/mail/callback/route.ts"), complete: load("app/api/owner/mail/complete/route.ts")};
}
const request = (path = "", method = "GET", cookie = "") => new Request(`https://rahy.test/api/owner/mail${path}`, {method, headers: {origin: "https://rahy.test", ...(cookie ? {cookie} : {})}});

test("all mailbox operations deny nonowners before reading or storing credentials", async t => {
  const {state, api, connect, complete} = fixture(t); state.owner = false;
  assert.equal((await api.GET(request())).status, 403);
  assert.equal((await api.DELETE(request("", "DELETE"))).status, 403);
  assert.equal((await connect.POST(request("/connect", "POST"))).status, 403);
  assert.equal((await complete.POST(request("/complete", "POST"))).status, 403);
  assert.equal(state.reads, 0); assert.equal(state.saved.length, 0); assert.equal(state.deleted, 0);
});

test("Gmail consent asks only for read access with PKCE, state and an isolated HttpOnly cookie", async t => {
  const {connect} = fixture(t);
  const response = await connect.POST(request("/connect", "POST"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("location"), null);
  const target = new URL((await response.json()).authorizationUrl);
  assert.equal(target.origin, "https://accounts.google.com");
  assert.equal(target.searchParams.get("scope"), auth.GMAIL_READ_SCOPE);
  assert.equal(target.searchParams.get("login_hint"), "rahystyle.pe@gmail.com");
  assert.equal(target.searchParams.get("code_challenge_method"), "S256");
  assert.match(target.searchParams.get("state"), /^[a-f0-9]{64}$/);
  assert.match(response.headers.get("set-cookie"), /rahy_owner_gmail_flow=.*HttpOnly; SameSite=Lax/);
});

test("invalid OAuth state never exchanges a code, and callbacks cannot save a connection directly", async t => {
  const {state, callback} = fixture(t);
  const flow = auth.sealOwnerMail(auth.OWNER_GMAIL_FLOW, {state: "a".repeat(64), verifier: "verifier", sessionId: state.sessionId});
  const cookie = `${auth.OWNER_GMAIL_FLOW}=${flow}`;
  const invalid = await callback.GET(request(`/callback?state=${"b".repeat(64)}&code=secret-code`, "GET", cookie));
  assert.match(invalid.headers.get("location"), /conectado\?resultado=expired$/); assert.equal(state.exchange, 0);
  const valid = await callback.GET(request(`/callback?state=${"a".repeat(64)}&code=secret-code`, "GET", cookie));
  assert.match(valid.headers.get("location"), /conectado\?resultado=complete$/);
  assert.equal(state.saved.length, 0); assert.equal(state.exchange, 1);
  assert.equal(valid.headers.get("set-cookie").includes("private-refresh"), false);
});

test("same-origin completion binds consent to its initiating owner session and encrypts stored credentials", async t => {
  const {state, complete} = fixture(t);
  const pending = auth.sealOwnerMail(auth.OWNER_GMAIL_PENDING, {sessionId: state.sessionId, refreshToken: "private-refresh", accountEmail: "owner@example.test"});
  const cookie = `${auth.OWNER_GMAIL_PENDING}=${pending}`;
  state.sessionId = "different-session";
  assert.equal((await complete.POST(request("/complete", "POST", cookie))).status, 400);
  assert.equal(state.saved.length, 0);
  state.sessionId = "owner-session-1";
  const response = await complete.POST(request("/complete", "POST", cookie));
  assert.equal(response.status, 200);
  const [id, account, ciphertext] = state.saved[0];
  assert.equal(account, "owner@example.test"); assert.equal(ciphertext.includes("private-refresh"), false);
  assert.equal(auth.openOwnerMail(`refresh:${id}`, ciphertext, true), "private-refresh");
  assert.equal(JSON.stringify(await response.json()).includes("private-refresh"), false);
});

test("owner listings never expose credentials, and disconnect removes only the RAHY connection", async t => {
  const {state, api} = fixture(t);
  const response = await api.GET(request()); assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const data = await response.json(); assert.equal(data.accountEmail, "owner@example.test"); assert.equal(JSON.stringify(data).includes("private-cipher"), false);
  assert.equal((await api.DELETE(request("", "DELETE"))).status, 200); assert.equal(state.deleted, 1);
  const blocked = await api.DELETE(new Request("https://rahy.test/api/owner/mail", {method: "DELETE", headers: {origin: "https://evil.test"}}));
  assert.equal(blocked.status, 403); assert.equal(state.deleted, 1);
});
