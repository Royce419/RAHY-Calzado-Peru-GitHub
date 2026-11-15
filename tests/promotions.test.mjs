import test from 'node:test';
import assert from 'node:assert/strict';
import {activePromotion,promotionPrice,parsePromotion,PROMOTION_DURATION_MS} from '../lib/promotions.ts';
import {tsLoader} from './helpers/load-ts.mjs';

const now = Date.parse('2026-10-18T18:00:00Z');
const product = {id:186,code:'K3',model:'K3',gender:'Hombre',category:'Sport',price:169,image:'/catalog/k3/negro.webp',colors:[{name:'Negro',hex:'#111111',image:'/catalog/k3/negro.webp'},{name:'Habano',hex:'#b17a40',image:'/catalog/k3/habano.webp'}]};
const input = {price:149,colors:['Negro'],sizes:[38,39]};

test('promotion lasts exactly 24h and expires at the boundary without altering regular price',()=>{
  const promotion=parsePromotion(input,product,now);
  assert.equal(Date.parse(promotion.endsAt)-Date.parse(promotion.startsAt),PROMOTION_DURATION_MS);
  assert.equal(activePromotion(promotion,169,now-1),null);
  assert.equal(promotionPrice(169,promotion,now,{color:'Negro',size:38}),149);
  assert.equal(promotionPrice(169,promotion,now+PROMOTION_DURATION_MS-1,{color:'Negro',size:38}),149);
  assert.equal(promotionPrice(169,promotion,now+PROMOTION_DURATION_MS,{color:'Negro',size:38}),169);
  assert.equal(product.price,169);
  assert.equal(promotion.durationHours,24);
  assert.equal(promotionPrice(140,promotion,now),140,'a later lower regular price must not be increased by a campaign');
});
test('promotion duration is editable while legacy 24-hour records remain valid',()=>{
  const promotion=parsePromotion({...input,durationHours:72},product,now);
  assert.equal(promotion.durationHours,72);
  assert.equal(Date.parse(promotion.endsAt)-Date.parse(promotion.startsAt),72*60*60*1000);
  assert.equal(promotionPrice(169,promotion,now+71*60*60*1000),149);
  assert.equal(promotionPrice(169,promotion,now+72*60*60*1000),169);
  const legacy={...promotion,durationHours:undefined,endsAt:new Date(now+PROMOTION_DURATION_MS).toISOString()};
  assert.equal(promotionPrice(169,legacy,now),149);
  for(const durationHours of [0,1.5,721,'24']) assert.throws(()=>parsePromotion({...input,durationHours},product,now));
});
test('scoped promotions cannot leak to nonparticipating colors or sizes',()=>{
  const promotion=parsePromotion(input,product,now);
  assert.equal(promotionPrice(169,promotion,now,{color:'Habano',size:38}),169);
  assert.equal(promotionPrice(169,promotion,now,{color:'Negro',size:40}),169);
  assert.equal(promotionPrice(169,promotion,now,{color:'Negro',size:39}),149);
  const all=parsePromotion({...input,colors:[],sizes:[]},product,now);
  assert.equal(promotionPrice(169,all,now,{color:'Habano',size:45}),149);
});
test('scheduled campaigns use absolute instants and reject invalid prices, variants and schedules',()=>{
  const startsAt='2026-10-19T05:00:00.000Z';
  const promotion=parsePromotion({...input,startsAt},product,now);
  assert.equal(promotionPrice(169,promotion,Date.parse(startsAt)-1),169);
  assert.equal(promotionPrice(169,promotion,Date.parse(startsAt)),149);
  for(const change of [{price:0},{price:169},{price:180},{price:1.234},{colors:['Inventado']},{colors:null},{sizes:['38']},{sizes:[38.2]},{sizes:[51]},{startsAt:'2026-01-01T00:00:00Z'},{startsAt:'2028-01-01T00:00:00Z'},{startsAt:'2026-10-19T05:00:00'}]) assert.throws(()=>parsePromotion({...input,...change},product,now));
  assert.equal(activePromotion({...promotion,endsAt:'invalid'},169,now),null);
  assert.equal(promotionPrice(169,null,now),169);
});

test('promotion API enforces permissions, persists scopes atomically, audits changes and cancels without changing prices',async t=>{
  const {PGlite}=await import('@electric-sql/pglite');
  const database=new PGlite(); t.after(()=>database.close());
  const query=(text,values=[])=>({text,values,then(resolve,reject){return database.query(text,values).then(r=>r.rows).then(resolve,reject);}});
  const sql=(parts,...values)=>query(parts.reduce((text,part,i)=>text+(i?'$'+i:'')+part,''),values);
  sql.query=query;
  sql.transaction=async queries=>{await database.exec('BEGIN');try{const rows=[];for(const q of queries)rows.push((await database.query(q.text,q.values)).rows);await database.exec('COMMIT');return rows;}catch(error){await database.exec('ROLLBACK');throw error;}};
  let allowed=false;
  const load=tsLoader({db:{getDb:()=>sql},'./index':{getDb:()=>sql},'../lib/manual-order-catalog':{manualOrderCatalog:[product]},'../../../../lib/catalog-access':{catalogRequest:async()=>allowed}});
  const audit=load('lib/catalog-audit.ts');
  const route=tsLoader({db:{getDb:()=>sql},'../../../../db/catalog':load('db/catalog.ts'),'../../../../lib/catalog-access':{catalogRequest:async()=>allowed},'../../../../lib/catalog-audit':{ensureCatalogAudit:audit.ensureCatalogAudit,catalogActor:async()=>({id:'test-owner',name:'Propietario',role:'owner'})}})('app/api/owner/promotions/route.ts');
  const send=(body,origin='https://example.test')=>route.PATCH(new Request('https://example.test/api/owner/promotions',{method:'PATCH',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)}));
  assert.equal((await send({id:186,...input})).status,403);
  allowed=true;
  assert.equal((await send({id:186,...input},'https://evil.test')).status,403);
  assert.equal((await send({id:999999,...input})).status,404);
  assert.equal((await send({id:186,...input,price:169})).status,400);
  const response=await send({id:186,...input,durationHours:48}); assert.equal(response.status,200,await response.clone().text());
  const saved=(await response.json()).products.find(p=>p.id===186);
  assert.equal(saved.price,169);assert.equal(saved.promotion.price,149);assert.deepEqual(saved.promotion.sizes,[38,39]);
  assert.equal(saved.promotion.durationHours,48);assert.equal(Date.parse(saved.promotion.endsAt)-Date.parse(saved.promotion.startsAt),48*60*60*1000);
  let history=await database.query('SELECT actor,after_data FROM rahy_catalog_audit');assert.equal(history.rows.length,1);assert.equal(history.rows[0].actor.role,'owner');assert.equal(history.rows[0].after_data.promotion.price,149);
  await sql`UPDATE rahy_catalog_settings SET settings=settings || '{"price":175,"originalPrice":199,"featured":true}'::jsonb WHERE product_id=186`;
  assert.equal((await send({id:186,cancel:true})).status,200);
  const [settings]=await sql`SELECT settings FROM rahy_catalog_settings WHERE product_id=186`;
  assert.equal(settings.settings.promotion,null);assert.equal(settings.settings.price,175);assert.equal(settings.settings.originalPrice,199);assert.equal(settings.settings.featured,true);
  await sql`UPDATE rahy_catalog_settings SET settings=settings || '{"deleted":true}'::jsonb WHERE product_id=186`;
  assert.equal((await send({id:186,...input})).status,400);
});
