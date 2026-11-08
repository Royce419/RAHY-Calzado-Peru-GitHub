import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import ts from "typescript";
const source=await readFile(new URL("../app/api/admin/login/route.ts",import.meta.url),"utf8");
let cookies,cookieOptions,owner=true,passwordValid=true,staffReads=0,schemaChecks=0,sessionMaxAge;
globalThis.ownerLoginMocks={
 revokeRequestSessions:async()=>{},SESSION_COOKIES:{admin:"admin",customer:"customer",staff:"staff"},
 ADMIN_SESSION_MAX_AGE:30*24*60*60,
 isOwnerCustomer:()=>owner,
 ensureCustomersTable:async()=>{schemaChecks++;},
 getDb:()=>async(parts)=>{if(parts.join("").includes("rahy_staff")){staffReads++;return [];}return [{id:"owner",email:"owner@example.com",password_hash:"hash",password_salt:"salt"}];},
 ensureStaff:async()=>{},newStaffSession:async()=>"staff-token",STAFF_COOKIE:"staff",
 CUSTOMER_COOKIE:"customer",customerCookieOptions:{httpOnly:true},customerSessionValue:(_id,maxAge)=>{sessionMaxAge=maxAge;return "signed-owner";},
 validCustomerPassword:()=>passwordValid,ADMIN_COOKIE:"admin",adminCookieValue:()=>"legacy",validAdminPassword:()=>false,
 clearLoginFailures:async()=>{},reserveLoginAttempt:async()=>({blocked:false,key:"test"}),recordLoginFailure:async()=>{},
 NextResponse:{redirect:(url,status)=>{cookies=new Map();cookieOptions=new Map();return {url:String(url),status,cookies:{set:(name,value,options)=>{cookies.set(name,value);cookieOptions.set(name,options);}},headers:new Headers()};}},
};
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.ownerLoginMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);
const {POST}=await import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));
function request(query=""){const form=new FormData();form.set("email","owner@example.com");form.set("password","password");return new Request("http://localhost/api/admin/login"+query,{method:"POST",body:form});}
test("owner login uses the bound customer account and does not require a staff record",async()=>{
 owner=true;passwordValid=true;staffReads=0;
 const response=await POST(request());
 assert.match(response.url,/admin-pedidos/);
 assert.equal(cookies.get("customer"),"signed-owner");
 assert.equal(cookies.get("admin"),"");
 assert.equal(staffReads,0);
 assert.equal(schemaChecks,0);
 assert.equal(cookieOptions.get("customer").maxAge,30*24*60*60);
 assert.equal(sessionMaxAge,30*24*60*60);
});
test("ordinary customers and invalid passwords cannot receive an owner session",async()=>{
 for(const values of [[false,true],[true,false]]){
 [owner,passwordValid]=values;
 const response=await POST(request());
 assert.match(response.url,/error=1/);
 assert.equal(cookies.has("customer"),false);
 }
});

test("login keeps a scanned order through success and password errors without accepting redirect URLs",async()=>{
 owner=true;passwordValid=true;
 assert.equal(new URL((await POST(request('?pedido=701311'))).url).searchParams.get('pedido'),'701311');
 passwordValid=false;
 const failed=new URL((await POST(request('?pedido=701311'))).url);assert.equal(failed.pathname,'/admin-login');assert.equal(failed.searchParams.get('pedido'),'701311');
 passwordValid=true;
 assert.equal(new URL((await POST(request('?pedido=https://evil.test'))).url).searchParams.has('pedido'),false);
});

test('mobile login returns to the mobile view and preserves it after a password error',async()=>{
 owner=true;passwordValid=true;
 assert.equal(new URL((await POST(request('?vista=movil'))).url).pathname,'/admin-pedidos/movil');
 passwordValid=false;
 const failed=new URL((await POST(request('?vista=movil'))).url);
 assert.equal(failed.pathname,'/admin-login');assert.equal(failed.searchParams.get('vista'),'movil');
 passwordValid=true;
 assert.equal(new URL((await POST(request('?vista=https://evil.test'))).url).pathname,'/admin-pedidos');
});

test('call invitations preserve the selected room through login and reject arbitrary destinations',async()=>{
 owner=true;passwordValid=true;
 for(const room of ['equipo','ventas','reunion']){
  const destination=new URL((await POST(request(`?vista=llamadas&sala=${room}`))).url);
  assert.equal(destination.pathname,'/admin-pedidos/llamadas');
  assert.equal(destination.searchParams.get('sala'),room);
 }
 passwordValid=false;
 const failed=new URL((await POST(request('?vista=llamadas&sala=ventas'))).url);
 assert.equal(failed.pathname,'/admin-login');assert.equal(failed.searchParams.get('vista'),'llamadas');assert.equal(failed.searchParams.get('sala'),'ventas');
 passwordValid=true;
 const invalid=new URL((await POST(request('?vista=llamadas&sala=https://evil.test'))).url);
 assert.equal(invalid.origin,'http://localhost');assert.equal(invalid.searchParams.get('sala'),'equipo');
});

test("password and staff logins persist for 30 days with protected cookies",async()=>{
 const mocks=globalThis.ownerLoginMocks;
 const oldDb=mocks.getDb;
 const oldPassword=mocks.validAdminPassword;
 try{
  mocks.validAdminPassword=()=>true;
  mocks.getDb=()=>async(parts)=>parts.join("").includes("rahy_staff")?[{id:"worker",password_hash:"hash",password_salt:"salt"}]:[];
  for(const staff of [false,true]){
   const form=new FormData();form.set("password","password");if(staff)form.set("email","worker@example.com");
   // Re-import with the updated authentication mocks.
   const {POST:login}=await import("data:text/javascript;base64,"+Buffer.from(compiled+`\n// ${staff}`).toString("base64"));
   await login(new Request("http://localhost/api/admin/login",{method:"POST",body:form}));
   const options=cookieOptions.get(staff?"staff":"admin");
   assert.equal(options.maxAge,30*24*60*60);
   assert.equal(options.httpOnly,true);
   assert.equal(options.sameSite,"strict");
   assert.equal(options.path,"/");
   assert.equal(cookies.get(staff?"staff":"admin"),staff?"staff-token":"legacy");
  }
 }finally{mocks.getDb=oldDb;mocks.validAdminPassword=oldPassword;}
});
