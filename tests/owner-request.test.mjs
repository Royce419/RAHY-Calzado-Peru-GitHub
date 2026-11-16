import test from "node:test";
import assert from "node:assert/strict";
import { sessionFixture } from "./helpers/session-fixture.mjs";

test("owners require a live server session; ordinary customers and forged tokens are rejected",async()=>{
  const fixture=sessionFixture(),auth=fixture.load("lib/customer-auth.ts"),{ownerRequest}=fixture.load("lib/owner-request.ts");
  for(const [id,email,isOwner] of [["esleyter-account","esleytergomez@gmail.com",true],["luzmaria-account","luzmariavegabermudo@gmail.com",false],["customer-account","customer@gmail.com",false]]){
    fixture.customers.set(id,{id,email,password_hash:"password-hash"});
    const token=await auth.customerSessionValue(id);
    assert.equal(await ownerRequest(fixture.request(token)),isOwner);
    assert.equal(await ownerRequest(fixture.request(token+"tampered")),false);
    const session=await fixture.api.deviceSessionFromRequest(fixture.request(token),"customer");
    await fixture.api.revokeDeviceSessions(session,"all");
    assert.equal(await ownerRequest(fixture.request(token)),false);
  }
  assert.equal(await ownerRequest(fixture.request("")),false);
});
