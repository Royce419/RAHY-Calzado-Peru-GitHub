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
import * as quoteHelpers from '../lib/quotes.ts';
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
let allowed=true,owner=true,uploaded=0,deleted=0,afterUpload=null;
const catalog=[{id:178,code:'020',model:'TUNDRA',price:189,gender:'Hombre',category:'Botines',image:'/test.jpg',colors:[{name:'Nuez',hex:'#654321'},{name:'Marrón',hex:'#432100'}]}];
const scheduledPushes=[];
globalThis.quotationMocks={scheduleOwnerPush:(id,kind='payment')=>scheduledPushes.push({id,kind}),...catalogColors,orderDestination,
 ...quoteHelpers,validReviewQuantities,dispatchReady,getDb:()=>sql,ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{},ensureCustomersTable:async()=>{},
 staffFromRequest:async()=>({id:'ana',name:'Ana',role:'operator'}),ownerRequest:async()=>owner,
 customerIdFromRequest:()=>null,isAdminRequest:async()=>allowed,adminOrderData,isValidShoeSize,manualOrderCatalog:catalog,fullCatalog:async()=>catalog,
 findOrder:async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0],
 putReceipt:async key=>{uploaded++;if(afterUpload)await afterUpload();return {url:`https://example.test/${key}`};},deleteReceipt:async()=>{deleted++;},
};
async function moduleAt(path){
 const source=await readFile(new URL(path,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.quotationMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);
 return import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
}
const audit=await moduleAt('../lib/order-audit.ts');Object.assign(globalThis.quotationMocks,audit);
const quoteDb=await moduleAt('../db/quotes.ts');Object.assign(globalThis.quotationMocks,quoteDb);
const quotesApi=await moduleAt('../app/api/owner/quotes/route.ts');
const preparation=await moduleAt('../app/api/admin/orders/preparation/route.ts');
const admin=await moduleAt('../app/api/admin/orders/route.ts');
const prepare=(id,separated,version)=>preparation.PATCH(new Request('http://localhost/api/admin/orders/preparation',{method:'PATCH',body:JSON.stringify({id,separated,version,by:'Nombre falsificado'})}));
const patch=(id,body)=>admin.PATCH(new Request(`http://localhost/api/admin/orders?id=${id}`,{method:'PATCH',body:JSON.stringify(body)}));
const product={productId:178,code:'020',model:'TUNDRA',color:'Nuez',size:41.5,quantity:1,price:189};
const read=async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0];


const today=quoteHelpers.quoteDay();
const draft={clientName:'Cliente Cotización',document:'12345678',phone:'900000000',agency:'Agencia Lima',validUntil:today,items:[{productId:178,color:'Nuez',size:41.5,quantity:2,price:149.90}]};
const quoteRequest=(body,method='POST')=>quotesApi[method](new Request('http://localhost/api/owner/quotes',{method,body:JSON.stringify(body)}));
const create=async(extra={})=>{const response=await quoteRequest({...draft,id:crypto.randomUUID(),...extra});assert.equal(response.status,201,await response.clone().text());return (await response.json()).quote;};
const accept=async quote=>{const response=await quoteRequest({id:quote.id,version:quote.version,action:'status',status:'Aceptada'},'PATCH');assert.equal(response.status,200);return (await response.json()).quote;};
const convert=quote=>{const form=new FormData();for(const [key,value] of Object.entries({quoteId:quote.id,quoteVersion:String(quote.version),fullName:draft.clientName,dni:draft.document,phone:draft.phone,shalomAgency:draft.agency,initialPayment:'50',allowDuplicate:'yes',items:JSON.stringify([{productId:178,color:'Marrón',size:42,quantity:99,price:0.01}])}))form.set(key,value);form.set('yapeProof',new File([new Uint8Array([255,216,255,224,0,0,0,0,0,0,0,0])],'proof.jpg',{type:'image/jpeg'}));return admin.POST(new Request('http://localhost/api/admin/orders',{method:'POST',body:form}));};

