import {orderDestination} from "../lib/order-destination.ts";
import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import * as catalogColors from "../lib/catalog-color.ts";
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {adminOrderData} from '../lib/admin-order-data.ts';
import {isValidShoeSize} from '../lib/shoe-size.ts';
import {validReviewQuantities,dispatchReady} from '../lib/order-operations.ts';
import {dailyCash} from '../lib/daily-cash.ts';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
const db=new PGlite();
await db.exec(`CREATE TABLE rahy_orders (
 id TEXT PRIMARY KEY,legacy_id TEXT,created_at TIMESTAMPTZ DEFAULT NOW(),full_name TEXT,dni TEXT,phone TEXT,
 shalom_agency TEXT,
 destination_country TEXT NOT NULL DEFAULT '',destination_department TEXT NOT NULL DEFAULT '',
 destination_province TEXT NOT NULL DEFAULT '',destination_district TEXT NOT NULL DEFAULT '',
 destination_agency_id INTEGER,destination_latitude DOUBLE PRECISION,destination_longitude DOUBLE PRECISION,
 destination_source TEXT NOT NULL DEFAULT 'manual',proof_url TEXT,proof_key TEXT,proof_name TEXT,proof_type TEXT,items_json TEXT,total_cents INTEGER,
 balance_cents INTEGER,status TEXT,shipping_status TEXT,balance_status TEXT,tracking_number TEXT,seller TEXT,
 admin_notes TEXT,pickup_code TEXT,status_history JSONB,payments JSONB DEFAULT '[]',balance_proof_key TEXT,
 request_key TEXT,customer_id UUID,preparation JSONB NOT NULL DEFAULT '{}');
 CREATE UNIQUE INDEX requests ON rahy_orders(request_key) WHERE request_key IS NOT NULL;
 CREATE TABLE rahy_customers(id UUID,dni TEXT);
 CREATE TABLE rahy_inventory(product_id INTEGER,color TEXT,size NUMERIC,stock INTEGER,updated_at TIMESTAMPTZ);`);
function query(text,values=[]){return {text,values,then(resolve,reject){return db.query(text,values).then(result=>result.rows).then(resolve,reject);}};}
function sql(parts,...values){return query(parts.reduce((text,part,i)=>text+(i?'$'+i:'')+part,''),values);}
sql.query=text=>query(text);
sql.transaction=async queries=>{
 await db.exec('BEGIN');
 try {const result=[];for(const q of queries)result.push((await db.query(q.text,q.values)).rows);await db.exec('COMMIT');return result;}
 catch(cause){await db.exec('ROLLBACK');throw cause;}
};
let allowed=true;
const catalog=[{id:178,code:'020',model:'TUNDRA',price:189,gender:'Hombre',category:'Botines',image:'/test.jpg',colors:[{name:'Nuez',hex:'#654321'},{name:'Marrón',hex:'#432100'}]}];
const scheduledPushes=[];
globalThis.warehouseMocks={scheduleOwnerPush:(id,kind='payment')=>scheduledPushes.push({id,kind}),...catalogColors,orderDestination,
 validReviewQuantities,dispatchReady,getDb:()=>sql,ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{},ensureCustomersTable:async()=>{},
 staffFromRequest:async()=>({id:'ana',name:'Ana',role:'operator'}),ownerRequest:async()=>false,
 customerIdFromRequest:()=>null,isAdminRequest:async()=>allowed,adminOrderData,isValidShoeSize,manualOrderCatalog:catalog,fullCatalog:async()=>catalog,
 findOrder:async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0],
 putReceipt:async key=>({url:`https://example.test/${key}`}),deleteReceipt:async()=>{},
};
async function moduleAt(path){
 const source=await readFile(new URL(path,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.warehouseMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);
 return import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
}
const audit=await moduleAt('../lib/order-audit.ts');Object.assign(globalThis.warehouseMocks,audit);
const preparation=await moduleAt('../app/api/admin/orders/preparation/route.ts');
const admin=await moduleAt('../app/api/admin/orders/route.ts');
const prepare=(id,separated,version)=>preparation.PATCH(new Request('http://localhost/api/admin/orders/preparation',{method:'PATCH',body:JSON.stringify({id,separated,version,by:'Nombre falsificado'})}));
const patch=(id,body)=>admin.PATCH(new Request(`http://localhost/api/admin/orders?id=${id}`,{method:'PATCH',body:JSON.stringify(body)}));
const product={productId:178,code:'020',model:'TUNDRA',color:'Nuez',size:41.5,quantity:1,price:189};
const read=async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0];

