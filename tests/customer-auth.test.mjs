import assert from "node:assert/strict";
import test from "node:test";
import { sessionFixture } from "./helpers/session-fixture.mjs";

test("requires an authenticated customer before checkout", async () => {
  const fixture=sessionFixture(),auth=fixture.load("lib/customer-auth.ts");
  await assert.rejects(auth.requireCustomerIdFromRequest(new Request("https://example.test/api/orders")), /iniciar sesión|crear tu cuenta/i);
});
test("accepts a valid customer session and invalidates it after a password change", async () => {
  const fixture=sessionFixture(),auth=fixture.load("lib/customer-auth.ts");
  fixture.customers.set("buyer",{id:"buyer",password_hash:"password-hash"});
  const token=await auth.customerSessionValue("buyer");
  assert.equal(await auth.requireCustomerIdFromRequest(fixture.request(token)),"buyer");
  fixture.customers.get("buyer").password_hash="new-password-hash";
  await assert.rejects(auth.requireCustomerIdFromRequest(fixture.request(token)),/iniciar sesión/);
});
test("owner sessions last 30 days and ordinary customer sessions last seven days",async()=>{
  const fixture=sessionFixture(),auth=fixture.load("lib/customer-auth.ts");
  fixture.customers.set("buyer",{id:"buyer",password_hash:"password-hash"});
  for(const maxAge of [30*86400,undefined]){
    const before=Date.now(),token=await auth.customerSessionValue("buyer",maxAge);
    const session=await fixture.api.deviceSessionFromRequest(fixture.request(token),"customer");
    const duration=new Date(session.expires_at).getTime()-before;
    assert.ok(duration>=(maxAge??7*86400)*1000&&duration<=(maxAge??7*86400)*1000+2000);
  }
});
