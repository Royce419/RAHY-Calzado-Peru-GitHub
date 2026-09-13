import test from 'node:test';
import assert from 'node:assert/strict';
import { adminOrderData } from '../lib/admin-order-data.ts';
import { matchesOrderFilter } from '../lib/admin-order-view.ts';

test('returned orders retain their shipping status when reloaded and remain filterable', () => {
 const [order] = adminOrderData([{id:'TEST',created_at:new Date().toISOString(),items_json:'[]',total_cents:15900,balance_cents:10900,status:'Debe',shipping_status:'Retornado'}]);
 assert.equal(order.shippingStatus,'Retornado');
 assert.equal(order.paymentStatus,'Debe');
 assert.equal(order.balance,109);
 assert.equal(matchesOrderFilter(order,'Retornado'),true);
 assert.equal(matchesOrderFilter(order,'Empacado'),false);
 assert.equal(matchesOrderFilter(order,'Enviado'),false);
});

 test('delivery to the buyer is distinct from destination and preserves the payment balance',()=>{
 const [order]=adminOrderData([{id:'DELIVERED',created_at:new Date().toISOString(),items_json:'[]',total_cents:15900,balance_cents:10900,status:'Debe',shipping_status:'Entregado'}]);
 assert.equal(order.shippingStatus,'Entregado');assert.equal(order.balance,109);assert.equal(order.paymentStatus,'Debe');
 assert.equal(matchesOrderFilter(order,'Entregado'),true);assert.equal(matchesOrderFilter(order,'En destino'),false);
 });
