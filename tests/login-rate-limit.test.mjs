import assert from "node:assert/strict";
import test from "node:test";
import { tsLoader } from "./helpers/load-ts.mjs";

test("parallel password checks reserve at most five attempts before the account check",async()=>{
  let attempts=0;
  const queries=[];
  const sql=async(parts,...values)=>{
    const text=parts.join("?");queries.push({text,values});
    if(text.includes("INSERT INTO rahy_login_attempts")){
      assert.match(text,/ON CONFLICT\(fingerprint\) DO UPDATE/);
      assert.match(text,/WHERE rahy_login_attempts.blocked_until IS NULL OR rahy_login_attempts.blocked_until<=NOW\(\)/);
      if(attempts>=5)return [];attempts++;return [{fingerprint:values[0]}];
    }
    if(text.includes("SELECT blocked_until"))return [{blocked_until:new Date(Date.now()+300000).toISOString()}];
    if(text.includes("DELETE FROM rahy_login_attempts")){attempts=0;return [];}
    throw new Error("Unexpected query");
  };
  const rate=tsLoader({db:{getDb:()=>sql}})("lib/login-rate-limit.ts");
  const req=()=>new Request("https://example.test/api/admin/login",{headers:{"cf-connecting-ip":"192.0.2.1"}});
  const result=await Promise.all(Array.from({length:20},()=>rate.reserveLoginAttempt(req())));
  assert.equal(result.filter(r=>!r.blocked).length,5);
  assert.equal(result.filter(r=>r.blocked).length,15);
  assert.ok(result.filter(r=>r.blocked).every(r=>r.retryAfter>0));
  await rate.clearLoginFailures(result[0].key);
  assert.equal((await rate.reserveLoginAttempt(req())).blocked,false);
  assert.ok(queries.every(q=>q.values.every(value=>!String(value).includes("192.0.2.1"))));
});
