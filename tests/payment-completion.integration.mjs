import * as requestSecurity from "../lib/request-security.ts";
import * as securityLog from "../lib/security-log.ts";
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {adminOrderData} from '../lib/admin-order-data.ts';
import {validMobileStatusChange} from '../lib/mobile-order-status.ts';
import {dailyCash,limaDay} from '../lib/daily-cash.ts';

const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
const db=new PGlite();
await db.exec(`CREATE TABLE rahy_orders(
 id TEXT PRIMARY KEY,created_at TIMESTAMPTZ DEFAULT NOW(),full_name TEXT DEFAULT 'Cliente',
 items_json TEXT DEFAULT '[]',status TEXT DEFAULT 'Debe',shipping_status TEXT DEFAULT 'Empacado',
 total_cents INTEGER DEFAULT 13900,balance_cents INTEGER DEFAULT 8900,cancelled_at TIMESTAMPTZ,
 preparation JSONB DEFAULT '{}',payments JSONB DEFAULT '[]',status_history JSONB DEFAULT '[]');`);
const sql=async(parts,...values)=>(await db.query(parts.reduce((text,part,i)=>text+(i?'$'+i:'')+part,''),values)).rows;
let authorized=true;
const dependencies={scheduleOwnerPush:()=>{},...requestSecurity,...securityLog,
 isAdminRequest:async()=>authorized,ensureOrdersTable:async()=>{},auditedOrderDb:async()=>sql,
 findOrder:async id=>(await sql`SELECT * FROM rahy_orders WHERE id=${id}`)[0],
 adminOrderData,validMobileStatusChange,
};
function endpoint(path){
 const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};vm.runInNewContext(code,{exports,require:()=>dependencies,Response,URL,crypto,console});return exports.PATCH;
}
const endpoints=[['desktop',endpoint('../app/api/admin/orders/route.ts')],['mobile',endpoint('../app/api/admin/orders/mobile-status/route.ts')]];
const request=(id,mode,status='Pago concluido',expected='Debe')=>new Request(`https://example.test/api/admin/orders?id=${id}`,{method:'PATCH',body:JSON.stringify(mode==='desktop'?{paymentStatus:status}:{kind:'payment',value:status,expectedPayment:expected,expectedShipping:'Empacado'})});

test('payment completion persists in PostgreSQL for desktop and mobile',async t=>{
 try{
  for(const [mode,patch] of endpoints){
   await t.test(`${mode}: paid balance becomes zero, cash gains only the remaining 89, retries do not duplicate payment`,async()=>{
    await sql`INSERT INTO rahy_orders(id,payments) VALUES(${mode},${JSON.stringify([{amount:50,kind:'Adelanto',at:new Date().toISOString()}])}::jsonb)`;
    const response=await patch(request(mode,mode));assert.equal(response.status,200);
    const {order}=await response.json();assert.equal(order.total,139);assert.equal(order.balance,0);assert.equal(order.paymentStatus,'Pago concluido');
    assert.equal(order.payments.length,2);assert.equal(order.payments[1].amount,89);
    const saved=await dependencies.findOrder(mode);assert.equal(saved.balance_cents,0);
    assert.equal(dailyCash([saved],limaDay(new Date())).total,13900);
    assert.equal((await patch(request(mode,mode,'Pago concluido','Pago concluido'))).status,200);
    assert.equal((await dependencies.findOrder(mode)).payments.length,2);
   });
   await t.test(`${mode}: explicitly confirming an older inconsistent order settles its balance`,async()=>{
    const id=mode+'-old';await sql`INSERT INTO rahy_orders(id,status) VALUES(${id},'Pago concluido')`;
    assert.equal((await patch(request(id,mode,'Pago concluido','Pago concluido'))).status,200);
    const saved=await dependencies.findOrder(id);assert.equal(saved.balance_cents,0);assert.equal(saved.payments[0].amount,89);
   });
   await t.test(`${mode}: cancelled and unauthorized orders cannot be settled`,async()=>{
    const id=mode+'-cancel';await sql`INSERT INTO rahy_orders(id,status,cancelled_at) VALUES(${id},'Anulado',NOW())`;
    assert.equal((await patch(request(id,mode))).status,409);
    assert.equal((await dependencies.findOrder(id)).balance_cents,8900);
    authorized=false;assert.equal((await patch(request(mode,mode))).status,403);authorized=true;
   });
  }
  await t.test('concurrent confirmations record the outstanding payment only once',async()=>{
   await sql`INSERT INTO rahy_orders(id) VALUES('concurrent')`;
   await Promise.all([endpoints[0][1](request('concurrent','desktop')),endpoints[0][1](request('concurrent','desktop'))]);
   const saved=await dependencies.findOrder('concurrent');assert.equal(saved.balance_cents,0);assert.equal(saved.payments.length,1);assert.equal(saved.payments[0].amount,89);
  });
 }finally{await db.close();}
});
