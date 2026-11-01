import assert from 'node:assert/strict';
import test from 'node:test';
import {orderPdfPricedItems,buildOrderPdf} from '../lib/order-pdf.ts';
const item={model:'RAPTOR',code:'070',color:'Negro',size:39,quantity:1,price:199};
const order={id:'701322',createdAt:'2026-09-13T18:58:00Z',fullName:'Cliente',dni:'12345678',phone:'999888777',shalomAgency:'Shalom',total:169,balance:0,items:[item]};
const sum=rows=>rows.reduce((total,row)=>total+Math.round(row.price*100)*row.quantity,0);
test('PDF shows the corrected 169 price in the product and total, never the old 199',()=>{
 const pdf=Buffer.from(buildOrderPdf(order,new Map())).toString('latin1');
 assert.match(pdf,/S\/ 169.00 por par/);assert.equal((pdf.match(/\(S\/ 169.00\)/g)||[]).length,3);assert.doesNotMatch(pdf,/199.00/);
 assert.equal(item.price,199);
});
test('multiple models share the correction proportionally with exact cent totals',()=>{
 const rows=orderPdfPricedItems({...order,total:270,items:[{...item,price:100},{...item,model:'TUNDRA',price:200}]});
 assert.deepEqual(rows.map(row=>row.price),[90,180]);assert.equal(sum(rows),27000);
 for(const total of [0,0.01,100,169.99,1000.01]){
  const rows=orderPdfPricedItems({...order,total,items:[{...item,quantity:3},{...item,model:'TUNDRA',quantity:2,price:179}]});
  assert.equal(sum(rows),Math.round(total*100));assert.equal(rows.reduce((sum,row)=>sum+row.quantity,0),5);
  assert.ok(rows.every(row=>row.price>=0&&row.quantity>0));
 }
});
test('indivisible unit prices are split by one cent, retaining all pairs and details',()=>{
 const rows=orderPdfPricedItems({...order,total:100,items:[{...item,quantity:3}]});
 assert.deepEqual(rows.map(({price,quantity})=>({price,quantity})),[{price:33.33,quantity:2},{price:33.34,quantity:1}]);
 assert.equal(sum(rows),10000);assert.ok(rows.every(row=>row.color==='Negro'&&row.size===39));
});
test('unchanged totals preserve negotiated prices and missing prices can use quantities',()=>{
 const items=[{...item,quantity:2,price:169}];assert.equal(orderPdfPricedItems({total:338,items}),items);
 const rows=orderPdfPricedItems({total:90,items:[{...item,quantity:2,price:undefined},{...item,quantity:1,price:0}]});
 assert.equal(sum(rows),9000);assert.ok(rows.every(row=>row.price===30));
});

test('quick order PDF distinguishes submitted advance from verified payment',()=>{
 const pdf=Buffer.from(buildOrderPdf({...order,total:189,balance:139,paymentPending:true},new Map())).toString('latin1');
 assert.match(pdf,/PAGO POR VERIFICAR/);
 assert.match(pdf,/ADELANTO POR VERIFICAR/);
 assert.match(pdf,/SALDO PREVISTO/);
 assert.doesNotMatch(pdf,/MONTO RECIBIDO/);
 assert.match(pdf,/S\/ 50.00/);
});

test('guest PDF retains recovery credential and cancelled order status',()=>{
 const pdf=Buffer.from(buildOrderPdf({...order,orderStatus:'Anulado',guestAccessCode:'ABCDEF0123456789ABCDEF0123456789'},new Map())).toString('latin1');
 assert.match(pdf,/VER MI PEDIDO/);assert.match(pdf,/\/Subtype\/Link/);assert.match(pdf,/#pedido=701322&acceso=/);assert.doesNotMatch(pdf,/\(Clave privada:/);
 assert.match(pdf,/PEDIDO ANULADO/);assert.match(pdf,/ABCDEF0123456789ABCDEF0123456789/);assert.match(pdf,/rahy-peru.com\/consulta-pedido/);
});
