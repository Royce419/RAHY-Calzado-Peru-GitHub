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
