import assert from "node:assert/strict";
import test from "node:test";
import { sessionFixture } from "./helpers/session-fixture.mjs";
import { tsLoader } from "./helpers/load-ts.mjs";

async function fixture() {
  const f=sessionFixture(),auth=f.load("lib/customer-auth.ts");
  const password="test-password",secured=auth.hashCustomerPassword(password);
  for(const id of ["one","two"])f.customers.set(id,{id,email:`${id}@example.test`,password_hash:secured.hash,password_salt:secured.salt});
  const token=await auth.customerSessionValue("one"),second=await auth.customerSessionValue("one"),foreign=await auth.customerSessionValue("two");
  const rate={blocked:false,key:"test",retryAfter:60};
  const api=tsLoader({
    "next/server":{NextResponse:{json(body,options){const response=Response.json(body,options);response.cookies={set(name,value,cookie){response.headers.append("Set-Cookie",`${name}=${value}; Max-Age=${cookie.maxAge}; HttpOnly; Path=/`);}};return response;}}},
    "../../../lib/session-access":f.load("lib/session-access.ts"),
    "../../../lib/device-sessions":f.api,
    "../../../lib/login-rate-limit":{reserveLoginAttempt:async()=>rate,clearLoginFailures:async()=>{}},
  })("app/api/sessions/route.ts");
  const request=(body,headers={})=>new Request("https://example.test/api/sessions",{method:body?"DELETE":"GET",headers:{cookie:`${f.api.SESSION_COOKIES.customer}=${token}`,origin:"https://example.test",...headers},...(body?{body:JSON.stringify(body)}:{})});
  return {...f,token,second,foreign,password,rate,route:api,req:request};
}
test("session API lists only this account and never returns tokens or credential hashes",async()=>{
  const f=await fixture(),response=await f.route.GET(f.req()),body=await response.json();
  assert.equal(response.status,200);assert.match(response.headers.get("cache-control"),/no-store/);
  assert.equal(body.sessions.length,2);assert.equal(body.sessions.filter(s=>s.current).length,1);
  assert.doesNotMatch(JSON.stringify(body),new RegExp(f.token));assert.doesNotMatch(JSON.stringify(body),/credential_hash|token_hash|subject/);
});
test("revocation requires the correct password, same origin and a session belonging to this account",async()=>{
  const f=await fixture(),foreign=await f.api.deviceSessionFromRequest(f.request(f.foreign),"customer");
  assert.equal((await f.route.DELETE(f.req({target:"all",password:"wrong"}))).status,401);
  assert.equal(f.sessions.size,3);
  assert.equal((await f.route.DELETE(f.req({target:"all",password:f.password},{origin:"https://attacker.test"}))).status,403);
  assert.equal(f.sessions.size,3);
  assert.equal((await f.route.DELETE(f.req({target:foreign.id,password:f.password}))).status,404);
  assert.equal(f.sessions.size,3);
  f.rate.blocked=true;
  const blocked=await f.route.DELETE(f.req({target:"all",password:f.password}));assert.equal(blocked.status,429);assert.equal(blocked.headers.get("retry-after"),"60");
});
test("closing other devices keeps this session, closing all invalidates it and keeps other accounts",async()=>{
  const f=await fixture();
  const others=await f.route.DELETE(f.req({target:"others",password:f.password}));assert.equal(others.status,200);assert.equal((await others.json()).signedOut,false);
  assert.equal(await f.api.deviceSessionFromRequest(f.request(f.second),"customer"),null);
  assert.ok(await f.api.deviceSessionFromRequest(f.request(f.token),"customer"));
  const all=await f.route.DELETE(f.req({target:"all",password:f.password}));assert.equal(all.status,200);assert.equal((await all.json()).signedOut,true);assert.match(all.headers.get("set-cookie"),/Max-Age=0/);
  assert.equal(await f.api.deviceSessionFromRequest(f.request(f.token),"customer"),null);
  assert.ok(await f.api.deviceSessionFromRequest(f.request(f.foreign),"customer"));
  assert.equal((await f.route.GET(f.req())).status,401);
});
