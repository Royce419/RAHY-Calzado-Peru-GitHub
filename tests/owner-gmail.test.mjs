import test from "node:test";
import assert from "node:assert/strict";
import {sealOwnerMail, openOwnerMail, GMAIL_READ_SCOPE, exchangeOwnerMailCode, ownerMailAccessToken} from "../lib/owner-gmail-auth.ts";
import {listSalesMail, readSalesMail} from "../lib/owner-gmail.ts";
import {SALES_MAIL_QUERY, plainMailHtml} from "../lib/sales-mail.ts";

function settings(t) {
  const names = ["OWNER_GMAIL_CLIENT_ID", "OWNER_GMAIL_CLIENT_SECRET", "OWNER_GMAIL_ENCRYPTION_KEY"];
  const previous = names.map(name => process.env[name]);
  names.forEach((name, index) => {process.env[name] = `test-owner-mail-${index}-not-for-production`;});
  t.after(() => names.forEach((name, index) => {if (previous[index] === undefined) delete process.env[name]; else process.env[name] = previous[index];}));
}
function connection() {
  return {connection_id: "connection-1", account_email: "owner@example.test", refresh_ciphertext: sealOwnerMail("refresh:connection-1", "private-refresh-token", null), updated_at: "2026-11-08T12:00:00Z"};
}

test("mail credentials and temporary access tickets are encrypted, purpose-bound and expire", t => {
  settings(t);
  const stored = sealOwnerMail("refresh:id", "private-refresh-token", null);
  assert.equal(stored.includes("private-refresh-token"), false);
  assert.equal(openOwnerMail("refresh:id", stored, true), "private-refresh-token");
  assert.equal(openOwnerMail("refresh:other", stored, true), null);
  assert.equal(openOwnerMail("refresh:id", stored), null);
  assert.equal(openOwnerMail("message", sealOwnerMail("message", {id: "abc"}, -1)), null);
  assert.equal(openOwnerMail("message", sealOwnerMail("message", {id: "abc"}).slice(0, -8) + "invalid"), null);
});

test("Gmail listing uses only the fixed sales query, and detail cannot substitute unrelated IDs", async t => {
  settings(t); const previous = globalThis.fetch, calls = [];
  t.after(() => {globalThis.fetch = previous;});
  const encoded = text => Buffer.from(text).toString("base64url");
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input)); calls.push({url, init});
    if (url.hostname === "oauth2.googleapis.com") return Response.json({access_token: "private-access-token", token_type: "Bearer"});
    if (url.pathname.endsWith("/messages")) {
      assert.equal(url.searchParams.get("q"), SALES_MAIL_QUERY); assert.equal(url.searchParams.get("q"), "{to:rahystyle.pe@gmail.com deliveredto:rahystyle.pe@gmail.com} -in:spam -in:trash"); assert.equal(url.searchParams.get("maxResults"), "15");
      return Response.json({messages: [{id: "sales123"}], nextPageToken: "next-page"});
    }
    if (url.pathname.endsWith("/messages/sales123")) return Response.json({id: "sales123", labelIds: ["UNREAD"], internalDate: "1794139200000", snippet: "Consulta por calzados",
      payload: {mimeType: "multipart/mixed", headers: [{name: "From", value: "cliente@example.test"}, {name: "To", value: "rahystyle.pe@gmail.com"}, {name: "Subject", value: "Cotización"}],
        parts: [{mimeType: "text/plain", body: {data: encoded("Deseo una cotización.")}}, {mimeType: "text/html", body: {data: encoded('<script>bad()</script><img src="https://tracking.test">')}}, {filename: "pedido.pdf", body: {attachmentId: "private-attachment", size: 123}}]}});
    throw new Error("Unexpected request");
  };
  const account = connection(), page = await listSalesMail(account, "");
  assert.equal(page.messages.length, 1); assert.equal(page.messages[0].unread, true);
  assert.equal(page.messages[0].from, "cliente@example.test");
  assert.equal(page.messages[0].subject, "Cotización");
  assert.equal(page.nextPageToken, "next-page");
  assert.equal(JSON.stringify(page).includes("private-access-token"), false);
  const before = calls.length;
  await assert.rejects(readSalesMail(account, "unrelated-message-id"), /GMAIL_INVALID_MESSAGE/);
  await assert.rejects(readSalesMail({...account, connection_id: "other-connection"}, page.messages[0].ticket), /GMAIL_INVALID_MESSAGE/);
  assert.equal(calls.length, before);
  const message = await readSalesMail(account, page.messages[0].ticket);
  assert.equal(message.to, "rahystyle.pe@gmail.com");
  assert.equal(message.text, "Deseo una cotización.");
  assert.deepEqual(message.attachments, [{name: "pedido.pdf", size: 123}]);
  assert.match(message.gmailUrl, /^https:\/\/mail.google.com\/mail\//);
  assert.equal(calls.some(call => call.url.pathname.includes("attachments")), false);
  for (const call of calls.filter(call => call.url.hostname === "gmail.googleapis.com")) assert.equal(call.init.method || "GET", "GET");
});

test("HTML-only mail becomes inert text without scripts or remote images", () => {
  const text = plainMailHtml('<style>tracking</style><script>alert(1)</script><p>Hola &amp; gracias</p><img src="https://track.test"><p>&lt;b&gt;Texto&lt;/b&gt;</p>');
  assert.equal(text.includes("alert"), false); assert.equal(text.includes("https://track.test"), false);
  assert.ok(text.includes("Hola & gracias")); assert.ok(text.includes("<b>Texto</b>"));
});

test("OAuth refuses missing read scope and obtains the connected address from Gmail", async t => {
  settings(t); const previous = globalThis.fetch; t.after(() => {globalThis.fetch = previous;});
  let scope = "", profileReads = 0;
  globalThis.fetch = async input => {
    if (String(input).includes("/token")) return Response.json({access_token: "access", refresh_token: "refresh", token_type: "Bearer", scope});
    profileReads++; return Response.json({emailAddress: "SalesAccount@example.test"});
  };
  await assert.rejects(exchangeOwnerMailCode("code", "verifier"), /GMAIL_RECONNECT/);
  assert.equal(profileReads, 0); scope = GMAIL_READ_SCOPE;
  assert.deepEqual(await exchangeOwnerMailCode("code", "verifier"), {refreshToken: "refresh", accountEmail: "salesaccount@example.test"});
});

test("oversized Gmail bodies are cancelled instead of buffered without a limit", async t => {
  settings(t); const previous = globalThis.fetch; t.after(() => {globalThis.fetch = previous;});
  const {googleMailJson} = await import("../lib/owner-gmail-auth.ts");
  globalThis.fetch = async () => new Response(new Uint8Array(2 * 1024 * 1024 + 1));
  await assert.rejects(googleMailJson("https://gmail.googleapis.com/test"), /GMAIL_MESSAGE_TOO_LARGE/);
});

test("revoked refresh credentials ask the owner to reconnect", async t => {
  settings(t); const previous = globalThis.fetch; t.after(() => {globalThis.fetch = previous;});
  globalThis.fetch = async () => Response.json({error: "invalid_grant"}, {status: 400});
  await assert.rejects(ownerMailAccessToken("revoked-token"), /GMAIL_RECONNECT/);
});
