import assert from "node:assert/strict";
import test from "node:test";
import { sessionFixture } from "./helpers/session-fixture.mjs";

test("shares authentication within a request and rechecks disabled accounts on the next request",async()=>{
  const fixture=sessionFixture(),auth=fixture.load("lib/staff-auth.ts");
  fixture.staff.set("worker",{id:"worker",name:"Ana",email:"ana@example.com",role:"operator",active:true,password_hash:"hash"});
  const token=await auth.newStaffSession("worker"),first=fixture.request(token,"staff");
  fixture.queries.length=0;
  const [a,b]=await Promise.all([auth.staffFromRequest(first),auth.staffFromRequest(first)]);
  assert.equal(a,b);assert.equal(a.role,"operator");assert.equal(fixture.queries.length,3);
  assert.equal(fixture.queries.filter(q=>q.query.startsWith("CREATE")).length,0);
  fixture.staff.get("worker").active=false;
  assert.equal(await auth.staffFromRequest(fixture.request(token,"staff")),null);
});
test("connection failures fail closed and do not prepare tables",async()=>{
  const fixture=sessionFixture(),auth=fixture.load("lib/staff-auth.ts");
  fixture.state.offline=true;
  await assert.rejects(auth.staffFromRequest(fixture.request("a".repeat(64),"staff")),/offline/);
  assert.equal(fixture.queries.filter(q=>q.query.startsWith("CREATE")).length,0);
});
