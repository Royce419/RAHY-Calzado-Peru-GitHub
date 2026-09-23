import assert from 'node:assert/strict';
import test from 'node:test';
import {reconcilePaidOrders} from '../scripts/reconcile-paid-orders.mjs';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');

test('paid balance reconciliation backs up only active paid debts, preserves collections, and is repeatable',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE TABLE rahy_orders(id TEXT PRIMARY KEY,created_at TIMESTAMPTZ,status TEXT,cancelled_at TIMESTAMPTZ,total_cents INTEGER,balance_cents INTEGER,payments JSONB DEFAULT '[]',status_history JSONB DEFAULT '[]');
   INSERT INTO rahy_orders(id,created_at,status,total_cents,balance_cents) VALUES
   ('paid','2026-09-17','Pago concluido',13900,8900),('old','2026-08-31','Pago concluido',10000,5000),
   ('due','2026-09-17','Debe',20000,15000),('settled','2026-09-17','Pago concluido',10000,0),
   ('cancelled','2026-09-17','Anulado',10000,5000),('cancelled-paid','2026-09-17','Pago concluido',10000,5000);
   UPDATE rahy_orders SET cancelled_at=NOW() WHERE id='cancelled-paid';`);
  const sql=(parts,...values)=>{
   const text=parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,'');
   return {text,values,then:(resolve,reject)=>db.query(text,values).then(r=>r.rows).then(resolve,reject)};
  };
  sql.transaction=async queries=>{
   await db.exec('BEGIN');try{const results=[];for(const q of queries)results.push((await db.query(q.text,q.values)).rows);await db.exec('COMMIT');return results;}
   catch(e){await db.exec('ROLLBACK');throw e;}
  };
  const preview=await reconcilePaidOrders(sql);assert.equal(preview.before.affected_orders,2);assert.equal(Number(preview.before.september_correction_cents),8900);
  assert.equal((await sql`SELECT balance_cents FROM rahy_orders WHERE id='paid'`)[0].balance_cents,8900);
  const result=await reconcilePaidOrders(sql,{apply:true});assert.equal(result.applied.updated_orders,2);
  assert.equal(Number(result.applied.corrected_cents),13900);assert.equal(result.after.affected_orders,0);
  assert.equal(Number(result.after.september_balance_cents),15000);
  assert.equal(result.before.september_sales_cents,result.after.september_sales_cents);
  const backup=await sql`SELECT * FROM rahy_paid_balance_backup ORDER BY order_id`;assert.equal(backup.length,2);assert.equal(backup[1].before_data.balance_cents,8900);
  const paid=(await sql`SELECT * FROM rahy_orders WHERE id='paid'`)[0];assert.equal(paid.balance_cents,0);assert.deepEqual(paid.payments,[]);assert.equal(paid.status_history[0].previousBalance,89);
  assert.equal((await sql`SELECT balance_cents FROM rahy_orders WHERE id='due'`)[0].balance_cents,15000);
  assert.equal((await sql`SELECT balance_cents FROM rahy_orders WHERE id='cancelled-paid'`)[0].balance_cents,5000);
  assert.equal((await reconcilePaidOrders(sql,{apply:true})).applied.updated_orders,0);
 }finally{await db.close();}
});
