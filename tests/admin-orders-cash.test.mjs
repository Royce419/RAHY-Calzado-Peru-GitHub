import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { dailyCash,dailySalesSummary,limaDay } from '../lib/daily-cash.ts';

function endpoint(authorized,listOrders) {
 const source=readFileSync(new URL('../app/api/admin/orders/cash/route.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const exports={};
 vm.runInNewContext(code,{exports,Response,URL,require:name=>name.endsWith('/db')?{listCashOrders:listOrders}:name.endsWith('/admin-auth')?{isAdminRequest:()=>authorized}:{dailyCash,dailySalesSummary,limaDay}});
 return exports.GET;
}
test('cash API separates sales and collections and includes payments for old and cancelled orders',async()=>{
 const orders=[
  {id:'old',full_name:'Cliente',created_at:'2026-09-01T12:00:00Z',status:'Debe',total_cents:18900,payments:[{amount:50,at:'2026-09-13T04:00:00Z'}]},
  {id:'new',full_name:'Cliente',created_at:'2026-09-12T12:00:00Z',status:'Debe',total_cents:19900,payments:[{amount:100,kind:'Adelanto',at:'2026-09-12T12:00:00Z'}]},
  {id:'cancelled',full_name:'Cliente',created_at:'2026-09-12T12:00:00Z',status:'Anulado',total_cents:18900,payments:[{amount:40,at:'2026-09-12T13:00:00Z'}]},
 ];
 const response=await endpoint(true,async()=>orders)(new Request('https://example.test/api/admin/orders/cash?date=2026-09-12'));
 const data=await response.json();
 assert.equal(data.total,19000);assert.equal(data.salesCents,19900);assert.equal(data.salesCount,1);
 assert.equal(data.entries.length,3);assert.equal(response.headers.get('cache-control'),'private, no-store');
});
test('cash API rejects unauthorized callers and invalid dates without reading orders',async()=>{
 const list=()=>assert.fail('Must not read the database');
 assert.equal((await endpoint(false,list)(new Request('https://example.test/api/admin/orders/cash'))).status,403);
 for(const date of ['12/09/2026','2026-02-30'])assert.equal((await endpoint(true,list)(new Request(`https://example.test/api/admin/orders/cash?date=${date}`))).status,400);
});
