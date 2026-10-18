import test from 'node:test';
import assert from 'node:assert/strict';
import {storeNotifications} from '../lib/store-notifications.ts';
import {tsLoader} from './helpers/load-ts.mjs';

const order = {id:'701500', full_name:'Cliente de prueba', created_at:'2026-10-18T14:00:00Z', status:'Debe', total_cents:18900, balance_cents:8900, payments:[{amount:100,at:'2026-10-18T14:00:00Z'}]};
test('an advance, a receipt or an inconsistent balance never announces a concluded payment', () => {
  for (const change of [{}, {status:'En revisión'}, {status:'Pago concluido'}, {status:'Anulado',balance_cents:0}, {status:'Debe',balance_cents:0}]) {
    const events = storeNotifications([{...order,...change}],[]);
    assert.equal(events.length,1); assert.equal(events[0].kind,'order');
    assert.match(events[0].href,/pedido=701500/);
  }
});
test('concluded payments use stable identities and the latest recorded payment date', () => {
  const paid = {...order,status:'Pago concluido',balance_cents:0,payments:JSON.stringify([...order.payments,{amount:89,at:'2026-10-18T15:00:00Z'}])};
  const events=storeNotifications([paid],[{id:'customer',full_name:'Ana',created_at:'2026-10-18T14:30:00Z'}]);
  assert.deepEqual(events.map(event=>event.kind),['payment','customer','order']);
  assert.equal(events[0].at,'2026-10-18T15:00:00.000Z');
  assert.deepEqual(storeNotifications([paid],[]),storeNotifications([paid],[]));
  assert.equal(events[0].totalCents,18900);
});
test('invalid legacy data is controlled and notification links cannot escape the order route', () => {
  const events=storeNotifications([{...order,id:'x&admin=true',status:'Pago concluido',balance_cents:0,payments:'broken',total_cents:NaN}, {...order,created_at:'invalid'}],[{id:'bad',full_name:'Bad',created_at:'invalid'}]);
  assert.equal(events.length,2);assert.ok(events.every(event=>event.totalCents===null));
  assert.equal(events[0].href,'/admin-pedidos?pedido=x%26admin%3Dtrue');
  assert.equal(new Set(events.map(event=>event.id)).size,2);
});
test('the feed is bounded and sorted newest first', () => {
  const events=storeNotifications(Array.from({length:40},(_,i)=>({...order,id:String(i),status:'Pago concluido',balance_cents:0})),Array.from({length:10},(_,i)=>({id:String(i),full_name:'Cliente',created_at:'2026-10-19T00:00:00Z'})));
  assert.equal(events.length,60);assert.equal(events[0].kind,'customer');
  assert.ok(events.every((event,i)=>i===0||events[i-1].at>=event.at));
});
test('the endpoint authenticates before querying and never discloses provider errors',async()=>{
  let allowed=false,accountId='owner-a',queries=0,fail=false;
  const load=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>allowed},
    '../../../../lib/customer-auth':{customerIdFromRequest:async()=>accountId},
    db:{getDb:()=>async parts=>{queries++;if(fail)throw new Error('private database connection string');return parts.join('').includes('rahy_orders')?[order]:[];}},
  });
  const {GET}=load('app/api/owner/notifications/route.ts');
  const request=()=>new Request('https://example.test/api/owner/notifications');
  let response=await GET(request());assert.equal(response.status,403);assert.equal(queries,0);
  allowed=true;accountId=null;response=await GET(request());assert.equal(response.status,403);assert.equal(queries,0);
  accountId='owner-a';response=await GET(request());assert.equal(response.status,200);assert.equal(queries,2);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Vary'),'Cookie');
  const data=await response.json();assert.equal(data.accountId,'owner-a');assert.equal(data.notifications.length,1);
  assert.equal(data.notifications[0].kind,'order');assert.equal('payments' in data.notifications[0],false);
  fail=true;response=await GET(request());assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/connection|string/);
});
