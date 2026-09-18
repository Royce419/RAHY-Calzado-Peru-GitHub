import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import ts from "typescript";
const source=await readFile(new URL("../app/api/admin/login/route.ts",import.meta.url),"utf8");
let cookies,owner=true,passwordValid=true,staffReads=0,schemaChecks=0;
globalThis.ownerLoginMocks={
 isOwnerCustomer:()=>owner,
 ensureCustomersTable:async()=>{schemaChecks++;},
 getDb:()=>async(parts)=>{if(parts.join("").includes("rahy_staff")){staffReads++;return [];}return [{id:"owner",email:"owner@example.com",password_hash:"hash",password_salt:"salt"}];},
 ensureStaff:async()=>{},newStaffSession:async()=>"staff-token",STAFF_COOKIE:"staff",
 CUSTOMER_COOKIE:"customer",customerCookieOptions:{httpOnly:true},customerSessionValue:()=>"signed-owner",
 validCustomerPassword:()=>passwordValid,ADMIN_COOKIE:"admin",adminCookieValue:()=>"legacy",validAdminPassword:()=>false,
 clearLoginFailures:async()=>{},loginRateStatus:async()=>({blocked:false,key:"test"}),recordLoginFailure:async()=>{},
 NextResponse:{redirect:(url,status)=>{cookies=new Map();return {url:String(url),status,cookies:{set:(name,value)=>cookies.set(name,value)},headers:new Headers()};}},
};
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}=globalThis.ownerLoginMocks;`);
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
