import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const source=readFileSync(new URL('../app/admin-pedidos/useOrdersRefresh.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup({paused=false,fetcher=async()=>({ok:true,json:async()=>({orders:[{id:'701500',shippingStatus:'Enviado'}]})})}={}){
 const effects=[],intervals=[],listeners=new Map(),updates=[];let calls=0;let now=0;
 class Clock extends Date { static now(){return now;} }
 const react={useCallback:fn=>fn,useRef:value=>({current:value}),useState:value=>[value,()=>{}],useEffect:fn=>effects.push(fn)};
 const window={setTimeout:()=>1,clearTimeout:()=>{},setInterval:(fn,delay)=>{intervals.push({fn,delay});return 2;},clearInterval:()=>{},addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key)};
 const document={visibilityState:'visible',addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key)};
 const exports={};vm.runInNewContext(code,{exports,require:()=>react,window,document,Date:Clock,AbortController,fetch:(...args)=>{calls++;return fetcher(...args);}});
 const hook=exports.useOrdersRefresh(orders=>updates.push(orders),paused);
 const cleanups=effects.map(fn=>fn());
 return {advance:ms=>{now+=ms;},hook,intervals,listeners,updates,document,get calls(){return calls;},cleanup:()=>cleanups.forEach(fn=>fn?.())};
}
test('server-provided orders avoid a duplicate entry request; automatic requests are throttled',async()=>{
 const state=setup();await flush();assert.equal(state.calls,0);assert.equal(state.intervals[0].delay,120000);
 state.advance(110000);state.listeners.get('pointerdown')();state.advance(10000);state.intervals[0].fn();await flush();assert.equal(state.calls,1);
 state.listeners.get('online')();state.listeners.get('visibilitychange')();await flush();assert.equal(state.calls,1);
 state.document.visibilityState='hidden';state.advance(120000);state.intervals[0].fn();await flush();assert.equal(state.calls,1);
 state.document.visibilityState='visible';state.listeners.get('visibilitychange')();await flush();assert.equal(state.calls,2);
 state.cleanup();assert.equal(state.listeners.size,0);
});
test('saving pauses automatic and manual refreshes',async()=>{
 const state=setup({paused:true});await state.hook.refresh();assert.equal(state.calls,0);assert.equal(state.intervals.length,0);
});
test('a cancelled list request cannot overwrite a status saved while it was loading',async()=>{
 let resolve;const response=new Promise(done=>{resolve=done;});
 const state=setup({fetcher:()=>response});void state.hook.refresh();assert.equal(state.calls,1);
 state.cleanup();resolve({ok:true,json:async()=>({orders:[{id:'701500',shippingStatus:'Empacado'}]})});await flush();
 assert.equal(state.updates.length,0);
});

test('idle panel stops polling and resumes on interaction; manual refresh remains available',async()=>{
 const state=setup();await flush();
 state.advance(120000);state.intervals[0].fn();await flush();assert.equal(state.calls,0);
 state.listeners.get('pointerdown')();await flush();assert.equal(state.calls,1);
 state.advance(120000);state.intervals[0].fn();await flush();assert.equal(state.calls,1);
 state.listeners.get('keydown')();await flush();assert.equal(state.calls,2);
 await state.hook.refresh();assert.equal(state.calls,3);
 state.cleanup();assert.equal(state.listeners.size,0);
});
