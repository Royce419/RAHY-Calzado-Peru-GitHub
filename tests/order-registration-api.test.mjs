import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {registrationItemsKey} from '../lib/order-registration.ts';
import {adminOrderData} from '../lib/admin-order-data.ts';
const code=ts.transpileModule(readFileSync(new URL('../app/api/admin/orders/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const item={productId:37,color:'Rosado',size:37.5,quantity:1};
const saved={id:'701999',created_at:'2026-09-12T12:00:00Z',items_json:JSON.stringify([item]),total_cents:14900,balance_cents:9900,status:'Debe',shipping_status:'Empacado',full_name:'Cliente',dni:'12345678',phone:'999999999'};
function setup({prior=[],recent=[],stock=3,authorized=true,conflict=false}={}){
 let uploads=0,transactions=0;const queries=[];
 const sql=(strings,...values)=>{const text=strings.join('?');queries.push({text,values});
  if(text.includes('SELECT * FROM rahy_orders'))return Promise.resolve(conflict&&transactions?[saved]:prior);
  if(text.includes('SELECT id, items_json'))return Promise.resolve(recent);
  if(text.includes('SELECT stock'))return Promise.resolve([{stock}]);
  if(text.includes('SELECT id FROM rahy_customers'))return Promise.resolve([]);
  return Promise.resolve([]);
 };
 sql.transaction=async()=>{transactions++;return [conflict?[]:[{id:'702000'}],[]];};
 const exports={};
 vm.runInNewContext(code,{exports,Response,URL,Request,FormData,File,crypto,console,process:{env:{}},require:name=>{
  if(name.endsWith('/admin-auth'))return {isAdminRequest:async()=>authorized};
  if(name.endsWith('/order-registration'))return {registrationItemsKey};
  if(name.endsWith('/admin-order-data'))return {adminOrderData};
  if(name.endsWith('/staff-auth'))return {staffFromRequest:async()=>null};
  if(name.endsWith('/order-audit'))return {auditedOrderDb:async()=>sql};
  if(name.endsWith('/db'))return {ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{},ensureCustomersTable:async()=>{}};
  if(name.endsWith('/catalog'))return {fullCatalog:async()=>[{id:37,code:'255 D',model:'Intruder Dama',price:149,colors:[{name:'Rosado',hex:'#123'}]}]};
  if(name.endsWith('/shoe-size'))return {isValidShoeSize:size=>size>=30&&size<=50&&size*2%1===0};
  if(name==='@vercel/blob')return {put:async()=>{uploads++;return {url:'https://example.test/proof.png'};},del:async()=>{}};
  return {};
 }});
 async function request(items=[item],extra={}){const form=new FormData();for(const [key,value]of Object.entries({fullName:'Cliente Prueba',dni:'12345678',phone:'999999999',shalomAgency:'Agencia Lima',items:JSON.stringify(items),initialPayment:'50',requestKey:'11111111-1111-4111-8111-111111111111',...extra}))form.set(key,value);form.set('yapeProof',new File(['proof'],'proof.png',{type:'image/png'}));return exports.POST(new Request('https://example.test/api/admin/orders',{method:'POST',body:form}));}
 return {request,queries,get uploads(){return uploads;},get transactions(){return transactions;}};
}
test('retry recovers existing order without another upload, stock decrement or insert',async()=>{
 const endpoint=setup({prior:[saved]});const r=await endpoint.request(),body=await r.json();assert.equal(r.status,200);assert.equal(body.replayed,true);assert.equal(body.order.id,saved.id);assert.equal(endpoint.uploads,0);assert.equal(endpoint.transactions,0);
});
test('same client and cart require explicit override; different shoes do not interrupt repeat customers',async()=>{
 const endpoint=setup({recent:[{id:'701111',items_json:JSON.stringify([item])}]});const r=await endpoint.request();assert.equal(r.status,409);assert.equal((await r.json()).duplicate,true);assert.equal(endpoint.uploads,0);
 const recentQuery=endpoint.queries.find(q=>q.text.includes('SELECT id, items_json')).text;assert.match(recentQuery,/cancelled_at IS NULL/);assert.match(recentQuery,/24 hours/);
 assert.equal((await endpoint.request([item],{allowDuplicate:'yes'})).status,201);
 assert.equal((await setup({recent:[{id:'701111',items_json:JSON.stringify([{...item,color:'Negro'}])}]}).request()).status,201);
});
test('stock checks aggregate split rows before accepting a sale and use one reservation per variant',async()=>{
 const insufficient=setup({stock:1});assert.equal((await insufficient.request([item,item])).status,409);assert.equal(insufficient.uploads,0);
 const endpoint=setup({stock:3});assert.equal((await endpoint.request([item,item])).status,201);const updates=endpoint.queries.filter(q=>q.text.startsWith('UPDATE rahy_inventory'));
 assert.equal(updates.length,1);assert.equal(updates[0].values[0],2);assert.equal(updates[0].values[1],2);
});
test('a simultaneous request-key conflict recovers the winning order',async()=>{
 const endpoint=setup({conflict:true});const response=await endpoint.request();const body=await response.json();assert.equal(response.status,200);assert.equal(body.replayed,true);assert.equal(body.order.id,saved.id);
});
test('unauthorized requests cannot access registration',async()=>{const endpoint=setup({authorized:false});assert.equal((await endpoint.request()).status,403);assert.equal(endpoint.queries.length,0);assert.equal(endpoint.uploads,0);});
