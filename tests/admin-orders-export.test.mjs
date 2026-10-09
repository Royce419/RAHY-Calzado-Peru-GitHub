import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { matchesSaleDate } from '../lib/admin-order-view.ts';

function endpoint({ authorized = true, rows = [], onWorkbook = () => {}, onList = () => {}, onReceipt = () => {} } = {}) {
  const source = readFileSync(new URL('../app/api/admin/orders/export/route.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  const modules = {
    '../../../../../db': { listOrders: async () => { onList(); return rows; } },
    '../../../../../lib/admin-auth': { isAdminRequest: () => authorized },
    '../../../../../lib/orders-xlsx': { createOrdersWorkbook: orders => { onWorkbook(orders); return new Uint8Array([80, 75]); } },
    '../../../../../lib/admin-order-view': { matchesSaleDate },
    '@vercel/blob': { get: () => { onReceipt(); return null; } },
  };
  vm.runInNewContext(code, { exports, Response, URL, process: { env: {} }, require: name => name.endsWith('/receipt-download') ? securityDownloadMocks : modules[name] });
  return exports.GET;
}

test('daily Excel includes Peru date boundaries and excludes cancelled and adjacent-day orders', async () => {
  const rows = [
    { id: 'previous', created_at: '2026-09-12T04:59:59Z', status: 'Empacado', proof_type: 'image/jpeg' },
    { id: 'first', created_at: '2026-09-12T05:00:00Z', status: 'Empacado' },
    { id: 'last', created_at: '2026-09-13T04:59:59Z', status: 'Enviado' },
    { id: 'next', created_at: '2026-09-13T05:00:00Z', status: 'Empacado', proof_type: 'image/jpeg' },
    { id: 'cancelled', created_at: '2026-09-12T12:00:00Z', status: 'Anulado', proof_type: 'image/jpeg' },
  ];
  let included;
  let receiptReads = 0;
  const response = await endpoint({ rows, onReceipt: () => { receiptReads++; }, onWorkbook: orders => { included = Array.from(orders, order => order.id); } })(new Request('https://example.test/api/admin/orders/export?date=2026-09-12'));
  assert.deepEqual(included, ['first', 'last']);
  assert.equal(receiptReads, 0);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="RAHY-pedidos-2026-09-12.xlsx"');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
});

test('export rejects unauthorized requests and malformed dates before reading orders', async () => {
  const onList = () => assert.fail('Database must not be accessed');
  assert.equal((await endpoint({ authorized: false, onList })(new Request('https://example.test/api/admin/orders/export?date=2026-09-12'))).status, 403);
  assert.equal((await endpoint({ onList })(new Request('https://example.test/api/admin/orders/export?date=12/09/2026'))).status, 400);
});
