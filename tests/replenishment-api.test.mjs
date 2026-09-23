import {catalogColorName} from "../lib/catalog-color.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {replenishmentReport} from '../lib/replenishment.ts';
const code=ts.transpileModule(readFileSync(new URL('../app/api/admin/inventory/replenishment/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function api(authorized,orders,stock){
 const exports={};
 const sql=async(parts)=>{assert.doesNotMatch(parts.join(''),/LIMIT/i);return stock;};
 const deps={catalogColorName,isAdminRequest:async()=>authorized,listReplenishmentOrders:async()=>orders,ensureInventoryTable:async()=>{},getDb:()=>sql,manualOrderCatalog:[{id:178,code:'020',model:'TUNDRA',gender:'Hombre'}],fullCatalog:async()=>[{id:178,code:"020",model:"TUNDRA",gender:"Hombre"}],baseProductId:id=>id,replenishmentReport};
 vm.runInNewContext(code,{exports,URL,Response,require:()=>deps});return exports.GET;
}
test('replenishment endpoint reads inventory beyond the first 500 records',async()=>{
 const stock=Array.from({length:501},(_,i)=>({product_id:178,color:`Color ${i}`,size:41.5,stock:2}));
 const orders=[{created_at:new Date().toISOString(),status:'Debe',shipping_status:'Empacado',items_json:JSON.stringify([{productId:178,color:'Color 500',size:41.5,quantity:3}])}];
 const response=await api(true,orders,stock)(new Request('https://example.test/api/admin/inventory/replenishment?days=7&coverage=14'));
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
 const report=await response.json();assert.equal(report.rows[0].stock,2);assert.equal(report.rows[0].suggested,4);
});
test('replenishment rejects unauthorized or invalid requests',async()=>{
 assert.equal((await api(false,[],[])(new Request('https://example.test/api/admin/inventory/replenishment'))).status,403);
 for(const query of ['days=1','days=NaN','coverage=0','coverage=1.5','coverage=91'])assert.equal((await api(true,[],[])(new Request('https://example.test/api/admin/inventory/replenishment?'+query))).status,400);
});
