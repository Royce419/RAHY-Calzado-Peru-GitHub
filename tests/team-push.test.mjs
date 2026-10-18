import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {orderPushMessage} from '../lib/push-order-message.ts';
import {staffAllowed} from '../lib/staff-permissions.ts';
import {tsLoader} from './helpers/load-ts.mjs';
test('messages describe purchased products with bounded text and distinguish receipts from concluded payments',()=>{
 const order={id:'701500',full_name:'Ana\nPérez',items_json:JSON.stringify([{quantity:2,model:'Tundra',color:'Negro',size:38}])};
 assert.equal(orderPushMessage(order,'order').title,'Ana Pérez · Nueva compra');assert.match(orderPushMessage(order,'order').body,/2× Tundra · Negro · talla 38/);
 assert.equal(orderPushMessage(order,'receipt').title,'Ana Pérez · Comprobante recibido');assert.equal(orderPushMessage({...order,items_json:'broken'},'payment').body,'Cliente: Ana Pérez. Abre el pedido para revisar los productos.');
 assert.throws(()=>orderPushMessage({...order,id:'../../outside'},'order'));
 const many=orderPushMessage({...order,full_name:'X'.repeat(300),items_json:Array.from({length:8},()=>({model:'M'.repeat(200),quantity:1,color:'C'.repeat(100),size:38}))},'order');assert.ok(many.title.length<120);assert.ok(many.body.length<=650);assert.match(many.body,/4 productos más/);
});
test('team subscriptions accept owner and active identified workers, never shared admin or customers',async()=>{
 let owner=false,customer=null,staff=null,session=null;
 const {pushRecipient}=tsLoader({'./owner-request':{ownerRequest:async()=>owner},'./staff-auth':{staffFromRequest:async()=>staff},'./customer-auth':{customerIdFromRequest:async()=>customer},'./device-sessions':{deviceSessionFromRequest:async()=>session}})('lib/push-recipient.ts');const request=new Request('https://example.test/api/admin/push');
 assert.equal(await pushRecipient(request),null);customer='customer';assert.equal(await pushRecipient(request),null);
 owner=true;session={id:'owner-session',subject:'customer'};assert.deepEqual(JSON.parse(JSON.stringify(await pushRecipient(request))),{kind:'owner',id:'customer',sessionId:'owner-session'});
 owner=false;staff={id:'worker',role:'operator'};session={id:'staff-session',subject:'worker'};assert.equal((await pushRecipient(request)).kind,'staff');assert.equal(await pushRecipient(request,true),null);
 staff={id:'worker',role:'other'};assert.equal(await pushRecipient(request),null);
 for(const role of ['operator','manager'])for(const method of ['GET','POST','DELETE'])assert.equal(staffAllowed(role,method,'/api/admin/push'),true);
});
test('the actual service worker shows client and products, opens the exact order and bounds malicious links',async()=>{
 const handlers={},shown=[];let pending,opened;
 vm.runInNewContext(fs.readFileSync('public/owner-push-sw.js','utf8'),{URL,encodeURIComponent,self:{location:{origin:'https://example.test'},addEventListener:(name,callback)=>{handlers[name]=callback;},registration:{showNotification:async(title,options)=>{shown.push({title,...options});}},clients:{matchAll:async()=>[],openWindow:async url=>{opened=url;}}}});
 const message=orderPushMessage({id:'701500',full_name:'Ana Pérez',items_json:[{model:'Tundra',quantity:2,color:'Negro',size:38}]},'order');
 handlers.push({data:{json:()=>message},waitUntil:promise=>{pending=promise;}});await pending;assert.equal(shown[0].title,'Ana Pérez · Nueva compra');assert.equal(shown[0].body,'Cliente: Ana Pérez. Compró: 2× Tundra · Negro · talla 38');
 handlers.notificationclick({notification:{data:shown[0].data,close:()=>{}},waitUntil:promise=>{pending=promise;}});await pending;assert.equal(opened,'https://example.test/admin-pedidos?pedido=701500');
 handlers.notificationclick({notification:{data:{orderId:'https://evil.test'},close:()=>{}},waitUntil:promise=>{pending=promise;}});await pending;assert.equal(opened,'https://example.test/admin-pedidos');
 handlers.push({data:{json:()=>{throw new Error('invalid');}},waitUntil:promise=>{pending=promise;}});await pending;assert.match(shown[1].title,/RAHY Perú/);
});
