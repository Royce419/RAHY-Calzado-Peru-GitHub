import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {matchesOperationalPeriod, orderMissingData} from '../lib/admin-order-view.ts';
import {orderDelay} from '../lib/order-operations.ts';

// Execute the actual save handlers and summary calculations with a simulated API response.
const source = readFileSync(new URL('../app/admin-pedidos/AdminOrders.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('AdminOrders.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const component = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'AdminOrders');
function declaration(name) {
  for (const node of component.body.statements) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) return node.getText(ast);
    if (ts.isVariableStatement(node)) {
      const value = node.declarationList.declarations.find(value => value.name.getText(ast) === name);
      if (value) return `const ${value.getText(ast)};`;
    }
  }
  throw new Error(`Missing declaration: ${name}`);
}
const code = ts.transpileModule([
  declaration('saveEdit'), declaration('saveOrderAmounts'),
  `function summary() { ${declaration('dateOrders')} ${declaration('stats')} return stats; }`,
].join('\n'), {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;

function setup({failed = false, createdAt = '2026-09-23T12:00:00Z'} = {}) {
  const original = {id: '701500', total: 199, balance: 149, createdAt, products: [], statusHistory: [], paymentStatus: 'Debe', shippingStatus: 'Empacado'};
  const corrected = {...original, total: 169, balance: 119};
  const state = {
    orderList: [original, {...original, id: '701501', total: 100, balance: 50}],
    detail: original, revision: 0, editing: {...original, items: []}, saleDate: '',
    now: Date.parse('2026-09-23T15:00:00Z'), warehouseDays: 2, transitDays: 5,
    localDay: new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Lima'}),
    matchesOperationalPeriod, orderMissingData, orderDelay,
    useMemo: fn => fn(),
    reliableFetch: async () => ({ok: !failed}),
    responseData: async () => failed ? {error: 'No se pudo guardar'} : {order: corrected},
    setOrderList: fn => { state.orderList = fn(state.orderList); },
    setDetailOrder: fn => { state.detail = fn(state.detail); },
    setCashRevision: fn => { state.revision = fn(state.revision); },
    setEditing: () => {}, setWorking: () => {}, setSuccess: () => {}, setError: () => {},
  };
  vm.createContext(state);
  vm.runInContext(code, state);
  return state;
}

for (const handler of ['saveEdit', 'saveOrderAmounts']) {
  test(`${handler}: lowering 199 to 169 reduces registered sales and balance by 30, preserving payments`, async () => {
    const state = setup();
    assert.equal(state.summary().sales, 299);
    if (handler === 'saveEdit') await state.saveEdit({preventDefault() {}});
    else await state.saveOrderAmounts('701500', {total: 169, received: 50, balance: 119, expectedTotal: 199, expectedBalance: 149});
    assert.equal(state.summary().sales, 269);
    assert.equal(state.summary().paid, 100);
    assert.equal(state.summary().balance, 169);
    assert.equal(state.detail.total, 169);
    assert.equal(state.revision, 1);
  });
}

test('an unsuccessful edit leaves registered sales and cash refresh unchanged', async () => {
  const state = setup({failed: true});
  await state.saveEdit({preventDefault() {}});
  assert.equal(state.summary().sales, 299);
  assert.equal(state.revision, 0);
});

test('an August sale affects its selected date, but not the September summary', async () => {
  const state = setup({createdAt: '2026-08-31T12:00:00Z'});
  assert.equal(state.summary().sales, 0);
  state.saleDate = '2026-08-31';
  assert.equal(state.summary().sales, 299);
  await state.saveEdit({preventDefault() {}});
  assert.equal(state.summary().sales, 269);
  state.saleDate = '';
  assert.equal(state.summary().sales, 0);
});
