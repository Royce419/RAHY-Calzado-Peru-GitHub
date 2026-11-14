import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesOrderFilter, matchesOrderSelection, matchesOrderNumber, orderNumberFromMessage, normalizeOrderSearch, paginateOrders, matchesShoeCode } from '../lib/admin-order-view.ts';

test('shoe code finds any product without confusing customer or order numbers', () => {
  const order = {id:'070',phone:'070',products:[{code:'083'},{code:'255 D'}]};
  assert.equal(matchesShoeCode(order,'255d'),true);
  assert.equal(matchesShoeCode(order,' 255  D '),true);
  assert.equal(matchesShoeCode(order,'255'),false);
  assert.equal(matchesShoeCode(order,'070'),false);
  assert.equal(matchesShoeCode({products:[{}]},'070'),false);
  assert.equal(matchesShoeCode(order,''),true);
});

test('shoe code combines with every shipping state before pagination', () => {
  const states=['Empacado','Enviado','En destino','Entregado','Retornado'];
  const orders=states.flatMap((shippingStatus,index)=>[
    {id:`match-${index}`,shippingStatus,paymentStatus:'Debe',products:[{code:'083'},{code:'070'}]},
    {id:`other-${index}`,shippingStatus,paymentStatus:'Debe',products:[{code:'1070'}]},
  ]);
  for (const [index,shipping] of states.entries()) {
    const found=orders.filter(order=>matchesShoeCode(order,'070')&&matchesOrderSelection(order,{payment:'Todos',shipping}));
    assert.deepEqual(paginateOrders(found,1).items.map(order=>order.id),[`match-${index}`]);
  }
});

test('payment and shipment filters combine independently with warehouse tasks', () => {
  const orders = [
    {id:'1',paymentStatus:'Debe',shippingStatus:'Empacado'},
    {id:'2',paymentStatus:'Pago concluido',shippingStatus:'Empacado'},
    {id:'3',paymentStatus:'Debe',shippingStatus:'En destino'},
    {id:'4',paymentStatus:'Pago concluido',shippingStatus:'Retornado'},
  ];
  const ids = (payment,shipping) => orders.filter(order => matchesOrderSelection(order,{payment,shipping})).map(order=>order.id);
  assert.deepEqual(ids('Todos','Todos'),['1','2','3','4']);
  assert.deepEqual(ids('Debe','Todos'),['1','3']);
  assert.deepEqual(ids('Todos','Empacado'),['1','2']);
  assert.deepEqual(ids('Debe','Empacado'),['1']);
  assert.deepEqual(ids('Pago concluido','Retornado'),['4']);
  assert.deepEqual(ids('Debe','Enviado'),[]);
  assert.equal(matchesOrderSelection(orders[0],{payment:'Debe',shipping:'Empacado',taskMatches:false}),false);
});

test('an open order stays visible during management but explicit filter changes can close it', () => {
  const order={id:'1',paymentStatus:'Pago concluido',shippingStatus:'Enviado'};
  const filters={payment:'Debe',shipping:'Empacado',taskMatches:false};
  assert.equal(matchesOrderSelection(order,filters,'1'),true);
  assert.equal(matchesOrderSelection(order,filters,null),false);
  assert.equal(matchesOrderSelection(order,filters,'2'),false);
});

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

test('sale dates follow Peru midnight even when the UTC day has changed', async () => {
  const { orderSaleDate, matchesSaleDate } = await import('../lib/admin-order-view.ts');
  assert.equal(orderSaleDate('2026-09-13T04:59:59Z'), '2026-09-12');
  assert.equal(orderSaleDate('2026-09-13T05:00:00Z'), '2026-09-13');
  assert.equal(matchesSaleDate('2026-09-12T04:59:59Z', '2026-09-12'), false);
  assert.equal(matchesSaleDate('2026-09-12T05:00:00Z', '2026-09-12'), true);
  assert.equal(matchesSaleDate('2026-09-13T04:59:59Z', '2026-09-12'), true);
  assert.equal(matchesSaleDate('2026-09-13T05:00:00Z', '2026-09-12'), false);
  assert.equal(matchesSaleDate('2026-09-01T12:00:00Z', ''), true);
});

test('date filtering returns all twelve orders, excluding adjacent days', async () => {
  const { matchesSaleDate } = await import('../lib/admin-order-view.ts');
  const sameDay = Array.from({length:12}, (_,id) => ({id,createdAt:'2026-09-12T20:00:00Z'}));
  const orders = [{id:20,createdAt:'2026-09-12T02:00:00Z'},...sameDay,{id:21,createdAt:'2026-09-13T12:00:00Z'}];
  assert.deepEqual(orders.filter(order => matchesSaleDate(order.createdAt,'2026-09-12')), sameDay);
});

test('warehouse totals group matching model/color/size across every filtered order', async () => {
  const { warehouseSummary } = await import('../lib/admin-order-view.ts');
  const product = {productId:178,code:'020',model:'TUNDRA',gender:'Hombre',color:'Nuez',size:42,quantity:1};
  const orders = Array.from({length:25},(_,i)=>({id:String(i),products:[{...product}]}));
  orders[0].products.push({...product,quantity:2});
  orders[1].products.push({...product,color:'Amarillo',quantity:3});
  orders[2].products.push({...product,size:41.5,quantity:2});
  const rows = warehouseSummary(orders);
  assert.equal(rows.length,3);
  const nuez = rows.find(row=>row.color==='Nuez'&&row.size===42);
  assert.equal(nuez.quantity,27);
  assert.equal(nuez.orderIds.length,25);
  assert.equal(rows.reduce((sum,row)=>sum+row.quantity,0),32);
  assert.equal(orders[0].products[0].quantity,1);
});

test('warehouse filters distinguish prepared orders and never list dispatched orders for picking', async () => {
  const { matchesOrderFilter } = await import('../lib/admin-order-view.ts');
  const order = {id:'1',paymentStatus:'Debe',shippingStatus:'Empacado',balanceStatus:'Pendiente',balance:50,balanceProofReceived:false};
  assert.equal(matchesOrderFilter(order,'Por separar'),true);
  assert.equal(matchesOrderFilter({...order,preparation:{separated:true}},'Por separar'),false);
  assert.equal(matchesOrderFilter({...order,preparation:{separated:true}},'Separado'),true);
  assert.equal(matchesOrderFilter({...order,shippingStatus:'Enviado'},'Por separar'),false);
});

test('missing-data notices identify incomplete details and accept half sizes', async () => {
  const { orderMissingData } = await import('../lib/admin-order-view.ts');
  const order = {products:[{model:'TUNDRA',color:'Nuez',size:41.5}],shalomAgency:'Agencia Lima',initialProofReceived:true,trackingNumber:'12345'};
  assert.deepEqual(orderMissingData(order),[]);
  assert.deepEqual(orderMissingData({...order,products:[{model:'TUNDRA',color:'No especificado',size:'-'}],shalomAgency:'Pendiente',initialProofReceived:false,trackingNumber:''}),['Talla','Color','Agencia','Comprobante inicial','Guía de envío']);
  assert.deepEqual(orderMissingData({...order,shippingStatus:'Entregado',trackingNumber:''}),[]);
  assert.ok(orderMissingData({...order,products:[]}).includes('Calzados'));
});
