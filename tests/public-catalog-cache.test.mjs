import test from 'node:test';
import assert from 'node:assert/strict';
import {publicCatalogResponse,invalidatePublicCatalog} from '../lib/public-catalog-cache.ts';

test('public catalog shares reads, bypasses fresh, invalidates after edits and never caches failures', async()=>{
 const entries=new Map();let reads=0;
 const previous=globalThis.caches;
 globalThis.caches={open:async()=>({match:async req=>entries.get(req.url)?.clone(),put:async(req,res)=>{entries.set(req.url,res.clone());},delete:async req=>entries.delete(req.url)})};
 try {
  const request=new Request('https://rahy.test/api/catalog');
  const load=async()=>({products:[{id:++reads}],settings:[]});
  assert.equal((await publicCatalogResponse(request,load)).headers.get('x-catalog-cache'),'MISS');
  assert.equal((await publicCatalogResponse(new Request(request.url+'?ignored=1'),load)).headers.get('x-catalog-cache'),'HIT');
  assert.equal(reads,1);
  assert.match([...entries.values()][0].headers.get('cache-control'),/max-age=60/);
  const fresh=await publicCatalogResponse(new Request(request.url+'?fresh=1'),load);
  assert.equal(fresh.headers.get('cache-control'),'no-store');assert.equal(reads,2);
  await invalidatePublicCatalog(new Request('https://rahy.test/api/owner/promotions',{method:'PATCH'}));
  assert.equal((await publicCatalogResponse(request,load)).headers.get('x-catalog-cache'),'MISS');assert.equal(reads,3);
  await invalidatePublicCatalog(request);
  await assert.rejects(publicCatalogResponse(request,async()=>{throw new Error('offline');}));
  assert.equal(entries.size,0);
  let finish;const pending=publicCatalogResponse(request,()=>new Promise(resolve=>{finish=resolve;}));
  while(!finish)await new Promise(resolve=>setImmediate(resolve));
  await invalidatePublicCatalog(request);finish({products:[],settings:[]});await pending;
  assert.equal(entries.size,0,'an in-flight read cannot refill a locally invalidated cache');
 }finally{if(previous===undefined)delete globalThis.caches;else globalThis.caches=previous;}
});

test('catalog remains available when edge cache is unavailable',async()=>{
 await invalidatePublicCatalog(new Request('http://localhost/api/catalog'));
 const response=await publicCatalogResponse(new Request('http://localhost/api/catalog'),async()=>({products:[],settings:[]}));
 assert.equal(response.status,200);assert.equal(response.headers.get('x-catalog-cache'),'MISS');
});

test('catalog uses a short local cache and shares an in-flight read without the edge Cache API',async()=>{
 const previous=globalThis.caches;delete globalThis.caches;
 let reads=0,finish;
 try {
  const request=new Request('http://local.test/api/catalog');
  await invalidatePublicCatalog(request);
  const first=publicCatalogResponse(request,()=>new Promise(resolve=>{reads++;finish=resolve;}));
  while(!finish)await new Promise(resolve=>setImmediate(resolve));
  const shared=publicCatalogResponse(request,async()=>{reads++;return {products:[],settings:[]};});
  finish({products:[{id:1}],settings:[]});
  assert.equal((await first).headers.get('x-catalog-cache'),'MISS');
  assert.equal((await shared).headers.get('x-catalog-cache'),'HIT');
  assert.equal((await publicCatalogResponse(request,async()=>{reads++;return {};})).headers.get('x-catalog-cache'),'HIT');
  assert.equal(reads,1);
  assert.equal((await publicCatalogResponse(new Request(request.url+'?fresh=1'),async()=>{reads++;return {products:[],settings:[]};})).headers.get('x-catalog-cache'),'BYPASS');
  assert.equal(reads,2);
  await invalidatePublicCatalog(request);
  assert.equal((await publicCatalogResponse(request,async()=>{reads++;return {products:[],settings:[]};})).headers.get('x-catalog-cache'),'MISS');
  assert.equal(reads,3);
 }finally{if(previous===undefined)delete globalThis.caches;else globalThis.caches=previous;}
});
