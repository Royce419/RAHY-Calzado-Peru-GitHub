import test from 'node:test';
import assert from 'node:assert/strict';
import {registrationItemsKey,availableForRegistration} from '../lib/order-registration.ts';
import {nextOrderAction} from '../lib/order-operations.ts';
import {dailyCash,dailySalesSummary} from '../lib/daily-cash.ts';
const item={productId:37,color:'Rosado',size:37.5,quantity:1};
test('duplicate signature ignores row order and combines quantities but distinguishes source variant, size and color',()=>{
 assert.equal(registrationItemsKey([item,item]),registrationItemsKey([{...item,quantity:2}]));
 assert.equal(registrationItemsKey([item,{...item,productId:38}]),registrationItemsKey([{...item,productId:38},item]));
 for(const change of [{productId:38},{size:38},{color:'Negro'},{quantity:2}])assert.notEqual(registrationItemsKey([item]),registrationItemsKey([{...item,...change}]));
 for(const value of ['broken','{}',[],[{...item,quantity:0}]])assert.equal(registrationItemsKey(value),'');
});
test('stock availability subtracts all matching draft rows without borrowing stock from other variants',()=>{
 assert.equal(availableForRegistration(5,item,[item,item,{...item,productId:38,quantity:10}]),3);
 assert.equal(availableForRegistration(1,item,[item,item]),0);
});
test('next action follows dispatch review and buyer delivery, without treating agency arrival as delivery',()=>{
 const order={balance:50,balanceStatus:'Pendiente',balanceProofReceived:false,shippingStatus:'Empacado',products:[{quantity:2}],preparation:{}};
 assert.equal(nextOrderAction(order).kind,'separate');
 assert.equal(nextOrderAction({...order,preparation:{separated:true,checked:[1]}}).kind,'check');
 assert.equal(nextOrderAction({...order,preparation:{separated:true,checked:[2]}}).kind,'ship');
 assert.equal(nextOrderAction({...order,balanceStatus:'En revisión'}).kind,'review');
 assert.equal(nextOrderAction({...order,shippingStatus:'Enviado'}).kind,'track');
 assert.equal(nextOrderAction({...order,shippingStatus:'En destino'}).kind,'payment');
 assert.equal(nextOrderAction({...order,shippingStatus:'En destino',balance:0}).kind,'deliver');
 assert.equal(nextOrderAction({...order,shippingStatus:'Entregado',balance:0}).kind,'detail');
 assert.equal(nextOrderAction({...order,shippingStatus:'Retornado'}).kind,'return');
});
test('daily seller report separates current balances of selected sales from collections on older orders',()=>{
 const orders=[
 {id:'a',full_name:'Ana',created_at:'2026-09-12T14:00:00Z',status:'Debe',seller:'Rahy',total_cents:18900,balance_cents:13900,shipping_status:'Empacado',payments:[{amount:50,at:'2026-09-12T14:00:00Z'}]},
 {id:'b',full_name:'Luis',created_at:'2026-09-01T14:00:00Z',status:'Pago concluido',seller:'Jennifer',total_cents:18900,balance_cents:0,shipping_status:'Entregado',payments:[{amount:139,at:'2026-09-13T04:30:00Z'}]},
 {id:'c',full_name:'Luis',created_at:'2026-09-12T14:00:00Z',status:'Anulado',seller:'Rahy',total_cents:18900,balance_cents:13900,shipping_status:'Empacado',payments:[{amount:50,at:'2026-09-12T14:00:00Z'}]},
 ];
 const cash=dailyCash(orders,'2026-09-12'),report=dailySalesSummary(orders,'2026-09-12',cash.entries);
 assert.equal(report.salesCount,1);assert.equal(report.salesCents,18900);assert.equal(report.pendingShipping,1);assert.equal(report.balanceCents,13900);
 assert.equal(report.sellers.find(s=>s.seller==='Jennifer').collectedCents,13900);
 assert.equal(report.sellers.find(s=>s.seller==='Rahy').collectedCents,10000);
 assert.equal(cash.total,23900);
});
