import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeOrderSearch, paginateOrders } from '../lib/admin-order-view.ts';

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
