import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync(new URL('../lib/browser-activity.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
test('unattended or hidden tabs stop network eligibility and interaction resumes once',()=>{
 let now=0,resumes=0;const listeners=new Map();
 const target={addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:event=>listeners.delete(event)};
 const document={...target,visibilityState:'visible'},exports={};
 vm.runInNewContext(code,{exports,window:target,document,Date:{now:()=>now}});
 const activity=exports.watchBrowserActivity(()=>resumes++);
 assert.equal(activity.isActive(),true);now=120000;assert.equal(activity.isActive(),false);
 listeners.get('pointerdown')();assert.equal(activity.isActive(),true);assert.equal(resumes,1);
 listeners.get('scroll')();assert.equal(resumes,1);
 document.visibilityState='hidden';assert.equal(activity.isActive(),false);
 now+=300000;document.visibilityState='visible';listeners.get('visibilitychange')();assert.equal(resumes,2);
 activity.dispose();assert.equal(listeners.size,0);
});
test('dashboard sections query only while in view and release their observer',()=>{
 let onIntersection,resumes=0,disconnected=false;const listeners=new Map();
 const target={addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:event=>listeners.delete(event)};
 const element={},document={...target,visibilityState:'visible',getElementById:()=>element},exports={};
 class Observer{constructor(fn){onIntersection=fn;}observe(node){assert.equal(node,element);}disconnect(){disconnected=true;}}
 vm.runInNewContext(code,{exports,window:target,document,IntersectionObserver:Observer,Date:{now:()=>1000}});
 const activity=exports.watchBrowserActivity(()=>resumes++,120000,'atencion');
 assert.equal(activity.isActive(),false);listeners.get('scroll')();assert.equal(resumes,0);
 onIntersection([{isIntersecting:true}]);assert.equal(activity.isActive(),true);assert.equal(resumes,1);
 onIntersection([{isIntersecting:false}]);assert.equal(activity.isActive(),false);
 listeners.get('scroll')();assert.equal(resumes,1);
 document.visibilityState='hidden';onIntersection([{isIntersecting:true}]);assert.equal(resumes,1);
 activity.dispose();assert.equal(disconnected,true);assert.equal(listeners.size,0);
});
