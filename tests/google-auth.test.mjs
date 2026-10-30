import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import * as googleAuth from '../lib/google-auth.ts';
import {tsLoader} from './helpers/load-ts.mjs';

test('Google cookies are encrypted, purpose bound, authenticated and expire',()=>{
 const previous=process.env.GOOGLE_CLIENT_SECRET;process.env.GOOGLE_CLIENT_SECRET='test-only-secret';
 const originalNow=Date.now;
 try{
  const api=googleAuth;
  const value=api.sealGoogleCookie(api.GOOGLE_PROFILE_COOKIE,{email:'person@example.com'});
  const request=(name,value)=>new Request('https://example.test',{headers:{cookie:name+'='+value}});
  assert.equal(value.includes('person@example.com'),false);
  assert.equal(api.readGoogleCookie(request(api.GOOGLE_PROFILE_COOKIE,value),api.GOOGLE_PROFILE_COOKIE).email,'person@example.com');
  assert.equal(api.readGoogleCookie(request(api.GOOGLE_FLOW_COOKIE,value),api.GOOGLE_FLOW_COOKIE),null);
  assert.equal(api.readGoogleCookie(request(api.GOOGLE_PROFILE_COOKIE,(value[0]==='x'?'y':'x')+value.slice(1)),api.GOOGLE_PROFILE_COOKIE),null);
  Date.now=()=>originalNow()+601000;
  assert.equal(api.readGoogleCookie(request(api.GOOGLE_PROFILE_COOKIE,value),api.GOOGLE_PROFILE_COOKIE),null);
 }finally{Date.now=originalNow;if(previous===undefined)delete process.env.GOOGLE_CLIENT_SECRET;else process.env.GOOGLE_CLIENT_SECRET=previous;}
});

test('state and PKCE are unpredictable and invalid callbacks never exchange a code',async()=>{
 let exchanges=0;
 const api=tsLoader()('lib/google-auth.ts'),a=api.newGoogleFlow(),b=api.newGoogleFlow();
 assert.notEqual(a.state,b.state);assert.notEqual(a.verifier,b.verifier);
 assert.equal(api.matchingGoogleState(a.state,a.state),true);
 assert.equal(api.matchingGoogleState(a.state,b.state),false);
 const {GET}=tsLoader({'../../../../../lib/google-auth':{...api,readGoogleCookie:()=>null,exchangeGoogleCode:async()=>{exchanges++;}}})('app/api/customer/google/callback/route.ts');
 const response=await GET(new Request('https://example.test/api/customer/google/callback?code=attacker&state=invalid'));
 assert.equal(response.status,303);assert.equal(new URL(response.headers.get('location')).searchParams.get('google'),'expired');assert.equal(exchanges,0);
});

test('Google account linking uses stable subject, trusts authoritative email only and protects reserved accounts',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE TABLE rahy_customers(id UUID PRIMARY KEY,full_name TEXT,email TEXT UNIQUE,dni TEXT UNIQUE,phone TEXT,password_hash TEXT,password_salt TEXT)');
  const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
  const api=tsLoader({'./index':{getDb:()=>sql}})('db/google-customers.ts');
  await db.exec(api.GOOGLE_CUSTOMERS_SCHEMA);
  const id=crypto.randomUUID();await db.query("INSERT INTO rahy_customers(id,full_name,email,password_hash) VALUES($1,'Ana','ana@gmail.com','original-hash')",[id]);
  const profile={sub:'google-subject-1',email:'ana@gmail.com',name:'Ana',authoritative:false};
  await assert.rejects(api.findGoogleCustomer(profile),/Use password/);
  assert.equal((await db.query('SELECT google_sub FROM rahy_customers')).rows[0].google_sub,null);
  const linked=await api.findGoogleCustomer({...profile,authoritative:true});
  assert.equal(linked.id,id);assert.equal(linked.password_hash,'original-hash');
  assert.equal((await api.findGoogleCustomer({...profile,email:'new@gmail.com'})).id,id);
  await assert.rejects(api.createGoogleCustomer({...profile,sub:'owner',email:'esleytergomez@gmail.com'},'Owner','12345678','999999999',{hash:'hash',salt:'salt'}),/Reserved/);
  const created=await api.createGoogleCustomer({...profile,sub:'new',email:'new@gmail.com'},'Nuevo Cliente','12345678','999999999',{hash:'random-hash',salt:'salt'});
  assert.equal(created.email,'new@gmail.com');
  await assert.rejects(api.createGoogleCustomer({...profile,email:'duplicate@gmail.com'},'Duplicado','87654321','999999999',{hash:'hash',salt:'salt'}));
 }finally{await db.close();}
});

test('Google identity rejects unverified email and does not expose access tokens',async()=>{
 const previousFetch=globalThis.fetch,previousId=process.env.GOOGLE_CLIENT_ID,previousSecret=process.env.GOOGLE_CLIENT_SECRET;
 process.env.GOOGLE_CLIENT_ID='test';process.env.GOOGLE_CLIENT_SECRET='secret';
 try{
  let verified=false;
  globalThis.fetch=async url=>Response.json(String(url).includes('/token')?{access_token:'private-token',token_type:'Bearer'}:{sub:'subject',email:'ana@gmail.com',name:'Ana',email_verified:verified});
  const api=googleAuth;
  await assert.rejects(api.exchangeGoogleCode('code','verifier'),/Unverified/);
  verified=true;const profile=await api.exchangeGoogleCode('code','verifier');
  assert.equal(profile.authoritative,true);assert.equal(JSON.stringify(profile).includes('private-token'),false);
 }finally{
  globalThis.fetch=previousFetch;
  for(const [key,value] of [['GOOGLE_CLIENT_ID',previousId],['GOOGLE_CLIENT_SECRET',previousSecret]])if(value===undefined)delete process.env[key];else process.env[key]=value;
 }
});
