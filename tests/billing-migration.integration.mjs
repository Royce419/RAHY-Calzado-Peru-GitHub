import test from 'node:test';
import assert from 'node:assert/strict';
import {tsLoader} from './helpers/load-ts.mjs';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');

test('billing migration is repeatable and grants runtime draft access without altering orders',async()=>{
 const db=new PGlite();
 const sql=(parts,...values)=>{
  const text=parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,'');
  return {text,values,then(resolve,reject){return db.query(text,values).then(result=>result.rows).then(resolve,reject);}};
 };
 sql.query=text=>({text,values:[]});
 sql.transaction=queries=>db.transaction(async tx=>{const out=[];for(const q of queries)out.push((await tx.query(q.text,q.values)).rows);return out;});
 const {provisionBilling}=tsLoader({'../db/index':{getDb:()=>sql},'./index':{getDb:()=>sql}})('scripts/provision-billing.ts');
 try{
  await db.exec("CREATE ROLE rahy_web_runtime NOLOGIN; CREATE TABLE rahy_orders(id TEXT PRIMARY KEY,total_cents INT); INSERT INTO rahy_orders VALUES('1',11800)");
  await provisionBilling();await provisionBilling();
  assert.deepEqual((await db.query('SELECT * FROM rahy_orders')).rows,[{id:'1',total_cents:11800}]);
  await db.exec('SET ROLE rahy_web_runtime');
  await db.query('SELECT id,version,draft FROM rahy_billing_drafts LIMIT 0');
  await db.query(`INSERT INTO rahy_billing_drafts(id,order_id,source_items,source_total_cents,draft) VALUES('00000000-0000-4000-8000-000000000001','1','[]',11800,'{}')`);
  await db.query("UPDATE rahy_billing_drafts SET version=2 WHERE order_id='1'");
  await assert.rejects(db.exec('DELETE FROM rahy_billing_drafts'),/permission denied/);
  await assert.rejects(db.exec('UPDATE rahy_orders SET total_cents=1'),/permission denied/);
 }finally{await db.close();}
});
