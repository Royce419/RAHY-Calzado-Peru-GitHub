import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as dates from '../lib/admin-order-view.ts';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(path, dependencies = {}) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, require(name) {
    if (name in dependencies) return dependencies[name];
    throw new Error(`Unexpected import: ${name}`);
  }});
  return exports;
}
const summary = load('../lib/monthly-order-summary.ts', { './admin-order-view': dates });
const { monthlyOrderSummary, currentOrderMonth, isOrderMonth, orderMonthLabel } = summary;
const order = (createdAt, total = 179, balance = 129) => ({ createdAt, total, balance, shippingStatus: 'En destino' });
const plain = value => JSON.parse(JSON.stringify(value));

test('month changes at midnight in Peru, including the year boundary', () => {
  assert.equal(currentOrderMonth(Date.parse('2026-10-01T04:59:59.999Z')), '2026-09');
  assert.equal(currentOrderMonth(Date.parse('2026-10-01T05:00:00Z')), '2026-10');
  assert.equal(currentOrderMonth(Date.parse('2027-01-01T04:59:59.999Z')), '2026-12');
  assert.equal(currentOrderMonth(Date.parse('2027-01-01T05:00:00Z')), '2027-01');
});

test('monthly totals include both boundaries and exclude neighboring months and invalid dates', () => {
  const orders = [
    order('2026-10-01T04:59:59.999Z', 1000, 500),
    order('2026-10-01T05:00:00Z'),
    order('2026-11-01T04:59:59.999Z', 189, 0),
    order('2026-11-01T05:00:00Z', 900, 400),
    order('invalid', 1000, 500),
  ];
  assert.deepEqual(plain(monthlyOrderSummary(orders, '2026-10')), { count: 2, sales: 368, paid: 239, balance: 129, inDestination: 2 });
});

test('previous months stay available and payments remain attributed to the sale month', () => {
  const orders = [order('2026-08-20T12:00:00-05:00', 179, 0)];
  assert.equal(monthlyOrderSummary(orders, '2026-08').paid, 179);
  assert.deepEqual(plain(monthlyOrderSummary(orders, '2026-10')), { count: 0, sales: 0, paid: 0, balance: 0, inDestination: 0 });
  assert.equal(orders.length, 1);
});

test('monetary totals sum cents without accumulating floating point errors', () => {
  const orders = [order('2026-10-10', .1, 0), order('2026-10-10', .2, .1), order('2026-10-10', 179.99, 129.99)];
  const result = monthlyOrderSummary(orders, '2026-10');
  assert.equal(result.sales, 180.29);
  assert.equal(result.balance, 130.09);
  assert.equal(result.paid, 50.2);
});

test('invalid month selections never expose all-time totals', () => {
  for (const month of ['', '2026-00', '2026-13', '2026-1', 'invalid']) {
    assert.equal(isOrderMonth(month), false);
    assert.equal(monthlyOrderSummary([order('2026-10-10')], month).count, 0);
  }
  assert.equal(orderMonthLabel('2026-10'), 'octubre de 2026');
});

test('the admin data adapter excludes cancelled orders before monthly aggregation', () => {
  const { adminOrderData } = load('../lib/admin-order-data.ts');
  const rows = ['Debe', 'Anulado'].map((status, i) => ({
    id: String(i), created_at: '2026-10-01T05:00:00Z', status,
    items_json: '[]', total_cents: 17900, balance_cents: 12900, shipping_status: 'Empacado',
  }));
  const result = monthlyOrderSummary(adminOrderData(rows), '2026-10');
  assert.equal(result.count, 1);
  assert.equal(result.sales, 179);
  assert.equal(result.inDestination, 0);
});

test('the summary renders the current month and keeps monetary values hidden when requested', () => {
  const { default: PanelIcon } = load('../app/admin-pedidos/PanelIcon.tsx', { 'react/jsx-runtime': jsx });
  const { default: Summary } = load('../app/admin-pedidos/MonthlyOrderSummary.tsx', {
    react: React, 'react/jsx-runtime': jsx, './PanelIcon': { default: PanelIcon }, '../../lib/monthly-order-summary': summary,
  });
  const props = { orders: [order('2026-10-01T05:00:00Z')], now: Date.parse('2026-10-01T05:00:00Z') };
  const visible = renderToStaticMarkup(React.createElement(Summary, { ...props, amountsHidden: false }));
  assert.match(visible, /value="2026-10"/);
  assert.match(visible, /octubre de 2026/);
  assert.match(visible, /PEDIDOS DEL MES/);
  assert.match(visible, /S\/ 179.00/);
  for (const amountsHidden of [true, null]) {
    const hidden = renderToStaticMarkup(React.createElement(Summary, { ...props, amountsHidden }));
    assert.doesNotMatch(hidden, /179.00|129.00|50.00/);
    assert.equal((hidden.match(/Importe oculto/g) || []).length, 3);
  }
});
