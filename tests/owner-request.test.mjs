import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import ts from "typescript";
import {isOwnerCustomer} from "../lib/owner-access.ts";
import {customerIdFromRequest,customerSessionValue,CUSTOMER_COOKIE} from "../lib/customer-auth.ts";

const accounts = new Map([
 ["esleyter-account",{id:"esleyter-account",email:"esleytergomez@gmail.com"}],
 ["luzmaria-account",{id:"luzmaria-account",email:"luzmariavegabermudo@gmail.com"}],
 ["customer-account",{id:"customer-account",email:"customer@gmail.com"}],
]);
globalThis.ownerRequestMocks = {
 customerIdFromRequest,isOwnerCustomer,ensureCustomersTable:async()=>{},
 getDb:()=>async(_parts,id)=>accounts.has(id)?[accounts.get(id)]:[],
};
const source=await readFile(new URL("../lib/owner-request.ts",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}=globalThis.ownerRequestMocks;`);
const {ownerRequest}=await import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));

test("server accepts each administrator's signed session and rejects other accounts",async(t)=>{
 const previous=process.env.CUSTOMER_SESSION_SECRET;
 process.env.CUSTOMER_SESSION_SECRET="test-only-secret";
 t.after(()=>{if(previous===undefined)delete process.env.CUSTOMER_SESSION_SECRET;else process.env.CUSTOMER_SESSION_SECRET=previous;});
 const request=(token)=>new Request("http://localhost/administrador",{headers:{cookie:`${CUSTOMER_COOKIE}=${token}`}});
 for(const id of ["esleyter-account","luzmaria-account"]){
  assert.equal(await ownerRequest(request(customerSessionValue(id))),true);
 }
 for(const id of ["customer-account","missing-account"]){
  assert.equal(await ownerRequest(request(customerSessionValue(id))),false);
 }
 assert.equal(await ownerRequest(request("")),false);
 assert.equal(await ownerRequest(request(customerSessionValue("esleyter-account")+"tampered")),false);
});
