import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {parseComplaint} from '../lib/complaints.ts';

const valid={fullName:'Cliente Prueba',documentType:'DNI',document:'12345678',address:'Domicilio de prueba',email:'cliente@example.com',phone:'999999999',kind:'Reclamo',productType:'Producto',product:'Botín Holton',amount:'179.00',order:'701340',detail:'La talla recibida es distinta.',request:'Solicito cambio de talla.',minor:false,accepted:true,requestKey:'f33ea1a7-b4e1-4e96-8a32-cd3e35fcfa75'};
test('complaints preserve the consumer request and accept complaints without order numbers',()=>{
 assert.equal(parseComplaint(valid).request,valid.request);
 assert.equal(parseComplaint({...valid,kind:'Queja',order:'',amount:''}).kind,'Queja');
 assert.equal(parseComplaint({...valid,documentType:'Pasaporte',document:'AB12345'}).document,'AB12345');
});
test('server validates required fields, enums, lengths, amount and minor representative',()=>{
 for(const change of [{document:'12'},{documentType:'Otro'},{email:'bad'},{phone:'abc'},{amount:'-1'},{amount:'1.001'},{amount:'Infinity'},{kind:'Otro'},{productType:'Otro'},{detail:''},{request:'x'.repeat(3001)},{minor:true},{accepted:false}])assert.throws(()=>parseComplaint({...valid,...change}));
 for(const value of [null,[],{},'bad'])assert.throws(()=>parseComplaint(value));
 assert.equal(parseComplaint({...valid,minor:true,representative:'Padre: nombre, DNI y contacto'}).minor,true);
});

function endpoint({blocked=false,fail=false,maxAttempts=Infinity,conflict=false}={}){
 let writes=0,attempts=0;
 const sql=async(parts)=>{writes++;if(fail)throw Error('database');assert.match(parts.join('?'),/WHERE rahy_complaints.data=EXCLUDED.data/);if(conflict)return [];return [{number:12,created_at:'2026-09-19T17:00:00Z',data:parseComplaint(valid),provider:{name:'RAHY'}}];};
 const source=readFileSync(new URL('../app/api/reclamaciones/route.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const dependencies={'../../../db':{getDb:()=>sql},'../../../lib/complaints':{parseComplaint},'../../../lib/complaints-server':{complaintProvider:()=>({name:'RAHY'}),ensureComplaintsTable:async()=>{}},'../../../lib/login-rate-limit':{reserveLoginAttempt:async()=>({blocked:blocked||++attempts>maxAttempts,key:'key',retryAfter:60})}};
 const exports={};vm.runInNewContext(code,{exports,Response,URL,require:name=>{
 if(name.endsWith('/request-security'))return securityRequestMocks;
 if(name.endsWith('/security-log'))return securityLogMocks;
 if(name.endsWith('/receipt-validation'))return securityReceiptMocks;
 if(name.endsWith('/receipt-download'))return securityDownloadMocks;assert.ok(dependencies[name]);return dependencies[name];}});
 return {post:(body=valid,origin='https://rahy.test')=>exports.POST(new Request('https://rahy.test/api/reclamaciones',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)})),writes:()=>writes};
}
test('API returns a numbered receipt only after persistence',async()=>{
 const api=endpoint();const response=await api.post();assert.equal(response.status,201);
 const result=await response.json();assert.equal(result.number,'LR-000012');assert.equal(result.data.request,valid.request);assert.equal(api.writes(),1);assert.equal(response.headers.get('cache-control'),'no-store');
 const failed=await endpoint({fail:true}).post();assert.equal(failed.status,503);assert.ok((await failed.json()).error);
});
test('API rejects invalid input, foreign origin and rate-limited submissions before saving',async()=>{
 const api=endpoint();assert.equal((await api.post({...valid,email:'bad'})).status,400);assert.equal((await api.post({...valid,requestKey:'bad'})).status,400);assert.equal((await api.post(valid,'https://foreign.test')).status,403);assert.equal(api.writes(),0);
 const limited=endpoint({blocked:true});assert.equal((await limited.post()).status,429);assert.equal(limited.writes(),0);
});

test('parallel complaints reserve a rate-limit slot before saving',async()=>{
 const api=endpoint({maxAttempts:5});
 const responses=await Promise.all(Array.from({length:20},()=>api.post()));
 assert.equal(responses.filter(response=>response.status===201).length,5);
 assert.equal(responses.filter(response=>response.status===429).length,15);
 assert.equal(api.writes(),5);
});

test('a complaint retry with different data returns no previous consumer data',async()=>{
 const response=await endpoint({conflict:true}).post();
 assert.equal(response.status,409);
 const result=await response.json();assert.equal(result.data,undefined);assert.equal(result.number,undefined);
});