test('quotations persist separately and convert atomically into ordinary orders',async t=>{
 await audit.ensureOrderAudit();
 await t.test('owner-only endpoints reject staff and anonymous access',async()=>{
  owner=false;assert.equal((await quotesApi.GET(new Request('http://localhost/api/owner/quotes'))).status,403);
  assert.equal((await quoteRequest({...draft,id:crypto.randomUUID()})).status,403);owner=true;
 });
 const created=await create();
 await t.test('creating a quotation does not reserve stock or create a sale, and retries do not duplicate it',async()=>{
  assert.equal(created.totalCents,29980);assert.match(created.number,/^COT-\d{6}$/);
  assert.equal((await sql`SELECT * FROM rahy_orders`).length,0);
  assert.equal((await sql`SELECT * FROM rahy_inventory`).length,0);
  const response=await quoteRequest({...draft,id:created.id,items:[{...draft.items[0],price:1}]});assert.equal(response.status,200);
  assert.equal((await response.json()).quote.totalCents,29980);assert.equal((await quoteDb.listQuotes()).length,1);
 });
 await t.test('quotes require acceptance and reject stale edits',async()=>{
  assert.equal((await convert(created)).status,409);
  const response=await quoteRequest({...draft,id:created.id,version:created.version,action:'edit',notes:'Actualizada'},'PATCH');assert.equal(response.status,200);
  assert.equal((await quoteRequest({...draft,id:created.id,version:created.version,action:'edit'},'PATCH')).status,409);
  assert.equal((await quoteRequest({id:created.id,version:2,action:'status',status:'Convertida'},'PATCH')).status,400);
 });
 let accepted=await accept(await quoteDb.findQuote(created.id));
 await sql`INSERT INTO rahy_inventory(product_id,color,size,stock) VALUES(178,'Nuez',41.5,10)`;
 await t.test('conversion preserves quoted prices and ignores caller-supplied product replacements',async()=>{
  owner=false;assert.equal((await convert(accepted)).status,403);owner=true;
  const response=await convert(accepted);assert.equal(response.status,201,await response.clone().text());
  const order=(await response.json()).order;
  assert.deepEqual(scheduledPushes.at(-1),{id:order.id,kind:"order"});
  assert.equal(order.total,299.80);assert.equal(order.balance,249.80);assert.equal(order.products[0].price,149.90);assert.equal(order.products[0].quantity,2);assert.equal(order.products[0].color,'Nuez');
  const saved=await quoteDb.findQuote(accepted.id);assert.equal(saved.status,'Convertida');assert.equal(saved.orderId,order.id);
  assert.equal((await sql`SELECT stock FROM rahy_inventory WHERE product_id=178`)[0].stock,8);
  assert.match((await read(order.id)).status_history[0].status,/Cotización COT-/);
  assert.equal((await read(order.id)).destination_source,'manual');
  assert.equal((await read(order.id)).destination_agency_id,null);
  const correction=await patch(order.id,{edit:{fullName:draft.clientName,dni:draft.document,phone:draft.phone,shalomAgency:'Agencia corregida',adminNotes:'Actualizar entrega',items:draft.items}});
  assert.equal(correction.status,200);assert.equal((await correction.json()).order.total,299.80,'customer corrections must retain the agreed quote price');

  assert.equal((await convert(accepted)).status,409);assert.equal((await sql`SELECT * FROM rahy_orders`).length,1);
  assert.equal((await quoteRequest({...draft,id:saved.id,version:saved.version,action:'edit'},'PATCH')).status,409);
 });
 await t.test('expiration is checked before acceptance and conversion',async()=>{
  const quote=await create();await sql`UPDATE rahy_quotes SET valid_until=(${today}::date-1) WHERE id=${quote.id}::uuid`;
  assert.equal((await quoteRequest({id:quote.id,version:quote.version,action:'status',status:'Aceptada'},'PATCH')).status,409);
  await sql`UPDATE rahy_quotes SET status='Aceptada' WHERE id=${quote.id}::uuid`;
  assert.equal((await convert(quote)).status,409);
 });
 await t.test('a quote changed after the proof upload rolls back the order and stock, deleting the unused proof',async()=>{
  const quote=await accept(await create());const before=await sql`SELECT * FROM rahy_orders`;const deletedBefore=deleted;
  afterUpload=async()=>{await sql`UPDATE rahy_quotes SET version=version+1 WHERE id=${quote.id}::uuid`;};
  const response=await convert(quote);afterUpload=null;
  assert.equal(response.status,409,await response.clone().text());assert.equal(deleted,deletedBefore+1);
  assert.equal((await sql`SELECT * FROM rahy_orders`).length,before.length);assert.equal((await sql`SELECT stock FROM rahy_inventory WHERE product_id=178`)[0].stock,8);
  assert.equal((await quoteDb.findQuote(quote.id)).orderId,null);
 });
 await t.test('insufficient stock leaves the accepted quotation available and creates no order',async()=>{
  const quote=await accept(await create({items:[{...draft.items[0],quantity:10}]}));const before=uploaded;
  assert.equal((await convert(quote)).status,409);assert.equal(uploaded,before);assert.equal((await quoteDb.findQuote(quote.id)).status,'Aceptada');
 });
 await db.close();
});

