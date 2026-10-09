import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
let fail=false;
let moduleVersion=0;
globalThis.customerMocks={reserveLoginAttempt:async()=>({key:"test",blocked:false}),recordLoginFailure:async()=>{},clearLoginFailures:async()=>{},isOwnerCustomer:()=>false,ensureCustomersTable:async()=>{if(fail)throw new Error('secret database URL');},getDb:()=>async()=>[],CUSTOMER_COOKIE:'session',customerCookieOptions:{},customerSessionValue:()=>'',hashCustomerPassword:()=>({}),validCustomerPassword:()=>false,NextResponse:{json:Response.json}};
async function load(path,mock=false){const source=await readFile(new URL(path,import.meta.url),'utf8');let code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;if(mock)code=code.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.customerMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64')+'#'+moduleVersion++);}
const {POST}=await load('../app/api/customer/auth/route.ts',true);
const {readApiJson}=await load('../lib/read-api-json.ts');
const request=(body)=>new Request('http://localhost/api/customer/auth',{method:'POST',body});
test('invalid input, missing config, database failures and invalid credentials return JSON',async()=>{
 const old={...process.env};
 try{
 assert.equal((await POST(request('bad'))).status,400);
 delete process.env.DATABASE_URL;delete process.env.ADMIN_PASSWORD;delete process.env.CUSTOMER_SESSION_SECRET;
 const body=JSON.stringify({action:'login',email:'a@example.com',password:'password'});
 let r=await POST(request(body));assert.equal(r.status,503);assert.ok((await r.json()).error);
 process.env.DATABASE_URL='test';process.env.CUSTOMER_SESSION_SECRET='test';fail=true;
 r=await POST(request(body));assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/secret database URL/);
 fail=false;r=await POST(request(body));assert.equal(r.status,401);assert.ok((await r.json()).error);
 }finally{process.env=old;}
});
test('frontend handles empty, HTML and malformed responses',async()=>{
 for(const body of ['', '<html>error</html>','{','null'])await assert.rejects(readApiJson(new Response(body)),/servicio/);
 assert.deepEqual(await readApiJson(Response.json({error:'Mensaje seguro'})),{error:'Mensaje seguro'});
});
test('account and orders return safe JSON when the database fails',async()=>{
 globalThis.customerMocks.customerIdFromRequest=()=> 'customer';
 globalThis.customerMocks.ensureOrdersTable=async()=>{};
 const me=await load('../app/api/customer/me/route.ts',true);
 const orders=await load('../app/api/customer/orders/route.ts',true);
 fail=true;
 try {
  for(const api of [me,orders]){
   const r=await api.GET(new Request('https://example.com'));
   assert.equal(r.status,503);
   assert.match(r.headers.get('cache-control'),/no-store/);
   const body=await r.text();
   assert.ok(JSON.parse(body).error);
   assert.doesNotMatch(body,/secret database URL/);
  }
 } finally {fail=false;}
});
test('customer login returns 429 and Retry-After when attempts are blocked',async()=>{
 const old={...process.env},previous=globalThis.customerMocks.reserveLoginAttempt;
 try{
 process.env.DATABASE_URL='test';process.env.CUSTOMER_SESSION_SECRET='test';
 globalThis.customerMocks.reserveLoginAttempt=async()=>({key:'limited',blocked:true,retryAfter:120});
 const {POST:limited}=await load('../app/api/customer/auth/route.ts',true);
 // Imported functions are captured during module evaluation; use the shared mock wrapper.
 const response=await limited(request(JSON.stringify({action:'login',email:'a@example.com',password:'password'})));
 assert.equal(response.status,429);assert.equal(response.headers.get('retry-after'),'120');
 }finally{process.env=old;globalThis.customerMocks.reserveLoginAttempt=previous;}
});
