import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../lib/daily-cash.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {dailyCash}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
test('uses Lima day and includes cancelled receipts without inventing refunds',()=>{
 const result=dailyCash([{id:'1',full_name:'Ana',status:'Anulado',payments:[{amount:10.15,at:'2026-09-12T03:00:00Z'},{amount:20,at:'2026-09-12T06:00:00Z'}]}],'2026-09-11');
 assert.equal(result.total,1015);assert.equal(result.entries.length,1);assert.equal(result.entries[0].cancelled,true);
});
test('does not infer receipts from totals or invalid dates',()=>{
 const result=dailyCash([{id:'1',full_name:'Ana',status:'Debe',payments:[{amount:100,at:'bad'},{amount:-5,at:'2026-09-11T12:00:00Z'}]},{id:'2',full_name:'Luis',status:'Pago concluido',payments:null}],'2026-09-11');
 assert.equal(result.total,0);assert.equal(result.invalid,2);
});
test('cash includes new advances and payments for older sales on their payment date',()=>{
 const result=dailyCash([
  {id:'old',full_name:'Cliente',status:'Debe',created_at:'2026-09-01',payments:[{kind:'Abono',amount:39.90,at:'2026-09-13T04:30:00Z'}]},
  {id:'new',full_name:'Cliente',status:'Debe',payments:[{kind:'Adelanto',amount:50,at:'2026-09-12T12:00:00Z'},{amount:89,at:'2026-09-13T05:00:00Z'}]},
 ],'2026-09-12');
 assert.equal(result.total,8990);
 assert.deepEqual(result.entries.map(entry=>entry.kind),['Abono','Adelanto']);
});
