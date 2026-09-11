import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const {PGlite}=await import(process.env.PGLITE_TEST_MODULE||'@electric-sql/pglite');
test('customer schema migrates once and uses one read on subsequent cold starts',async()=>{
 const db=new PGlite();let count=0;
 globalThis.schemaNeon=()=>async(parts,...values)=>{
  count++;
  return (await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
 };
 process.env.DATABASE_URL='postgres://test';
 const source=await readFile(new URL('../db/index.ts',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
 .replace(/import .*ORDER_NUMBERING_MIGRATION.*;/,'const ORDER_NUMBERING_MIGRATION="";')
 .replace(/import .*neon.*;/,'const neon=globalThis.schemaNeon;');
 const cold=async n=>import('data:text/javascript;base64,'+Buffer.from(compiled+'\n//'+n).toString('base64'));
 try{
  await (await cold(1)).ensureCustomersTable();
  count=0;
  await (await cold(2)).ensureCustomersTable();
  assert.equal(count,1);
  await db.exec('ALTER TABLE rahy_customers DROP COLUMN totp_pending_secret');
  await (await cold(3)).ensureCustomersTable();
  await db.query('SELECT totp_pending_secret FROM rahy_customers');
  await db.exec('DROP INDEX rahy_customers_email_lower_idx');
  await (await cold(4)).ensureCustomersTable();
  const result=await db.query("SELECT 1 FROM pg_indexes WHERE indexname='rahy_customers_email_lower_idx'");
  assert.equal(result.rows.length,1);
 }finally{await db.close();delete globalThis.schemaNeon;}
});
