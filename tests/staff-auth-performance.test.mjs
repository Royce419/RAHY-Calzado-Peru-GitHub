import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import ts from "typescript";
let queries=0,ddl=0,probes=0,active=true;
globalThis.staffPerfDb=()=>async(parts)=>{
 if(parts.join("").includes("LIMIT 0")){probes++;return [];}
 if(parts.join("").startsWith("CREATE")){ddl++;return [];}
 queries++;return active?[{id:"one",name:"Ana",email:"ana@example.com",role:"operator"}]:[];
};
const source=await readFile(new URL("../lib/staff-auth.ts",import.meta.url),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import \{ getDb \} from ["'].*?["'];/,'const getDb=globalThis.staffPerfDb;');
const {staffFromRequest}=await import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));
test("reuses work within a request but rechecks revocation on the next request",async()=>{
 const req=()=>new Request("http://localhost",{headers:{cookie:"rahy_staff_session=test-token"}});
 const first=req();
 await Promise.all([staffFromRequest(first),staffFromRequest(first)]);
 assert.equal(ddl,0);assert.equal(queries,1);assert.equal(probes,1);
 active=false;
 assert.equal(await staffFromRequest(req()),null);
 assert.equal(ddl,0);assert.equal(queries,2);
});
