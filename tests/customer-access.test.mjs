import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {tsLoader} from './helpers/load-ts.mjs';
import {emailAccessHash,sealAccessCookie,readAccessCookie,ACCESS_CHALLENGE_COOKIE,ACCESS_PROFILE_COOKIE} from '../lib/customer-access.ts';
import {exchangeMicrosoftCode} from '../lib/microsoft-auth.ts';

test('email login cookies are encrypted, purpose-bound, expire and separate codes by challenge',()=>{
 const previous=process.env.CUSTOMER_SESSION_SECRET;process.env.CUSTOMER_SESSION_SECRET='test-access-secret';const now=Date.now;
 try{
  const value=sealAccessCookie(ACCESS_CHALLENGE_COOKIE,{id:'challenge',email:'ana@example.com'}),request=name=>new Request('https://example.test',{headers:{cookie:name+'='+value}});
  assert.equal(readAccessCookie(request(ACCESS_CHALLENGE_COOKIE),ACCESS_CHALLENGE_COOKIE).id,'challenge');
  assert.equal(readAccessCookie(request(ACCESS_PROFILE_COOKIE),ACCESS_PROFILE_COOKIE),null);
  assert.notEqual(emailAccessHash('one','ana@example.com','123456'),emailAccessHash('two','ana@example.com','123456'));
  Date.now=()=>now()+601000;assert.equal(readAccessCookie(request(ACCESS_CHALLENGE_COOKIE),ACCESS_CHALLENGE_COOKIE),null);
 }finally{Date.now=now;if(previous===undefined)delete process.env.CUSTOMER_SESSION_SECRET;else process.env.CUSTOMER_SESSION_SECRET=previous;}
});

test('Postgres enforces code expiry, shared attempt limits, one-time use and resend cooldown',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE TABLE rahy_customers(id UUID PRIMARY KEY,full_name TEXT,email TEXT UNIQUE,dni TEXT UNIQUE,phone TEXT,password_hash TEXT,password_salt TEXT)');
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  const api=tsLoader({'./index':{getDb:()=>sql}})('db/customer-access.ts');await db.exec(api.CUSTOMER_ACCESS_SCHEMA);
  const email='ana@example.com',id=crypto.randomUUID();
  assert.equal(await api.reserveEmailCode(id,email,'valid-hash',null),true);
  assert.equal(await api.reserveEmailCode(crypto.randomUUID(),email,'other',null),false);
  assert.equal(await api.consumeEmailCode(id,email,'wrong'),null);
  const attempts=await Promise.all(Array.from({length:4},()=>api.consumeEmailCode(id,email,'wrong')));assert.ok(attempts.every(row=>row===null));
  assert.equal(await api.consumeEmailCode(id,email,'valid-hash'),null);
  await db.exec("UPDATE rahy_email_access_codes SET sent_at=NOW()-INTERVAL '2 minutes'");
  assert.equal(await api.reserveEmailCode(id,email,'valid-hash',{sub:'ms-sub',name:'Ana'}),true);
  const consumed=await Promise.all([api.consumeEmailCode(id,email,'valid-hash'),api.consumeEmailCode(id,email,'valid-hash')]);
  assert.equal(consumed.filter(Boolean).length,1);assert.equal(consumed.find(Boolean).microsoftSub,'ms-sub');
  const customerId=crypto.randomUUID();await db.query("INSERT INTO rahy_customers(id,email,full_name,password_hash) VALUES($1,$2,'Ana','original')",[customerId,email]);
  const linked=await api.customerForVerifiedEmail({email,name:'Ana',microsoftSub:'ms-sub'});assert.equal(linked.id,customerId);assert.equal(linked.password_hash,'original');
  await assert.rejects(api.customerForVerifiedEmail({email,name:'Ana',microsoftSub:'another-sub'}),/Another Microsoft/);
  await assert.rejects(api.createAccessCustomer({email:'esleytergomez@gmail.com',name:'Owner'},'Owner','12345678','999999999',{hash:'h',salt:'s'}),/Reserved/);
  const expiring=crypto.randomUUID();await api.reserveEmailCode(expiring,'new@example.com','valid-hash',null);
  await db.exec("UPDATE rahy_email_access_codes SET expires_at=NOW()-INTERVAL '1 second'");
  assert.equal(await api.consumeEmailCode(expiring,'new@example.com','valid-hash'),null);
  const customer=await api.createAccessCustomer({email:'new@example.com',name:'Nuevo'},'Nuevo Cliente','12345678','999999999',{hash:'random',salt:'salt'});assert.equal(customer.email,'new@example.com');
 }finally{await db.close();}
});

