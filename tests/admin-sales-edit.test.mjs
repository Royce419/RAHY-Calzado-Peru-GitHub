import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={scheduleOwnerPush:()=>{},...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {matchesOperationalPeriod, orderMissingData} from '../lib/admin-order-view.ts';
import {orderDelay} from '../lib/order-operations.ts';
import {monthlyOrderSummary} from '../lib/monthly-order-summary.ts';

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
  declaration('saveEdit'), declaration('saveOrderAmounts'), declaration('createOrder'), declaration('updateStatus'),
  declaration('selectProduct'), declaration('addManualItem'),
  `function draftTotal() { ${declaration('manualTotal')} return manualTotal; }`,
  `function summary() { return monthlyOrderSummary(orderList, selectedMonth); }`,
].join('\n'), {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;

function setup({failed = false, createdAt = '2026-09-23T12:00:00Z'} = {}) {
  const original = {id: '701500', total: 199, balance: 149, createdAt, products: [], statusHistory: [], paymentStatus: 'Debe', shippingStatus: 'Empacado'};
  const corrected = {...original, total: 169, balance: 119};
  const state = {
    orderList: [original, {...original, id: '701501', total: 100, balance: 50}],
    detail: original, revision: 0, editing: {...original, items: []}, saleDate: '', selectedMonth: '2026-09', monthlyOrderSummary,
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

test('an August sale affects its selected month, but not the September summary', async () => {
  const state = setup({createdAt: '2026-08-31T12:00:00Z'});
  assert.equal(state.summary().sales, 0);
  state.selectedMonth = '2026-08';
  assert.equal(state.summary().sales, 299);
  await state.saveEdit({preventDefault() {}});
  assert.equal(state.summary().sales, 269);
  state.selectedMonth = '2026-09';
  assert.equal(state.summary().sales, 0);
});

test('registering a September sale updates all three accumulated amounts exactly once', async () => {
  const state = setup();
  const order = {...state.orderList[0], id: '701600', total: 169, balance: 119};
  state.orderList = [
    {...order, id: 'september', total: 19559.98, balance: 8569.98},
    {...order, id: 'august', createdAt: '2026-08-31T12:00:00Z', total: 1000, balance: 500},
  ];
  let postedItems;
  Object.assign(state, {
    createBusy: {current: false}, createRequestKey: {current: ''},
    proofLoading: false, proof: ['proof'], manualItems: [{productId: 1, color: 'Negro', size: 40, quantity: 1, price: 169}],
    FormData: class {set(key,value) {if(key==='items') postedItems=JSON.parse(value);} append() {}},
    crypto: {randomUUID: () => 'test-request-key'},
    fetch: async () => ({ok: true, status: 201}),
    responseData: async () => ({order}),
    initialProofs: {reset() {}},
  });
  for (const name of ['setProofError','setRegistrationError','resetStatusFilters','setSearch','selectSaleDate','setInventory','setInitialPayment','setCodeSearch','setProductId','setColor','setManualSize','setQuantity','setManualPrice','setManualItems','setCustomerName','setCustomerDni','setCustomerPhone','setCustomerAgency','setShowCreate']) state[name]=()=>{};
  assert.equal(state.summary().sales.toFixed(2),'19559.98');
  await state.createOrder({preventDefault() {}, currentTarget: {}});
  assert.equal(postedItems[0].price,169);
  assert.equal(state.summary().sales.toFixed(2),'19728.98');
  assert.equal(state.summary().paid.toFixed(2),'11040.00');
  assert.equal(state.summary().balance.toFixed(2),'8688.98');
  // A recovered submission must replace the existing order, not count the sale twice.
  state.responseData=async()=>({order,replayed:true});
  await state.createOrder({preventDefault() {}, currentTarget: {}});
  assert.equal(state.summary().sales.toFixed(2),'19728.98');
  assert.equal(state.summary().paid.toFixed(2),'11040.00');
  assert.equal(state.summary().balance.toFixed(2),'8688.98');
});

test('registration requires a manual price per pair and sums different prices without replacing them', () => {
  const state=setup();
  const product={id:1,code:'020',price:199,colors:[{name:'Negro'}]};
  Object.assign(state,{
    manualOrderCatalog:[product],selectedProduct:product,manualItems:[],manualPrice:'',
    color:'Negro',manualSize:'40',quantity:2,availableStock:10,
    isValidShoeSize:size=>size===40,
    setProductId:()=>{},setColor:()=>{},setCodeSearch:()=>{},setManualSize:()=>{},setQuantity:()=>{},
    setManualPrice:value=>{state.manualPrice=value;},
    setManualItems:fn=>{state.manualItems=fn(state.manualItems);},
  });
  state.selectProduct(1);
  assert.equal(state.manualPrice,'');
  state.addManualItem();
  assert.equal(state.manualItems.length,0);
  state.manualPrice='169.90';state.addManualItem();
  assert.equal(state.draftTotal(),339.80);
  assert.equal(state.manualItems[0].price,169.90);
  state.quantity=1;state.manualPrice='150';state.addManualItem();
  assert.equal(state.manualItems.length,2);
  assert.equal(state.draftTotal(),489.80);
  state.manualPrice='150';state.addManualItem();
  assert.equal(state.manualItems.length,2);
  assert.equal(state.manualItems[1].quantity,2);
  assert.equal(state.draftTotal(),639.80);
});

test('concluding payment clears the debt in the order and dashboard after saving', async () => {
  const state=setup();
  state.flushSync=fn=>fn();
  const paid={...state.orderList[0],balance:0,paymentStatus:'Pago concluido'};
  state.responseData=async()=>({order:paid});
  const before=state.summary();
  await state.updateStatus(paid.id,{paymentStatus:'Pago concluido'});
  assert.equal(state.orderList[0].balance,0);
  assert.equal(state.detail.balance,0);
  assert.equal(state.summary().sales,before.sales);
  assert.equal(state.summary().balance,before.balance-149);
  assert.equal(state.summary().paid,before.paid+149);
  assert.equal(state.revision,1);
});

test('a rejected payment conclusion restores status and leaves dashboard amounts unchanged',async()=>{
  const state=setup({failed:true});state.flushSync=fn=>fn();
  await state.updateStatus('701500',{paymentStatus:'Pago concluido'});
  assert.equal(state.orderList[0].paymentStatus,'Debe');
  assert.equal(state.orderList[0].balance,149);
  assert.equal(state.summary().balance,199);
  assert.equal(state.revision,0);
});