test('warehouse preparation and payment recording persist atomically in PostgreSQL',async t=>{
 await audit.ensureOrderAudit();
 await sql`INSERT INTO rahy_orders(id,full_name,items_json,status,shipping_status,balance_cents,total_cents) VALUES('1','Cliente',${JSON.stringify([product])},'Debe','Empacado',13900,18900)`;
 await t.test('uses the signed-in author, records time and audits preparation',async()=>{
  const response=await prepare('1',true,0);assert.equal(response.status,200);
  const data=await response.json();assert.equal(data.order.preparation.by,'Ana');assert.equal(data.order.preparation.version,1);
  assert.ok(Date.parse(data.order.preparation.at));assert.equal((await read('1')).preparation.separated,true);
  const history=await sql`SELECT * FROM rahy_order_audit WHERE order_id='1' ORDER BY id DESC`;
  assert.equal(history[0].actor.name,'Ana');assert.equal(history[0].after_data.preparacion.separated,true);
 });
 await t.test('stale workers cannot overwrite a newer preparation',async()=>{
  assert.equal((await prepare('1',false,0)).status,409);
  assert.equal((await read('1')).preparation.separated,true);
 });
 const edit={fullName:'Cliente Prueba',dni:'12345678',phone:'900000000',shalomAgency:'Chile',seller:'Ana',adminNotes:'Nota nueva',items:[{productId:178,color:'Nuez',size:41.5,quantity:1}]};
 await t.test('notes and address edits retain the preparation even with reordered product fields',async()=>{
  const response=await patch('1',{edit});assert.equal(response.status,200,await response.clone().text());
  assert.equal((await response.json()).order.preparation.separated,true);
  const destination=await read('1');
  assert.equal(destination.destination_country,'Chile');
  assert.equal(destination.destination_source,'country');
  assert.equal(destination.destination_agency_id,null);
  assert.equal(destination.destination_latitude,orderDestination('Chile').latitude);
  assert.equal(destination.destination_longitude,orderDestination('Chile').longitude);
 });
 await t.test('changing the size resets preparation and rejects the prior version',async()=>{
  assert.equal((await patch('1',{edit:{...edit,items:[{...edit.items[0],size:42}]}})).status,200);
  const row=await read('1');assert.equal(row.preparation.separated,false);assert.equal(row.preparation.version,2);
  assert.equal((await prepare('1',true,1)).status,409);
  assert.equal((await prepare('1',true,2)).status,200);
 });
 await t.test('changing the color also requires separating again',async()=>{
  assert.equal((await patch('1',{recolor:{productId:178,color:'Nuez',size:42,toColor:'Marrón'}})).status,200);
  assert.equal((await read('1')).preparation.separated,false);
 });
 await t.test('shipped, cancelled and incomplete orders cannot be marked separated',async()=>{
  await sql`UPDATE rahy_orders SET shipping_status='Enviado' WHERE id='1'`;
  assert.equal((await prepare('1',true,4)).status,409);
  await sql`INSERT INTO rahy_orders(id,items_json,status,shipping_status) VALUES('empty','[]','Debe','Empacado')`;
  assert.equal((await prepare('empty',true,0)).status,400);
  await sql`INSERT INTO rahy_orders(id,items_json,status,shipping_status,cancelled_at) VALUES('cancelled',${JSON.stringify([product])},'Anulado','Empacado',NOW())`;
  assert.equal((await prepare('cancelled',true,0)).status,409);
 });
 await t.test('legacy partial payments record a dated movement and reject overpayments',async()=>{
  assert.equal((await patch('1',{partialPayment:39.90})).status,200);
  const row=await read('1');assert.equal(row.payments[0].amount,39.90);assert.equal(row.balance_cents,9910);
  assert.equal((await patch('1',{partialPayment:200})).status,400);
  assert.equal((await read('1')).payments.length,1);
 });
 await t.test('new registrations record the entered advance and derive the correct balance',async()=>{
  const form=new FormData();
  for(const [key,value] of Object.entries({fullName:'Cliente Nuevo',dni:'87654321',phone:'900000001',shalomAgency:'Agencia Lima',items:JSON.stringify(edit.items),requestKey:crypto.randomUUID(),initialPayment:'89.90',seller:'Ana',allowDuplicate:'yes'}))form.set(key,value);
  form.set('yapeProof',new File([new Uint8Array([255,216,255,0,0,0,0,0,0,0,0,0])],'proof.jpg',{type:'image/jpeg'}));
  form.append('yapeProof',new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])],'second.png',{type:'image/png'}));
  const response=await admin.POST(new Request('http://localhost/api/admin/orders',{method:'POST',body:form}));
  assert.equal(response.status,201,await response.clone().text());
  const {order}=await response.json();assert.deepEqual(scheduledPushes.at(-1),{id:order.id,kind:"order"});assert.equal(order.balance,99.10);assert.equal(order.initialProofReceived,true);
  const row=await read(order.id);assert.equal(row.payments[0].kind,'Adelanto');assert.equal(row.payments[0].amount,89.90);assert.equal(row.payments[0].proofs.length,2);assert.notEqual(row.payments[0].proofs[0].proofKey,row.payments[0].proofs[1].proofKey);assert.equal(row.proof_key,row.payments[0].proofs[0].proofKey);
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima'}).format(new Date());
  assert.equal(dailyCash([row],day).total,8990);
 });
 await t.test('a model published from the web registers with its saved image, price and color',async()=>{
  const added={...catalog[0],id:1000000,code:'WEB-01',model:'Nuevo desde web',price:179.90,image:'https://example.test/catalogo/nuevo.png',colors:[{name:'Azul',hex:'#123456',image:'https://example.test/catalogo/azul.png'}]};catalog.push(added);
  const form=new FormData();
  for(const [key,value] of Object.entries({fullName:'Cliente Web',dni:'87654320',phone:'900000002',shalomAgency:'Agencia Lima',items:JSON.stringify([{productId:added.id,color:'Azul',size:41.5,quantity:2}]),requestKey:crypto.randomUUID(),initialPayment:'50',allowDuplicate:'yes'}))form.set(key,value);
  form.set('yapeProof',new File([new Uint8Array([255,216,255,0,0,0,0,0,0,0,0,0])],'proof.jpg',{type:'image/jpeg'}));
  const response=await admin.POST(new Request('http://localhost/api/admin/orders',{method:'POST',body:form}));
  assert.equal(response.status,201,await response.clone().text());const {order}=await response.json();assert.equal(order.total,359.80);assert.equal(order.products[0].image,added.colors[0].image);assert.equal(order.products[0].code,'WEB-01');assert.equal(order.products[0].productId,1000000);
 });
 await t.test('dispatch requires all pairs, protects against stale reviews and resets on return',async()=>{
  const items=[{...product,quantity:2},{...product,color:'Marrón',quantity:1}];
  await sql`INSERT INTO rahy_orders(id,full_name,items_json,status,shipping_status,balance_cents,total_cents) VALUES('dispatch','Cliente',${JSON.stringify(items)},'Debe','Empacado',5000,56700)`;
  const review=(checked,version,separated=true)=>preparation.PATCH(new Request('http://localhost/api/admin/orders/preparation',{method:'PATCH',body:JSON.stringify({id:'dispatch',separated,checked,version})}));
  for(const shippingStatus of ['Enviado','En destino'])assert.equal((await patch('dispatch',{shippingStatus})).status,409);
  assert.equal((await prepare('dispatch',true,0)).status,200);
  for(const checked of [[3,1],[2],[-1,1],[2.5,1]])assert.equal((await review(checked,1)).status,400);
  assert.equal((await review([1,1],1)).status,200);
  assert.equal((await patch('dispatch',{shippingStatus:'Enviado'})).status,409);
  assert.equal((await review([2,1],1)).status,409);
  assert.equal((await review([2,1],2)).status,200);
  const row=await read('dispatch');assert.equal(row.preparation.checkedBy,'Ana');assert.deepEqual(row.preparation.checked,[2,1]);
  assert.equal((await patch('dispatch',{shippingStatus:'Enviado'})).status,200);
  const history=(await read('dispatch')).status_history;
  assert.equal((await patch('dispatch',{shippingStatus:'Enviado'})).status,200);
  assert.deepEqual((await read('dispatch')).status_history,history,'retry must not change the transit date');
  assert.equal((await review([2,1],3)).status,409);
  assert.equal((await patch('dispatch',{shippingStatus:'En destino'})).status,200);
  assert.equal((await patch('dispatch',{shippingStatus:'Retornado'})).status,200);
  assert.equal((await read('dispatch')).preparation.checked,undefined);
  assert.equal((await patch('dispatch',{shippingStatus:'Enviado'})).status,409);
  assert.equal((await patch('dispatch',{shippingStatus:'Empacado'})).status,200);
  const returned=await read('dispatch');assert.equal(returned.preparation.separated,false);
  assert.equal((await patch('cancelled',{shippingStatus:'Empacado'})).status,409);
 });
 await t.test('notes retain checked rows but reordered shoes require a fresh review',async()=>{
  const items=[{...product,quantity:2},{...product,color:'Marrón',quantity:1}];
  const ready={separated:true,version:1,checked:[2,1]};
  await sql`INSERT INTO rahy_orders(id,full_name,items_json,status,shipping_status,balance_cents,total_cents,preparation) VALUES('reordered','Cliente',${JSON.stringify(items)},'Debe','Empacado',5000,56700,${JSON.stringify(ready)}::jsonb)`;
  const edit={fullName:'Cliente Prueba',dni:'12345678',phone:'900000000',shalomAgency:'Agencia Lima',items,adminNotes:'Nueva nota'};
  assert.equal((await patch('reordered',{edit})).status,200);
  assert.deepEqual((await read('reordered')).preparation.checked,[2,1]);
  assert.equal((await patch('reordered',{edit:{...edit,items:[...items].reverse()}})).status,200);
  assert.equal((await read('reordered')).preparation.checked,undefined);
  assert.equal((await patch('reordered',{shippingStatus:'Enviado'})).status,409);
 });
 await t.test('delivery is recorded separately after arrival, keeps balances and has dated audit history',async()=>{
  await sql`INSERT INTO rahy_orders(id,full_name,items_json,status,shipping_status,balance_cents,total_cents) VALUES('DELIVERY','Cliente',${JSON.stringify([product])},'Debe','Empacado',13900,18900)`;
  assert.equal((await patch('DELIVERY',{shippingStatus:'Entregado'})).status,409);
  await sql`UPDATE rahy_orders SET shipping_status='En destino' WHERE id='DELIVERY'`;
  const response=await patch('DELIVERY',{shippingStatus:'Entregado'});assert.equal(response.status,200,await response.clone().text());const data=await response.json();assert.equal(data.order.shippingStatus,'Entregado');
  const row=await read('DELIVERY');assert.equal(row.shipping_status,'Entregado');assert.equal(row.balance_cents,13900);assert.equal(row.status,'Debe');assert.equal(row.status_history.at(-1).status,'Envío: Entregado');assert.ok(row.status_history.at(-1).at);
  assert.equal((await patch('DELIVERY',{shippingStatus:'Entregado'})).status,200);assert.equal((await read('DELIVERY')).status_history.length,row.status_history.length);
  assert.equal((await patch('DELIVERY',{shippingStatus:'Retornado'})).status,200);assert.equal((await read('DELIVERY')).preparation.separated,false);
 });
 await t.test('editing shoe prices updates totals and balances without changing stock or preparation',async()=>{
  await sql`INSERT INTO rahy_orders(id,full_name,items_json,status,shipping_status,balance_cents,total_cents,preparation) VALUES('price-edit','Cliente',${JSON.stringify([{...product,quantity:2}])},'Debe','Empacado',32800,37800,'{"separated":true,"version":1}')`;
  const edit={fullName:'Cliente Prueba',dni:'12345678',phone:'900000000',shalomAgency:'Agencia Lima',items:[{productId:178,color:'Nuez',size:41.5,quantity:2,price:'149.90'}]};
  const stockBefore=await sql`SELECT * FROM rahy_inventory`;
  const response=await patch('price-edit',{edit});
  assert.equal(response.status,200,await response.clone().text());
  let saved=await read('price-edit');
  assert.equal(saved.total_cents,29980);
  assert.equal(saved.balance_cents,24980);
  assert.equal(JSON.parse(saved.items_json)[0].price,149.90);
  assert.equal(saved.preparation.separated,true);
  assert.deepEqual(await sql`SELECT * FROM rahy_inventory`,stockBefore);
  for(const price of [0,-1,'',null,true,'invalid',1.001,1000001,20]){
   assert.equal((await patch('price-edit',{edit:{...edit,items:[{...edit.items[0],price}]}})).status,400);
  }
  const unchanged={productId:178,color:'Nuez',size:41.5,quantity:2};
  assert.equal((await patch('price-edit',{edit:{...edit,items:[unchanged]}})).status,200);
  saved=await read('price-edit');assert.equal(saved.total_cents,29980);
  assert.equal((await patch('price-edit',{edit:{...edit,items:[{...unchanged,price:199.90}]}})).status,200);
  saved=await read('price-edit');assert.equal(saved.total_cents,39980);assert.equal(saved.balance_cents,34980);
 });

 await t.test('total, received and balance corrections are consistent, audited and reject stale edits',async()=>{
  const captures=[{id:'initial',amount:150,proofKey:'initial.png',proofs:[{proofKey:'initial.png'}]}];
  await sql`INSERT INTO rahy_orders(id,full_name,items_json,status,total_cents,balance_cents,payments) VALUES('amounts','Cliente',${JSON.stringify([product])},'Pago concluido',30800,0,${JSON.stringify(captures)}::jsonb)`;
  const amounts={total:260,received:150,balance:110,expectedTotal:308,expectedBalance:0};
  let response=await patch('amounts',{amounts});assert.equal(response.status,200,await response.clone().text());
  let saved=await read('amounts');assert.equal(saved.total_cents,26000);assert.equal(saved.balance_cents,11000);assert.equal(saved.status,'Debe');assert.deepEqual(saved.payments,captures);
  assert.match(saved.status_history.at(-1).status,/Recibido S\/ 150.00/);
  const events=await sql`SELECT * FROM rahy_order_audit WHERE order_id='amounts' ORDER BY id DESC`;
  assert.equal(events[0].before_data.total_centimos,30800);assert.equal(events[0].after_data.total_centimos,26000);assert.equal(events[0].actor.name,'Ana');
  assert.equal((await patch('amounts',{amounts})).status,409);
  for(const change of [{total:-1},{received:151},{balance:null},{total:260.001},{total:'260'},{received:Infinity}]){
   assert.equal((await patch('amounts',{amounts:{...amounts,expectedTotal:260,expectedBalance:110,...change}})).status,400);
  }
  response=await patch('amounts',{amounts:{total:260,received:260,balance:0,expectedTotal:260,expectedBalance:110}});assert.equal(response.status,200);
  saved=await read('amounts');assert.equal(saved.status,'Pago concluido');assert.equal(saved.balance_cents,0);assert.deepEqual(saved.payments,captures);
  await sql`UPDATE rahy_orders SET cancelled_at=NOW() WHERE id='amounts'`;
  assert.equal((await patch('amounts',{amounts:{...amounts,expectedTotal:260,expectedBalance:0}})).status,409);
 });
 await t.test('unauthorized users cannot change preparation',async()=>{
  allowed=false;assert.equal((await prepare('1',true,4)).status,403);assert.equal((await patch('1',{amounts:{total:100,received:50,balance:50,expectedTotal:100,expectedBalance:50}})).status,403);
 });
 await db.close();
});

