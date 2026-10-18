import test from 'node:test';
import assert from 'node:assert/strict';
import {storageCapacity} from '../lib/storage-capacity.ts';
test('capacity thresholds use 70% and 85% of the configured quota',()=>{
 assert.equal(storageCapacity(699999999,'1').level,'normal');
 assert.equal(storageCapacity(700000000,'1').level,'warning');
 assert.equal(storageCapacity(850000000,'1').level,'critical');
 assert.equal(storageCapacity(850000000,'2').level,'normal');
 assert.equal(storageCapacity(850000000,'2').confirmed,true);
});
test('missing or invalid quota remains explicitly provisional',()=>{
 for(const value of [undefined,'',' ','0','-1','invalid','Infinity']){
  const result=storageCapacity(14000000,value);assert.equal(result.confirmed,false);assert.equal(result.quotaBytes,1000000000);assert.equal(result.percent,1.4);
 }
});
test('storage API rejects non-owner before reading database sizes',async()=>{
 const {readFile}=await import('node:fs/promises');const {default:ts}=await import('typescript');
 let allowed=false,queries=0;
 globalThis.storageMocks={ownerRequest:async()=>allowed,storageCapacity,getDb:()=>async()=>{queries++;return [{bytes:14000000,orders:991,customers:9}];}};
 const source=await readFile(new URL('../app/api/owner/storage/route.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"];?/g,(_,names)=>`const {${names}}=globalThis.storageMocks;`);
 const {GET}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 const request=new Request('https://example.test/api/owner/storage');
 assert.equal((await GET(request)).status,403);assert.equal(queries,0);
 allowed=true;const response=await GET(request);assert.equal(response.status,200);assert.equal((await response.json()).orders,991);assert.match(response.headers.get('Cache-Control'),/private, no-store/);
});
