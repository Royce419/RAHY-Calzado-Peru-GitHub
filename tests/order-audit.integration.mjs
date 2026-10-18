import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={scheduleOwnerPush:()=>{},...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import ts from "typescript";
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||"@electric-sql/pglite");
const db=new PGlite();
await db.exec(`CREATE TABLE rahy_orders(id TEXT PRIMARY KEY,full_name TEXT,dni TEXT,phone TEXT,shalom_agency TEXT,items_json TEXT,total_cents INTEGER,balance_cents INTEGER,status TEXT,shipping_status TEXT,balance_status TEXT,tracking_number TEXT,seller TEXT,admin_notes TEXT,pickup_code TEXT,status_history JSONB);
CREATE TABLE rahy_inventory(product_id INTEGER,color TEXT,size NUMERIC,stock INTEGER,updated_at TIMESTAMPTZ);`);
function query(text,values=[]){return {text,values,then(resolve,reject){return db.query(text,values).then(r=>r.rows).then(resolve,reject);}};}
function sql(parts,...values){return query(parts.reduce((text,part,i)=>text+(i?"$"+i:"")+part,""),values);}
sql.query=(text)=>query(text);
sql.transaction=async queries=>{
 await db.exec("BEGIN");
 try{const rows=[];for(const q of queries)rows.push((await db.query(q.text,q.values)).rows);await db.exec("COMMIT");return rows;}catch(e){await db.exec("ROLLBACK");throw e;}
};
let permitted=true;
globalThis.auditMocks={getDb:()=>sql,ensureOrdersTable:async()=>{},ensureInventoryTable:async()=>{},staffFromRequest:async()=>({id:"worker-1",name:"Ana",role:"manager"}),ownerRequest:async()=>false,customerIdFromRequest:()=>null,isAdminRequest:async()=>permitted};
async function moduleAt(path){
 const source=await readFile(new URL(path,import.meta.url),"utf8");
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.auditMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);
 return import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64"));
}
const audit=await moduleAt("../lib/order-audit.ts");
Object.assign(globalThis.auditMocks,audit);
const {POST}=await moduleAt("../app/api/admin/orders/cancel/route.ts");
const request=(id,restock=true)=>new Request("http://localhost/api/admin/orders/cancel",{method:"POST",body:JSON.stringify({id,reason:"Cliente solicita cancelar su pedido",restock})});
test("audit and cancellation transactions in PostgreSQL",async(t)=>{
 await audit.ensureOrderAudit();
 const tracked=await audit.auditedOrderDb(request("1"));
 await sql`INSERT INTO rahy_inventory VALUES(1,'Negro',40,10,NOW())`;
 await tracked`INSERT INTO rahy_orders(id,full_name,items_json,status,shipping_status,balance_cents) VALUES('1','Cliente','[{"productId":1,"color":"Negro","size":40,"quantity":2}]','Debe','Empacado',5000)`;
 await t.test("captures author and before/after values",async()=>{
 await tracked`UPDATE rahy_orders SET balance_cents=3000 WHERE id='1'`;
 const events=await sql`SELECT * FROM rahy_order_audit WHERE order_id='1' ORDER BY id DESC`;
 assert.equal(events[0].actor.name,"Ana");
 assert.equal(events[0].before_data.saldo_centimos,5000);
 assert.equal(events[0].after_data.saldo_centimos,3000);
 });
 await t.test("cancels without deleting order and restores stock once",async()=>{
 assert.equal((await POST(request("1"))).status,200);
 assert.equal((await POST(request("1"))).status,409);
 assert.equal((await sql`SELECT stock FROM rahy_inventory`)[0].stock,12);
 const order=(await sql`SELECT * FROM rahy_orders WHERE id='1'`)[0];
 assert.equal(order.status,"Anulado");assert.equal(order.balance_cents,3000);
 assert.match(order.cancellation_reason,/Cliente solicita/);
 });
 await t.test("cancelled order rejects updates and permanent deletion",async()=>{
 await assert.rejects(()=>tracked`UPDATE rahy_orders SET balance_cents=0 WHERE id='1'`.then(v=>v),/anulado/);
 await assert.rejects(()=>tracked`DELETE FROM rahy_orders WHERE id='1'`.then(v=>v),/anularse/);
 });
 await t.test("malformed products roll back cancellation and stock",async()=>{
 await tracked`INSERT INTO rahy_orders(id,items_json,status,shipping_status) VALUES('2','broken','Debe','Empacado')`;
 assert.equal((await POST(request("2"))).status,500);
 assert.equal((await sql`SELECT cancelled_at FROM rahy_orders WHERE id='2'`)[0].cancelled_at,null);
 assert.equal((await sql`SELECT stock FROM rahy_inventory`)[0].stock,12);
 });
 await t.test("stock is not restored for shipped orders or when unchecked",async()=>{
 await tracked`INSERT INTO rahy_orders(id,items_json,status,shipping_status) VALUES('3','[]','Debe','Enviado')`;
 assert.equal((await POST(request("3"))).status,409);
 assert.equal((await POST(request("3",false))).status,200);
 assert.equal((await sql`SELECT stock FROM rahy_inventory`)[0].stock,12);
 });
 await t.test("083 Arena and historical Beige restore the same stock once, including storefront variant IDs",async()=>{
 await sql`INSERT INTO rahy_inventory VALUES(30,'Beige',40,5,NOW())`;
 for (const [id,productId,color] of [['arena',30,'Arena'],['old-beige',30,'Beige'],['arena-store',2606,'Arena']]) {
  await tracked`INSERT INTO rahy_orders(id,items_json,status,shipping_status) VALUES(${id},${JSON.stringify([{productId,color,size:40,quantity:2}])},'Debe','Empacado')`;
  assert.equal((await POST(request(id))).status,200);
  assert.equal((await POST(request(id))).status,409);
 }
 assert.equal((await sql`SELECT stock FROM rahy_inventory WHERE product_id=30 AND color='Beige'`)[0].stock,11);
 });
 await t.test("denied actor cannot cancel",async()=>{
 permitted=false;assert.equal((await POST(request("2",false))).status,403);
 });
 await db.close();
});
