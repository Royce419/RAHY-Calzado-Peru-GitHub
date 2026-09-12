import test from 'node:test';
import assert from 'node:assert/strict';
import {validReviewQuantities,dispatchReady,orderDelay,orderReference,adminOrderLink} from '../lib/order-operations.ts';
const products=[{quantity:2},{quantity:1}];
test('dispatch requires separation and every pair, with exact per-product counts',()=>{
 for(const counts of [[],[2],[2,2],[2.5,1],[-1,1],['2',1],[NaN,1]])assert.equal(validReviewQuantities(products,counts),false);
 assert.equal(validReviewQuantities(products,[1,1]),true);
 assert.equal(dispatchReady(products,{separated:true,checked:[1,1]}),false);
 assert.equal(dispatchReady(products,{separated:false,checked:[2,1]}),false);
 assert.equal(dispatchReady(products,{separated:true,checked:[2,1]}),true);
 assert.equal(dispatchReady([],{separated:true,checked:[]}),false);
 assert.equal(validReviewQuantities([null],[0]),false);
});
const base={createdAt:'2026-09-10T04:59:00Z',shippingStatus:'Empacado',statusHistory:[]};
test('delay counts calendar days in Peru and starts again at separation',()=>{
 const now=Date.parse('2026-09-12T05:01:00Z');
 assert.deepEqual(orderDelay(base,now),{stage:'Por separar',days:3,overdue:true});
 assert.deepEqual(orderDelay({...base,preparation:{separated:true,at:'2026-09-12T04:59:00Z'}},now),{stage:'Espera de despacho',days:1,overdue:false});
 assert.equal(orderDelay(base,now,4).overdue,false);
});
test('transit uses latest real shipping event and never invents a date from the sale',()=>{
 const now=Date.parse('2026-09-12T18:00:00Z');
 const order={...base,shippingStatus:'Enviado',statusHistory:[{status:'Envío: Enviado',at:'2026-09-01T18:00:00Z'},{status:'Envío: Enviado',at:'2026-09-10T18:00:00Z'},{status:'Envío: Enviado',at:'invalid'}]};
 assert.deepEqual(orderDelay(order,now),{stage:'En tránsito',days:2,overdue:false});
 assert.equal(orderDelay({...order,statusHistory:[]},now).days,null);
 for(const shippingStatus of ['En destino','Retornado'])assert.equal(orderDelay({...order,shippingStatus},now),null);
});
test('box links accept only order references and always stay in the admin panel',()=>{
 assert.equal(adminOrderLink('701311'),'/admin-pedidos?pedido=701311');
 for(const value of ['https://evil.test','//evil.test','../admin','x&unlocked=1','a'.repeat(81),null])assert.equal(orderReference(value),'');
});
