import test from 'node:test';
import assert from 'node:assert/strict';
import {tsLoader} from './helpers/load-ts.mjs';

test('attention and history reject nonowners before any schema or business query',async()=>{
 let reads=0;const sql=()=>{reads++;throw new Error('Unexpected database access');};
 const load=tsLoader({db:{getDb:()=>sql,ensureInventoryTable:async()=>{reads++;}},'../../../../lib/owner-request':{ownerRequest:async()=>false},'../../../../../lib/owner-request':{ownerRequest:async()=>false},'../../../../db/catalog':{managedCatalog:async()=>[]},'../../../../../lib/catalog-audit':{ensureCatalogAudit:async()=>{reads++;}}});
 for(const file of ['app/api/owner/attention/route.ts','app/api/owner/catalog/history/route.ts']){
  const {GET}=load(file),response=await GET(new Request('https://example.test/api/owner/attention'));assert.equal(response.status,403);assert.equal(reads,0);assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 }
});
test('push subscription mutations require same-origin team session and approved provider',async()=>{
 let actor=null,queries=0,transactionCount=0;
 const sql=()=>{queries++;return {}};sql.transaction=async()=>{transactionCount++;};
 const {pushHandlers}=tsLoader({db:{getDb:()=>sql},'./push-notifications':{pushPublicKey:()=> 'public-key',ensureOwnerPush:async()=>{},validPushKeys:()=>true,validPushEndpoint:value=>typeof value==='string'&&value.startsWith('https://fcm.googleapis.com/')}})('lib/team-push-api.ts');
 const {POST,DELETE}=pushHandlers(async()=>actor);
 const request=(endpoint='https://fcm.googleapis.com/test',origin='https://example.test')=>new Request('https://example.test/api/admin/push',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({endpoint,keys:{p256dh:'test',auth:'test'}})});
 assert.equal((await POST(request())).status,403);assert.equal(queries,0);
 actor={kind:'staff',id:'staff-a',sessionId:'session-a'};assert.equal((await POST(request(undefined,'https://evil.test'))).status,403);assert.equal(queries,0);
 assert.equal((await POST(request('https://localhost/'))).status,400);assert.equal(queries,0);
 assert.equal((await POST(request())).status,200);assert.equal(transactionCount,1);
 assert.equal((await DELETE(request())).status,200);assert.equal(queries,4);
});

test('attention counts low stock only for registered live variants and combines canonical variants',async()=>{
 const sql=async parts=>parts.join('').includes('rahy_orders')?[]:[{product_id:101,color:'Negro',size:38,stock:1},{product_id:100,color:'Negro',size:38,stock:3},{product_id:100,color:'Negro',size:39,stock:0},{product_id:200,color:'Negro',size:40,stock:0}];
 const {GET}=tsLoader({db:{getDb:()=>sql,ensureInventoryTable:async()=>{}},'../../../../lib/owner-request':{ownerRequest:async()=>true},'../../../../db/catalog':{managedCatalog:async()=>[{id:100,code:'T',model:'Prueba'}]},'../../../../lib/catalog-prices':{baseProductId:id=>id===101?100:id},'../../../../lib/catalog-color':{catalogColorName:(_id,color)=>color}})('app/api/owner/attention/route.ts');
 const response=await GET(new Request('https://example.test/api/owner/attention'));assert.equal(response.status,200);const data=await response.json();assert.equal(data.lowStockCount,1);assert.equal(data.lowStock[0].size,39);assert.equal(data.lowStock[0].stock,0);
});
