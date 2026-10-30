import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {tsLoader} from './helpers/load-ts.mjs';

test('global session revocation audits every kind atomically and preserves accounts',async()=>{
 const db=new PGlite();
 try {
  await db.exec("CREATE TABLE rahy_device_sessions(id uuid PRIMARY KEY,kind text);CREATE TABLE rahy_customers(id uuid PRIMARY KEY);");
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  const api=tsLoader({'./index':{getDb:()=>sql}})('db/session-resets.ts');
  await db.exec(api.SESSION_RESETS_SCHEMA);
  const owner=crypto.randomUUID();await db.query('INSERT INTO rahy_customers VALUES($1)',[owner]);
  const seed=async()=>{for(const kind of ['customer','staff','admin'])await db.query('INSERT INTO rahy_device_sessions VALUES($1,$2)',[crypto.randomUUID(),kind]);};
  await seed();
  assert.equal((await api.resetAllSessions(owner)).count,3);
  assert.equal((await db.query('SELECT * FROM rahy_device_sessions')).rows.length,0);
  assert.equal((await db.query('SELECT * FROM rahy_customers')).rows.length,1);
  assert.equal((await api.latestSessionReset()).count,3);
  await seed();await db.exec('ALTER TABLE rahy_session_resets ADD CONSTRAINT reject_reset CHECK(session_count=0) NOT VALID');
  await assert.rejects(api.resetAllSessions(owner));
  assert.equal((await db.query('SELECT * FROM rahy_device_sessions')).rows.length,3);
 } finally {await db.close();}
});

test('global reset rejects nonowners, missing confirmation, wrong passwords and cross-origin requests',async()=>{
 let owner=false,valid=false,mutations=0;
 const {POST}=tsLoader({
  '../../../../../lib/owner-request':{ownerRequest:async()=>owner},
  '../../../../../lib/device-sessions':{deviceSessionFromRequest:async()=>({kind:'customer',subject:'owner'}),SESSION_COOKIES:{customer:'customer',staff:'staff',admin:'admin'},sessionCookieOptions:{path:'/'}},
  '../../../../../lib/session-access':{verifySessionPassword:async()=>valid},
  '../../../../../lib/login-rate-limit':{reserveLoginAttempt:async()=>({blocked:false,key:'test'}),clearLoginFailures:async()=>{}},
  '../../../../../db/session-resets':{resetAllSessions:async()=>{mutations++;return {count:3,at:'2026-10-29T12:00:00.000Z'};}},
 })('app/api/owner/sessions/reset/route.ts');
 const request=(confirm='close-all-sessions',origin='https://example.test')=>new Request('https://example.test/api/owner/sessions/reset',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({confirm,password:'test'})});
 assert.equal((await POST(request())).status,403);
 owner=true;assert.equal((await POST(request('wrong'))).status,400);
 assert.equal((await POST(request())).status,401);
 valid=true;assert.equal((await POST(request(undefined,'https://evil.test'))).status,403);
 assert.equal(mutations,0);
 const response=await POST(request());
 assert.equal(response.status,200);assert.equal((await response.json()).count,3);
 for(const name of ['customer','staff','admin'])assert.match(response.headers.get('set-cookie'),new RegExp(name+'=;'));
 assert.equal(mutations,1);
});
