import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../lib/published-catalog-client.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const response=id=>({ok:true,json:async()=>({products:[{id}],settings:[]})});
function setup(){let now=0;const calls=[],exports={};vm.runInNewContext(code,{exports,AbortSignal,Date:{now:()=>now},fetch:(url,options)=>new Promise((resolve,reject)=>calls.push({url,options,resolve,reject}))});return {load:exports.loadPublishedCatalog,calls,advance:ms=>now+=ms};}
test('catalog consumers share simultaneous and recent requests; stale data gets fetched again',async()=>{
 const state=setup(),a=state.load(),b=state.load();assert.equal(state.calls.length,1);
 state.calls[0].resolve(response(1));assert.deepEqual(await a,await b);
 await state.load();assert.equal(state.calls.length,1);
 state.advance(60000);const c=state.load();assert.equal(state.calls.length,2);state.calls[1].resolve(response(2));assert.equal((await c).products[0].id,2);
});
test('publication bypasses cache and old in-flight results cannot replace the new snapshot',async()=>{
 const state=setup(),old=state.load(),fresh=state.load(true),alsoFresh=state.load(true);
 assert.equal(state.calls.length,2);assert.equal(state.calls[1].url,'/api/catalog?fresh=1');assert.equal(state.calls[1].options.cache,'no-store');
 state.calls[1].resolve(response(2));await fresh;await alsoFresh;
 state.calls[0].resolve(response(1));await old;
 assert.equal((await state.load()).products[0].id,2);assert.equal(state.calls.length,2);
});
test('failed catalog loads are retryable and do not become cached successes',async()=>{
 const state=setup(),failed=state.load();state.calls[0].resolve({ok:false});await assert.rejects(failed);
 const retry=state.load();assert.equal(state.calls.length,2);state.calls[1].resolve(response(3));assert.equal((await retry).products[0].id,3);
});
