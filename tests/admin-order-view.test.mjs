import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesOrderFilter, matchesOrderNumber, orderNumberFromMessage, normalizeOrderSearch, paginateOrders } from '../lib/admin-order-view.ts';

test('822 orders render in pages of 20 without losing records', () => {
  const orders = Array.from({ length: 822 }, (_, id) => ({ id }));
  const first = paginateOrders(orders, 1);
  assert.equal(first.items.length, 20);
  assert.equal(first.pageCount, 42);
  const all = Array.from({ length: first.pageCount }, (_, i) => paginateOrders(orders, i + 1).items).flat();
  assert.deepEqual(all, orders);
});

test('deletion and filtering clamp a page to available results', () => {
  assert.deepEqual(paginateOrders([1, 2], 42).items, [1, 2]);
  assert.equal(paginateOrders([1], 0).page, 1);
  assert.deepEqual(paginateOrders([], 3), { page: 1, pageCount: 1, start: 0, items: [] });
});

test('customer searches ignore accents, case and surrounding spaces', () => {
  assert.equal(normalizeOrderSearch('  María RAMÍREZ  '), 'maria ramirez');
  assert.ok(normalizeOrderSearch('RAHY-123 María Ramírez').includes(normalizeOrderSearch('maría')));
});

test('pending tasks distinguish payments, shipping and balances', async () => {
  const { orderAttention, matchesOrderFilter } = await import('../lib/admin-order-view.ts');
  const complete = { paymentStatus: 'Pago concluido', shippingStatus: 'En destino', balanceStatus: 'Confirmado', balanceProofReceived: true, balance: 0 };
  assert.equal(orderAttention(complete).any, false);
  const pending = { ...complete, paymentStatus: 'Debe', shippingStatus: 'Empacado', balanceStatus: 'En revisión', balance: 129 };
  assert.deepEqual(orderAttention(pending), { review: true, shipping: true, balance: true, any: true });
  for (const filter of ['Pendientes', 'Por validar', 'Por enviar', 'Saldo pendiente', 'Debe', 'Todos']) assert.equal(matchesOrderFilter(pending, filter), true);
  assert.equal(matchesOrderFilter(complete, 'Pendientes'), false);
  assert.equal(matchesOrderFilter(complete, 'Pago concluido'), true);
  assert.equal(orderAttention({ ...complete, balanceStatus: 'Pendiente' }).review, true);
  assert.equal(orderAttention({ ...complete, balanceStatus: 'Pendiente', balanceProofReceived: false }).review, false);
});


test('number search matches numeric and legacy references, excluding unrelated customer data', () => {
  const order = { id: '701290', legacyId: 'RAHY-E4F453FF', dni: '70129100' };
  assert.equal(matchesOrderNumber(order, ' 701290 '), true);
  assert.equal(matchesOrderNumber(order, 'rahy-e4f453ff'), true);
  assert.equal(matchesOrderNumber(order, '701291'), false);
});

test('copy order number supports registration, editing and payment messages', () => {
  assert.equal(orderNumberFromMessage('Pedido 701290 registrado correctamente.'), '701290');
  assert.equal(orderNumberFromMessage('Pedido 701289 actualizado correctamente.'), '701289');
  assert.equal(orderNumberFromMessage('Pago de S/ 50.00 registrado en 701290.'), '701290');
  assert.equal(orderNumberFromMessage('Pedido RAHY-E4F453FF registrado correctamente.'), 'RAHY-E4F453FF');
  assert.equal(orderNumberFromMessage('Inventario actualizado correctamente.'), '');
});

test('changing payment status keeps the managed order visible until it is closed', () => {
  const order = {id:'TEST-1', paymentStatus:'Debe',shippingStatus:'Empacado',balanceStatus:'Pendiente',balanceProofReceived:false,balance:100};
  assert.equal(matchesOrderFilter(order,'Pago concluido','TEST-1'),true);
  assert.equal(matchesOrderFilter(order,'Pago concluido',null),false);
  assert.equal(matchesOrderFilter(order,'Pago concluido','OTHER'),false);
  assert.equal(matchesOrderFilter({...order,shippingStatus:'Retornado'},'Empacado','TEST-1'),true);
});