test('email code API rejects cross-origin mutations and expired browser challenges before account access',async()=>{
 let accountReads=0;
 const {POST}=tsLoader({
  '../../../../lib/login-rate-limit':{reserveLoginAttempt:async()=>({blocked:false,key:'test'})},
  '../../../../lib/customer-access':{readAccessCookie:()=>null,ACCESS_CHALLENGE_COOKIE:'challenge'},
  '../../../../db/customer-access':{consumeEmailCode:async()=>{accountReads++;}},
 })('app/api/customer/email-code/route.ts');
 const request=(origin)=>new Request('https://example.test/api/customer/email-code',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'verify',code:'123456'})});
 assert.equal((await POST(request('https://evil.test'))).status,403);
 assert.equal((await POST(request('https://example.test'))).status,400);assert.equal(accountReads,0);
});

test('Microsoft profile requires a stable subject and never treats an email claim as verification',async()=>{
 const saved={fetch:globalThis.fetch,id:process.env.MICROSOFT_CLIENT_ID,secret:process.env.MICROSOFT_CLIENT_SECRET};
 process.env.MICROSOFT_CLIENT_ID='test';process.env.MICROSOFT_CLIENT_SECRET='test';
 try{
  let sub='stable-sub';globalThis.fetch=async url=>Response.json(String(url).includes('/token')?{access_token:'private-access-token',token_type:'Bearer'}:{sub,email:'owner@example.com',name:'Name'});
  const profile=await exchangeMicrosoftCode('code','verifier');assert.equal(profile.sub,sub);assert.equal(profile.email,'owner@example.com');assert.equal(profile.authoritative,undefined);assert.equal(JSON.stringify(profile).includes('private-access-token'),false);
  sub='';await assert.rejects(exchangeMicrosoftCode('code','verifier'),/subject/);
 }finally{globalThis.fetch=saved.fetch;for(const [key,value] of [['MICROSOFT_CLIENT_ID',saved.id],['MICROSOFT_CLIENT_SECRET',saved.secret]])if(value===undefined)delete process.env[key];else process.env[key]=value;}
});

test('email API delivers a separate login code, verifies browser binding and transfers session cookies',async()=>{
 const previous=process.env.CUSTOMER_SESSION_SECRET;process.env.CUSTOMER_SESSION_SECRET='test-email-route';
 try{
  const access=await import('../lib/customer-access.ts');
  const {createRequire}=await import('node:module');const {NextResponse}=createRequire(import.meta.url)('next/server');
  let stored,delivered;
  const {POST}=tsLoader({
   '../../../../lib/login-rate-limit':{reserveLoginAttempt:async()=>({blocked:false,key:'test'}),clearLoginFailures:async()=>{}},
   '../../../../lib/customer-access':access,
   '../../../../lib/customer-email':{recoveryEmailConfigured:()=>true,sendRecoveryEmail:async message=>{delivered=message;}},
   '../../../../db/customer-access':{
    reserveEmailCode:async(id,email,hash)=>{stored={id,email,hash};return true;},
    consumeEmailCode:async(id,email,hash)=>stored?.id===id&&stored.email===email&&stored.hash===hash?{email,name:'Ana'}:null,
    customerForVerifiedEmail:async()=>({id:'customer',email:'ana@example.com',full_name:'Ana',password_hash:'unchanged'}),
   },
   '../../../../lib/google-customer-session':{googleCustomerSession:async()=>{const response=NextResponse.redirect('https://example.test/mi-cuenta',303);response.cookies.set('customer','test-session',{httpOnly:true,path:'/'});return response;}},
  })('app/api/customer/email-code/route.ts');
  const request=(body,cookie)=>new Request('https://example.test/api/customer/email-code',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)});
  const sent=await POST(request({action:'request',email:'ANA@example.com'}));assert.equal(sent.status,200);
  assert.equal(delivered.subject,'Tu código para entrar a RAHY');assert.equal(delivered.to,'ana@example.com');
  const code=delivered.text.match(/\b\d{6}\b/)[0];assert.equal(JSON.stringify(await sent.json()).includes(code),false);
  const cookie=sent.headers.getSetCookie()[0].split(';')[0];
  assert.equal((await POST(request({action:'verify',code}))).status,400);
  const verified=await POST(request({action:'verify',code},cookie));assert.equal(verified.status,200);assert.equal((await verified.json()).redirect,'/mi-cuenta');assert.match(verified.headers.get('set-cookie'),/customer=test-session/);
 }finally{if(previous===undefined)delete process.env.CUSTOMER_SESSION_SECRET;else process.env.CUSTOMER_SESSION_SECRET=previous;}
});
