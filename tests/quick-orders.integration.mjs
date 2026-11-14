import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {tsLoader} from './helpers/load-ts.mjs';

test('guest quick order persists in existing orders, deduplicates and validates before uploads',async t=>{
 const db=new PGlite();
 const previous=process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;process.env.BLOB_PRIVATE_READ_WRITE_TOKEN='test-only';
 t.after(async()=>{await db.close();if(previous===undefined)delete process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;else process.env.BLOB_PRIVATE_READ_WRITE_TOKEN=previous;});
 await db.exec(`CREATE TABLE rahy_inventory(product_id INTEGER,color TEXT,size NUMERIC,stock INTEGER,updated_at TIMESTAMPTZ);
 CREATE TABLE rahy_orders(id TEXT PRIMARY KEY,full_name TEXT,dni TEXT,phone TEXT,shalom_agency TEXT,
 destination_country TEXT NOT NULL DEFAULT '',destination_department TEXT NOT NULL DEFAULT '',
 destination_province TEXT NOT NULL DEFAULT '',destination_district TEXT NOT NULL DEFAULT '',
 destination_agency_id INTEGER,destination_latitude DOUBLE PRECISION,destination_longitude DOUBLE PRECISION,
 destination_source TEXT NOT NULL DEFAULT 'manual',proof_url TEXT,proof_key TEXT,proof_name TEXT,proof_type TEXT,items_json TEXT,total_cents INTEGER,status TEXT,shipping_status TEXT,balance_cents INTEGER,status_history JSONB,request_key TEXT,customer_id UUID,payments JSONB);
 CREATE UNIQUE INDEX request_once ON rahy_orders(request_key) WHERE request_key IS NOT NULL;
 INSERT INTO rahy_inventory VALUES(5,'Arena',38,2,NOW());`);
 const sql=(parts,...values)=>({text:parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values,then(resolve,reject){return db.query(this.text,this.values).then(r=>r.rows).then(resolve,reject);}});
 sql.transaction=async queries=>db.transaction(async tx=>{const out=[];for(const q of queries)out.push((await tx.query(q.text,q.values)).rows);return out;});
 let uploads=0,pushes=0,rateBlocked=false,reads=0;
 const load=tsLoader({db:{getDb:()=>sql,ensureCustomersTable:async()=>{},ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{}},
 '../../../db/catalog':{publishedCatalog:async()=>[],catalogSettings:async()=>[]},
 '../../../lib/customer-auth':{customerIdFromRequest:async()=>{throw new Error('Guest flow must not use a signed-in account');}},
 '../../../lib/login-rate-limit':{reserveLoginAttempt:async()=>({blocked:rateBlocked,retryAfter:300})},
 '../../../lib/request-security':{checkMutationRequest:()=>null,readFormBody:async r=>{reads++;return r.formData();}},
 '../../../lib/receipt-storage':{putReceipt:async()=>{uploads++;return {url:'https://private.test/image'};},deleteReceipt:async()=>{}},
 '../../../lib/receipt-validation':{validReceiptImage:async()=>true},
 '../../../lib/schedule-owner-push':{scheduleOwnerPush:()=>{pushes++;}},
 });
 const {POST}=load('app/api/orders/route.ts');
 const p=load('lib/manual-order-catalog.ts').manualOrderCatalog.find(p=>p.id===5);
 const key=crypto.randomUUID();
 async function post({items,requestKey=key,dni='12345678',proof=true}={}){
  const f=new FormData();for(const [k,v]of Object.entries({fullName:'Cliente de prueba',dni,phone:'999999999',shalomAgency:'Shalom · agencia de prueba',requestKey}))f.set(k,v);
  f.set('items',JSON.stringify(items||[{productId:5,color:'Arena',size:38,quantity:1,price:p.price,model:'No confiable'}]));
  if(proof)f.set('yapeProof',new File(['image'],'test.png',{type:'image/png'}));
  return POST(new Request('https://test.local/api/orders/quick',{method:'POST',body:f}));
 }
 const r=await post();assert.equal(r.status,201);const registered=await r.json();const code=registered.orderCode;assert.match(registered.accessCode,/^[A-F0-9]{32}$/);assert.match(r.headers.get('Cache-Control'),/no-store/);
 let rows=(await db.query('SELECT * FROM rahy_orders')).rows;assert.equal(rows.length,1);assert.equal(rows[0].customer_id,null);assert.equal(rows[0].full_name,'Cliente de prueba');assert.equal(rows[0].total_cents,p.price*100);assert.equal(JSON.parse(rows[0].items_json)[0].model,p.model);assert.equal(rows[0].balance_cents,(p.price-50)*100);assert.equal(pushes,1);
 assert.equal(rows[0].destination_source,'manual');assert.equal(rows[0].destination_agency_id,null);
 const retry=await post();assert.equal(retry.status,200);const replayed=await retry.json();assert.equal(replayed.orderCode,code);assert.equal(replayed.accessCode,registered.accessCode);assert.equal(uploads,1);assert.equal((await db.query('SELECT stock FROM rahy_inventory')).rows[0].stock,1);
 assert.equal((await post({requestKey:'guessable'})).status,400);
 assert.equal((await post({requestKey:crypto.randomUUID(),proof:false})).status,400);
 assert.equal((await post({dni:'bad'})).status,400);
 assert.equal((await post({items:[{productId:5,color:'Arena',size:38,quantity:1,price:1}]})).status,400);assert.equal(uploads,1);
 rateBlocked=true;const before=reads;assert.equal((await post()).status,429);assert.equal(reads,before);
});

