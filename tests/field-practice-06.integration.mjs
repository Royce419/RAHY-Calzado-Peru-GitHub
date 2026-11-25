import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {tsLoader} from './helpers/load-ts.mjs';

const fixture=JSON.parse(readFileSync(new URL('../docs/trabajo-de-campo/semana-6/datos/pedido-prueba.json',import.meta.url),'utf8'));
// A generated one-pixel PNG represents a fixture, never an actual payment.
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5p8AAAAASUVORK5CYII=','base64');

test('S06 CU-01 registro completo con PostgreSQL aislado y servicios externos simulados',async t=>{
 const db=new PGlite();
 const previous=process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
 process.env.BLOB_PRIVATE_READ_WRITE_TOKEN='fixture-sin-credencial-real';
 t.after(async()=>{await db.close();if(previous===undefined)delete process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;else process.env.BLOB_PRIVATE_READ_WRITE_TOKEN=previous;});
 await db.exec(`CREATE TABLE rahy_customers(id UUID PRIMARY KEY,full_name TEXT,dni TEXT,phone TEXT);
 CREATE TABLE rahy_inventory(product_id INTEGER,color TEXT,size NUMERIC,stock INTEGER,updated_at TIMESTAMPTZ);
 CREATE TABLE rahy_orders(id TEXT PRIMARY KEY,full_name TEXT,dni TEXT,phone TEXT,shalom_agency TEXT,
 destination_country TEXT NOT NULL DEFAULT '',destination_department TEXT NOT NULL DEFAULT '',
 destination_province TEXT NOT NULL DEFAULT '',destination_district TEXT NOT NULL DEFAULT '',
 destination_agency_id INTEGER,destination_latitude DOUBLE PRECISION,destination_longitude DOUBLE PRECISION,
 destination_source TEXT NOT NULL DEFAULT 'manual',proof_url TEXT,proof_key TEXT,proof_name TEXT,proof_type TEXT,items_json TEXT,total_cents INTEGER,status TEXT,shipping_status TEXT,balance_cents INTEGER,status_history JSONB,request_key TEXT,customer_id UUID,payments JSONB);
 CREATE UNIQUE INDEX request_once ON rahy_orders(request_key) WHERE request_key IS NOT NULL;`);
 await db.query('INSERT INTO rahy_customers VALUES($1,$2,$3,$4)',Object.values(fixture.customer));
 await db.query('INSERT INTO rahy_inventory VALUES($1,$2,$3,$4,NOW())',[fixture.product.id,'Negro',40,fixture.stockInicial]);
 function query(text,values=[]){return {text,values,then(resolve,reject){return db.query(text,values).then(r=>r.rows).then(resolve,reject);}};}
 function sql(parts,...values){return query(parts.reduce((text,part,i)=>text+(i?'$'+i:'')+part,''),values);}
 sql.transaction=async queries=>{await db.exec('BEGIN');try{const results=[];for(const q of queries)results.push((await db.query(q.text,q.values)).rows);await db.exec('COMMIT');return results;}catch(e){await db.exec('ROLLBACK');throw e;}};
 let customer=fixture.customer.id,uploads=0,deleted=0,pushes=0,failUpload=false;
 const route=tsLoader({
  db:{getDb:()=>sql,ensureCustomersTable:async()=>{},ensureInventoryTable:async()=>{},ensureOrdersTable:async()=>{}},
  '../../../lib/customer-auth':{customerIdFromRequest:async()=>customer},
  '../../../db/catalog':{publishedCatalog:async()=>[fixture.product],catalogSettings:async()=>[]},
  '../../../lib/receipt-storage':{putReceipt:async key=>{if(failUpload)throw new Error('Fallo simulado de almacenamiento');uploads++;return {url:'https://example.test/'+key};},deleteReceipt:async()=>{deleted++;}},
  '../../../lib/schedule-owner-push':{scheduleOwnerPush:()=>{pushes++;}},
 })('app/api/orders/route.ts');
 function post(overrides={}){
  const f=new FormData();f.set('shalomAgency',overrides.agency??fixture.order.shalomAgency);
  f.set('requestKey',overrides.key??fixture.order.requestKey);
  f.set('fullName','Nombre manipulado');f.set('dni','12345678');f.set('phone','111111111');
  f.set('items',JSON.stringify(overrides.items??fixture.order.items));
  if(overrides.proof!==false)f.set('yapeProof',overrides.proof??new File([png],'COMPROBANTE_FICTICIO.png',{type:'image/png'}));
  return route.POST(new Request('https://example.test/api/orders',{method:'POST',headers:{origin:overrides.origin??'https://example.test'},body:f}));
 }
 const count=async()=>Number((await db.query('SELECT count(*) AS n FROM rahy_orders')).rows[0].n);
 const stock=async()=>Number((await db.query('SELECT stock FROM rahy_inventory')).rows[0].stock);
 let saved;
 await t.test('S06-01 registro válido devuelve 201 y persiste pedido importes identidad y stock',async()=>{
  const r=await post();assert.equal(r.status,201);saved=(await r.json()).orderCode;assert.match(saved,/^RAHY-[A-F0-9]{8}$/);
  const order=(await db.query('SELECT * FROM rahy_orders')).rows[0];
  assert.equal(order.full_name,fixture.customer.full_name);assert.equal(order.dni,fixture.customer.dni);
  assert.equal(order.total_cents,fixture.esperado.totalCentimos);assert.equal(order.balance_cents,fixture.esperado.saldoCentimos);
  assert.equal(order.status,'Debe');assert.equal(order.shipping_status,'Empacado');assert.equal(await stock(),3);assert.equal(uploads,1);assert.equal(pushes,1);
 });
 await t.test('S06-02 reintento devuelve el mismo código sin duplicar pedido comprobante ni stock',async()=>{
  const r=await post();assert.equal(r.status,200);const data=await r.json();assert.equal(data.orderCode,saved);assert.equal(data.duplicate,true);
  assert.equal(await count(),1);assert.equal(await stock(),3);assert.equal(uploads,1);
 });
 await t.test('S06-03 sesión ausente rechazada con 401',async()=>{customer=null;try{assert.equal((await post()).status,401);}finally{customer=fixture.customer.id;}assert.equal(await count(),1);});
 await t.test('S06-04 agencia vacía rechazada con 400',async()=>{assert.equal((await post({agency:''})).status,400);});
 await t.test('S06-05 comprobante ausente rechazado con 400',async()=>{assert.equal((await post({proof:false})).status,400);});
 await t.test('S06-06 PDF e imagen mayor de 5 MB rechazados con 400',async()=>{
  for(const proof of [new File(['PDF ficticio'],'test.pdf',{type:'application/pdf'}),new File([new Uint8Array(5*1024*1024+1)],'grande.png',{type:'image/png'})])assert.equal((await post({proof})).status,400);
 });
 await t.test('S06-07 precio anterior rechazado sin insertar ni subir archivo',async()=>{assert.equal((await post({items:[{...fixture.order.items[0],price:1}]})).status,400);assert.equal(uploads,1);assert.equal(await count(),1);});
 await t.test('S06-08 stock insuficiente rechaza pedido y limpia comprobante simulado',async()=>{
  assert.equal((await post({key:'semana06-stock-insuficiente',items:[{...fixture.order.items[0],quantity:4}]})).status,400);
  assert.equal(await count(),1);assert.equal(await stock(),3);assert.equal(deleted,1);
 });
 await t.test('S06-09 origen externo rechazado con 403',async()=>{assert.equal((await post({origin:'https://origen-invalido.test'})).status,403);});
 await t.test('S06-10 fallo de almacenamiento no genera pedido ni descuenta stock',async()=>{
  failUpload=true;try{assert.equal((await post({key:'semana06-fallo-almacenamiento'})).status,500);}finally{failUpload=false;}
  assert.equal(await count(),1);assert.equal(await stock(),3);
 });
});

