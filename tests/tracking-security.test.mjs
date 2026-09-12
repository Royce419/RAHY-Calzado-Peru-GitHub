import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
let customer=null, queries=[];
globalThis.trackingMocks={customerIdFromRequest:()=>customer,ensureOrdersTable:async()=>{},getDb:()=>async(parts,...values)=>{queries.push({sql:parts.join('?'),values});return [];}};
async function load(path){let code=ts.transpileModule(await readFile(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;code=code.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}=globalThis.trackingMocks;`);return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));}
const tracking=await load('../app/api/seguimiento/route.ts');
const upload=await load('../app/api/seguimiento/comprobante/route.ts');
test('anonymous users cannot read tracking or upload a receipt, even with a DNI',async()=>{customer=null;queries=[];for(const api of [tracking,upload])assert.equal((await api.POST(new Request('https://example.com',{method:'POST',body:JSON.stringify({dni:'12345678'})}))).status,401);assert.equal(queries.length,0);});
test('tracking checks the signed-in customer against the order DNI',async()=>{customer='customer-id';queries=[];const response=await tracking.POST(new Request('https://example.com',{method:'POST',body:JSON.stringify({dni:'87654321'})}));assert.equal(response.status,404);assert.match(queries[0].sql,/EXISTS.*c.id=.*c.dni=rahy_orders.dni/);assert.deepEqual(queries[0].values,['87654321','customer-id']);});
