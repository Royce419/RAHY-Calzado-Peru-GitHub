import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import * as catalogColors from "../lib/catalog-color.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {registrationItemsKey} from '../lib/order-registration.ts';
import {adminOrderData} from '../lib/admin-order-data.ts';
const code=ts.transpileModule(readFileSync(new URL('../app/api/admin/orders/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const item={productId:37,color:'Palo rosa',size:37.5,quantity:1};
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
 if(name.endsWith('/schedule-owner-push'))return {scheduleOwnerPush:()=>{}};
 if(name.endsWith('/request-security'))return securityRequestMocks;
 if(name.endsWith('/security-log'))return securityLogMocks;
 if(name.endsWith('/receipt-validation'))return securityReceiptMocks;
 if(name.endsWith('/receipt-download'))return securityDownloadMocks;
  if(name.endsWith('/catalog-color'))return catalogColors;
  if(name.endsWith('/admin-auth'))return {isAdminRequest:async()=>authorized};
  if(name.endsWith('/order-registration'))return {registrationItemsKey};
  if(name.endsWith('/admin-order-data'))return {adminOrderData};
  if(name.endsWith('/staff-auth'))return {staffFromRequest:async()=>null};
  if(name.endsWith('/order-audit'))return {auditedOrderDb:async()=>sql};
  if(name.endsWith('/db'))return {ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{},ensureCustomersTable:async()=>{}};
  if(name.endsWith('/catalog'))return {fullCatalog:async()=>[{id:37,code:'255 D',model:'Intruder Dama',price:149,colors:[{name:'Palo rosa',hex:'#123'}]},{id:30,code:'083',model:'CHELSE BOOST',price:159,colors:[{name:'Arena',hex:'#cbb994'},{name:'Negro y blanco',hex:'#242424'}]}]};
  if(name.endsWith('/shoe-size'))return {isValidShoeSize:size=>size>=30&&size<=50&&size*2%1===0};
  if(name.endsWith('/order-destination'))return {orderDestination:()=>({country:'',department:'',province:'',district:'',agencyId:null,latitude:null,longitude:null,source:'manual'})};
  if(name.endsWith('/receipt-storage'))return {putReceipt:async()=>{uploads++;return {url:'https://example.test/proof.png'};},deleteReceipt:async()=>{}};
  return {};
 }});
 async function request(items=[item],extra={}){const form=new FormData();for(const [key,value]of Object.entries({fullName:'Cliente Prueba',dni:'12345678',phone:'999999999',shalomAgency:'Agencia Lima',items:JSON.stringify(items),initialPayment:'50',requestKey:'11111111-1111-4111-8111-111111111111',...extra}))form.set(key,value);form.set('yapeProof',new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])],'proof.png',{type:'image/png'}));return exports.POST(new Request('https://example.test/api/admin/orders',{method:'POST',body:form}));}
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

test('registration saves the agreed price per pair and calculates total and balance in cents',async()=>{
 const endpoint=setup();const response=await endpoint.request([{...item,quantity:2,price:'129.90'}]);
 assert.equal(response.status,201);const {order}=await response.json();
 assert.equal(order.products[0].price,129.90);assert.equal(order.total,259.80);assert.equal(order.balance,209.80);
 const insert=endpoint.queries.find(query=>query.text.includes('INSERT INTO rahy_orders'));
 assert.ok(insert.values.includes(25980));assert.ok(insert.values.includes(20980));
 assert.ok(insert.values.some(value=>typeof value==='string'&&value.includes('"price":129.9')));
});

test('same shoes may have different agreed prices, while stock is reserved together',async()=>{
 const endpoint=setup();const response=await endpoint.request([{...item,price:120},{...item,price:130}]);
 assert.equal(response.status,201);const {order}=await response.json();assert.equal(order.total,250);
 assert.deepEqual(order.products.map(product=>product.price),[120,130]);
 const updates=endpoint.queries.filter(query=>query.text.startsWith('UPDATE rahy_inventory'));
 assert.equal(updates.length,1);assert.equal(updates[0].values[0],2);
});

test('invalid prices and excessive totals are rejected before uploads or writes',async()=>{
 for(const price of ['',0,-1,'abc',null,true,{},1.001,1000001]){
  const endpoint=setup();assert.equal((await endpoint.request([{...item,price}])).status,400,String(price));
  assert.equal(endpoint.uploads,0);assert.equal(endpoint.transactions,0);
 }
 const endpoint=setup();assert.equal((await endpoint.request([{...item,price:1000000,quantity:100}])).status,400);
 assert.equal(endpoint.uploads,0);
});

test('older clients retain catalog prices and received amount cannot exceed the agreed total',async()=>{
 const response=await setup().request();assert.equal((await response.json()).order.total,149);
 const endpoint=setup();assert.equal((await endpoint.request([{...item,price:40}])).status,400);assert.equal(endpoint.uploads,0);
 const paid=await setup().request([{...item,price:50}]);const {order}=await paid.json();
 assert.equal(order.total,50);assert.equal(order.balance,0);assert.equal(order.paymentStatus,'Pago concluido');
});

test('083 Arena and legacy Beige reserve the same existing stock and save the current color name',async()=>{
 const endpoint=setup({stock:3});
 const response=await endpoint.request([{productId:30,color:'Arena',size:40,quantity:1},{productId:30,color:'Beige',size:40,quantity:1}]);
 assert.equal(response.status,201);const {order}=await response.json();
 assert.deepEqual(order.products.map(p=>p.color),['Arena','Arena']);
 const checks=endpoint.queries.filter(q=>q.text.includes('SELECT stock'));
 assert.equal(checks.length,1);assert.deepEqual(checks[0].values,[30,'Beige',40]);
 const updates=endpoint.queries.filter(q=>q.text.startsWith('UPDATE rahy_inventory'));
 assert.equal(updates.length,1);assert.ok(updates[0].values.includes('Beige'));
 assert.equal(updates[0].values[0],2);
 const empty=setup({stock:0});assert.equal((await empty.request([{productId:30,color:'Arena',size:40,quantity:1}])).status,409);
});
