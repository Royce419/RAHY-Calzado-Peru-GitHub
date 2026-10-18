import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={scheduleOwnerPush:()=>{},...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {adminOrderData} from '../lib/admin-order-data.ts';
import {isValidShoeSize} from '../lib/shoe-size.ts';
import {validReviewQuantities,dispatchReady} from '../lib/order-operations.ts';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
const db=new PGlite();
await db.exec(`CREATE TABLE rahy_orders (
 id TEXT PRIMARY KEY,legacy_id TEXT,created_at TIMESTAMPTZ DEFAULT NOW(),full_name TEXT,dni TEXT,phone TEXT,
 shalom_agency TEXT,proof_url TEXT,proof_key TEXT,proof_name TEXT,proof_type TEXT,items_json TEXT,total_cents INTEGER,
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
let uploads=[],deleted=[],failAt=0;
const catalog=[{id:178,code:'020',model:'TUNDRA',price:189,gender:'Hombre',category:'Botines',image:'/test.jpg',colors:[{name:'Nuez',hex:'#654321'},{name:'Marrón',hex:'#432100'}]}];
globalThis.warehouseMocks={
 validReviewQuantities,dispatchReady,getDb:()=>sql,ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{},ensureCustomersTable:async()=>{},
 staffFromRequest:async()=>({id:'ana',name:'Ana',role:'operator'}),ownerRequest:async()=>false,
 customerIdFromRequest:()=>null,isAdminRequest:async()=>allowed,adminOrderData,isValidShoeSize,manualOrderCatalog:catalog,fullCatalog:async()=>catalog,
 findOrder:async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0],
 putReceipt:async key=>{uploads.push(key);if(failAt===uploads.length)throw Object.assign(new Error("upload failed"),{stack:"Expected upload failure"});return {url:`https://example.test/${key}`};},deleteReceipt:async key=>{deleted.push(key);},
 readReceipt:async key=>({body:new Response(key).body,headers:new Headers({"content-type":"image/png"})}),
};
async function moduleAt(path){
 const source=await readFile(new URL(path,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.warehouseMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);
 return import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
}
const audit=await moduleAt('../lib/order-audit.ts');Object.assign(globalThis.warehouseMocks,audit);
const read=async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0];


const paymentsApi=await moduleAt('../app/api/admin/orders/payment/route.ts');
const proofApi=await moduleAt('../app/api/admin/orders/proof/route.ts');
function pay(count=2){const form=new FormData();form.set('orderId','multiple');form.set('amount','50');for(let i=0;i<count;i++)form.append('proof',new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])],`photo${i}.png`,{type:'image/png'}));return paymentsApi.POST(new Request('http://localhost/api/admin/orders/payment',{method:'POST',body:form}));}

test('multiple payment captures persist, remain readable and clean up on failure',async t=>{
 await audit.ensureOrderAudit();
 await sql`INSERT INTO rahy_orders(id,items_json,total_cents,balance_cents,status) VALUES('multiple','[]',15000,15000,'Debe')`;
 await t.test('one amount is recorded once for all attached captures',async()=>{
  const response=await pay();assert.equal(response.status,200,await response.clone().text());
  const saved=await read('multiple');assert.equal(saved.balance_cents,10000);assert.equal(saved.payments.length,1);assert.equal(saved.payments[0].amount,50);assert.equal(saved.payments[0].proofs.length,2);
  for(let index=0;index<2;index++){
   const proof=await proofApi.GET(new Request(`http://localhost/api/admin/orders/proof?id=multiple&type=payment&paymentId=${saved.payments[0].id}&index=${index}`));
   assert.equal(proof.status,200);assert.equal(await proof.text(),saved.payments[0].proofs[index].proofKey);
  }
  assert.equal((await proofApi.GET(new Request(`http://localhost/api/admin/orders/proof?id=multiple&type=payment&paymentId=${saved.payments[0].id}&index=2`))).status,404);
 });
 await t.test('invalid counts do not change payments',async()=>{
  assert.equal((await pay(0)).status,400);assert.equal((await pay(11)).status,400);assert.equal((await read('multiple')).balance_cents,10000);
 });
 await t.test('an upload failure removes all attempted attachments without recording payment',async()=>{
  uploads=[];deleted=[];failAt=2;assert.equal((await pay()).status,500);failAt=0;
  assert.deepEqual(deleted,uploads);assert.equal((await read('multiple')).payments.length,1);
 });
 await t.test('a cancelled order cleans up every capture',async()=>{
  await sql`UPDATE rahy_orders SET cancelled_at=NOW() WHERE id='multiple'`;
  uploads=[];deleted=[];assert.equal((await pay()).status,409);assert.deepEqual(deleted,uploads);
  assert.equal((await read('multiple')).balance_cents,10000);
 });
 await t.test('legacy single-image payments and authorization still work',async()=>{
  await sql`INSERT INTO rahy_orders(id,items_json,payments) VALUES('legacy-order','[]','[{"id":"legacy","proofKey":"legacy.png","proofType":"image/png"}]')`;
  assert.equal((await proofApi.GET(new Request('http://localhost/api/admin/orders/proof?id=legacy-order&type=payment&paymentId=legacy'))).status,200);
  allowed=false;assert.equal((await pay()).status,403);assert.equal((await proofApi.GET(new Request('http://localhost/api/admin/orders/proof?id=legacy-order&type=payment&paymentId=legacy'))).status,403);
 });
 await db.close();
});
