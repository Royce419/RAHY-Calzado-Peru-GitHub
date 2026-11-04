import test from 'node:test';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
import {tsLoader} from './helpers/load-ts.mjs';
import {BILLING_SCHEMA} from '../db/billing.ts';
test('billing owner API persists drafts, detects stale versions and never emits',async()=>{
 const db=new PGlite();let owner=true,reads=0;
 const sql=(parts,...values)=>{
  reads++;const text=parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,'');
  return {text,values,then(resolve,reject){return db.query(text,values).then(result=>result.rows).then(resolve,reject);}};
 };
 sql.query=async(text)=>db.exec(text);
 sql.transaction=queries=>db.transaction(async tx=>{const out=[];for(const q of queries)out.push((await tx.query(q.text,q.values)).rows);return out;});
 const {GET,POST}=tsLoader({'./index':{getDb:()=>sql},db:{getDb:()=>sql,ensureOrdersTable:async()=>{}},'../../../../lib/owner-request':{ownerRequest:async()=>owner}})('app/api/owner/billing/route.ts');
 const items=JSON.stringify([{model:'Calzado',quantity:1,price:118}]);
 const data={action:'saveDraft',orderId:'1001',version:0,sourceItems:items,sourceTotalCents:11800,documentType:'03',buyerDocument:'12345678',buyerName:'Cliente',buyerAddress:'Lima',taxTreatment:'gravado'};
 const req=(patch={},origin='https://rahy.test')=>new Request('https://rahy.test/api/owner/billing',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({...data,...patch})});
 try{
  owner=false;assert.equal((await GET(new Request('https://rahy.test/api/owner/billing'))).status,403);assert.equal((await POST(req())).status,403);assert.equal(reads,0);
  owner=true;assert.equal((await POST(req({},'https://evil.test'))).status,403);assert.equal(reads,0);
  await db.exec('CREATE TABLE rahy_orders(id TEXT PRIMARY KEY,full_name TEXT,dni TEXT,items_json TEXT,total_cents INT,status TEXT,cancelled_at TIMESTAMPTZ,created_at TIMESTAMPTZ DEFAULT NOW())');
  await db.query('INSERT INTO rahy_orders(id,full_name,dni,items_json,total_cents,status) VALUES($1,$2,$3,$4,$5,$6)',['1001','Cliente','12345678',items,11800,'Debe']);
  await db.exec(BILLING_SCHEMA);
  assert.equal((await POST(req({action:'emit'}))).status,400);
  assert.equal((await POST(req({version:3}))).status,409);
  const response=await POST(req());assert.equal(response.status,200);const first=await response.json();assert.equal(first.saved.version,1);assert.equal(first.saved.draft.igvCents,1800);
  assert.equal((await POST(req())).status,409);
  const updated=await POST(req({version:1,buyerName:'Cliente actualizado'}));assert.equal(updated.status,200);assert.equal((await updated.json()).saved.version,2);
  assert.equal((await POST(req({version:1}))).status,409);
  const list=await (await GET(new Request('https://rahy.test/api/owner/billing'))).json();assert.equal(list.canIssue,false);assert.equal(list.drafts.length,1);
  await db.query('UPDATE rahy_orders SET total_cents=12000 WHERE id=$1',['1001']);
  assert.equal((await POST(req({version:2}))).status,409);
  await db.query('UPDATE rahy_orders SET total_cents=11800,status=$1 WHERE id=$2',['Anulado','1001']);
  assert.equal((await POST(req({version:2}))).status,400);
  assert.equal((await db.query('SELECT version,status FROM rahy_billing_drafts')).rows[0].version,2);
  assert.equal((await db.query('SELECT version,status FROM rahy_billing_drafts')).rows[0].status,'Borrador');
 }finally{await db.close();}
});
