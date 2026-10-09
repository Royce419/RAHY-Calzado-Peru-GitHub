import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { sessionFixture } from "./helpers/session-fixture.mjs";

test("tokens are independent, only their hashes are stored, and sessions expire on the server",async()=>{
  const f=sessionFixture();f.customers.set("buyer",{password_hash:"hash"});
  const one=await f.api.createDeviceSession("customer","buyer",60),two=await f.api.createDeviceSession("customer","buyer",60);
  assert.notEqual(one,two);assert.match(one,/^[a-f0-9]{64}$/);
  assert.ok([...f.sessions.values()].every(row=>row.token_hash!==one&&row.token_hash!==two));
  const current=await f.api.deviceSessionFromRequest(f.request(one),"customer");
  assert.equal(current.subject,"buyer");assert.equal(current.token_hash,undefined);assert.equal(current.credential_hash,undefined);
  f.sessions.get(current.id).expires_at=new Date(Date.now()-1).toISOString();
  assert.equal(await f.api.deviceSessionFromRequest(f.request(one),"customer"),null);
  assert.equal(await f.api.deviceSessionFromRequest(f.request(two),"customer").then(s=>s.subject),"buyer");
});
test("forged, old and wrong-kind cookies never grant administrative access",async()=>{
  const f=sessionFixture();f.customers.set("buyer",{id:"buyer",email:"buyer@example.com",password_hash:"hash"});
  const token=await f.api.createDeviceSession("customer","buyer",60),auth=f.load("lib/admin-auth.ts");
  assert.equal(await auth.isAdminRequest(f.request(token)),false);
  assert.equal(await f.api.deviceSessionFromRequest(f.request(token,"admin"),"admin"),null);
  assert.equal(await f.api.deviceSessionFromRequest(f.request("f".repeat(64)),"customer"),null);
  const old=new Request("https://example.test",{headers:{cookie:"rahy_admin_session_v2=anything; rahy_customer_session=anything; rahy_staff_session=anything"}});
  f.queries.length=0;assert.equal(await auth.isAdminRequest(old),false);assert.equal(f.queries.length,0);
});
test("logout and revocation apply immediately on the next request and never cross account boundaries",async()=>{
  const f=sessionFixture();for(const id of ["one","two"])f.customers.set(id,{password_hash:"hash"});
  const tokens=[];for(const subject of ["one","one","two"])tokens.push(await f.api.createDeviceSession("customer",subject,60));
  const current=await f.api.deviceSessionFromRequest(f.request(tokens[0]),"customer"),other=await f.api.deviceSessionFromRequest(f.request(tokens[2]),"customer");
  assert.equal((await f.api.revokeDeviceSessions(current,other.id)).length,0);
  await f.api.revokeDeviceSessions(current,"others");
  assert.ok(await f.api.deviceSessionFromRequest(f.request(tokens[0]),"customer"));
  assert.equal(await f.api.deviceSessionFromRequest(f.request(tokens[1]),"customer"),null);
  assert.ok(await f.api.deviceSessionFromRequest(f.request(tokens[2]),"customer"));
  await f.api.revokeRequestSessions(f.request(tokens[0]));
  assert.equal(await f.api.deviceSessionFromRequest(f.request(tokens[0]),"customer"),null);
  assert.ok(await f.api.deviceSessionFromRequest(f.request(tokens[2]),"customer"));
});
test("shared admin sessions are random and are invalidated when the administrative password changes",async(t)=>{
  const previous=process.env.ADMIN_PASSWORD;process.env.ADMIN_PASSWORD="temporary-admin-password";
  t.after(()=>{if(previous===undefined)delete process.env.ADMIN_PASSWORD;else process.env.ADMIN_PASSWORD=previous;});
  const f=sessionFixture(),auth=f.load("lib/admin-auth.ts");
  const token=await auth.adminCookieValue();assert.notEqual(token,createHash("sha256").update(process.env.ADMIN_PASSWORD).digest("hex"));
  assert.equal(await auth.isAdminRequest(f.request(token,"admin")),true);
  process.env.ADMIN_PASSWORD="different-admin-password";
  assert.equal(await auth.isAdminRequest(f.request(token,"admin")),false);
  assert.equal(auth.validAdminPassword("é".repeat(process.env.ADMIN_PASSWORD.length)),false);
});
test("missing tables and deleted accounts fail closed; credential changes during login cannot issue a valid session",async()=>{
  const f=sessionFixture();f.state.missing=true;
  assert.equal(await f.api.deviceSessionFromRequest(f.request("a".repeat(64)),"customer"),null);
  assert.equal(f.queries.filter(q=>q.query.startsWith("CREATE")).length,0);
  f.customers.set("buyer",{password_hash:"new-hash"});
  await assert.rejects(f.api.createDeviceSession("customer","buyer",60,undefined,"old-hash"),/credenciales cambiaron/);
  const token=await f.api.createDeviceSession("customer","buyer",60);
  f.customers.delete("buyer");assert.equal(await f.api.deviceSessionFromRequest(f.request(token),"customer"),null);
});
