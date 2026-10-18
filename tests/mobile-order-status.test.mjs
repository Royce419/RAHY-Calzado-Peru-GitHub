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
import { validMobileStatusChange, mobileShippingStatuses, mobilePaymentStatuses } from '../lib/mobile-order-status.ts';
import { staffAllowed } from '../lib/staff-permissions.ts';

const original = {id:'701500', shipping_status:'Empacado', status:'Debe', items_json:'[]', preparation:{version:2}, total_cents:17900, balance_cents:12900, payments:[{amount:5000}], cancelled_at:null};
function setup({authorized=true,row=original,race=false,fail=false}={}) {
  const queries=[];
  let reads=0,pushes=0;
  const adminOrderData=rows=>rows.map(order=>({...order,shippingStatus:order.shipping_status,paymentStatus:order.status}));
  const sql=async (parts,...values)=>{
    queries.push({text:parts.join('?'),values});
    if(fail)throw new Error('private database credentials');
    if(race)return [];
    return [{...row,shipping_status:values[0],status:values[1],balance_cents:values[4]?0:row.balance_cents}];
  };
  const dependencies={scheduleOwnerPush:()=>{pushes++;},findOrder:async()=>{reads++;return row;},isAdminRequest:async()=>authorized,auditedOrderDb:async()=>sql,adminOrderData,validMobileStatusChange};
  const source=readFileSync(new URL('../app/api/admin/orders/mobile-status/route.ts',import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const exports={};vm.runInNewContext(code,{exports,require:name=>name.endsWith('/request-security')?securityRequestMocks:dependencies,URL,Response,crypto});
  const patch=(body={kind:'shipping',value:'Enviado',expectedShipping:'Empacado',expectedPayment:'Debe'},id='701500')=>exports.PATCH(new Request(`https://example.test/api/admin/orders/mobile-status?id=${encodeURIComponent(id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
  return {patch,queries,get reads(){return reads;},get pushes(){return pushes;}};
}
const change=(kind,value)=>({kind,value,expectedShipping:'Empacado',expectedPayment:'Debe'});

test('operators may update mobile statuses but cannot use additional write methods',()=>{
  assert.equal(staffAllowed('operator','PATCH','/api/admin/orders/mobile-status'),true);
  for(const method of ['POST','DELETE','PUT'])assert.equal(staffAllowed('operator',method,'/api/admin/orders/mobile-status'),false);
  assert.equal(staffAllowed('unknown','PATCH','/api/admin/orders/mobile-status'),false);
});
test('only the five shipping and two payment states are accepted; Todos is only a filter',()=>{
  for(const value of mobileShippingStatuses)assert.equal(validMobileStatusChange(change('shipping',value)),true);
  for(const value of mobilePaymentStatuses)assert.equal(validMobileStatusChange(change('payment',value)),true);
  for(const value of [null,[],{},change('payment','Todos'),change('shipping','Todos'),change('payment','Enviado'),{...change('shipping','Enviado'),balance:0}])assert.equal(validMobileStatusChange(value),false);
});
test('unauthorized and invalid requests never read or change a record',async()=>{
  const denied=setup({authorized:false});assert.equal((await denied.patch()).status,403);assert.equal(denied.reads,0);assert.equal(denied.queries.length,0);
  const endpoint=setup();assert.equal((await endpoint.patch(change('shipping','Todos'))).status,400);assert.equal((await endpoint.patch(change('shipping','Enviado'),'../unsafe')).status,400);assert.equal(endpoint.reads,0);
});
test('mobile can record each observed shipping state directly without fabricating preparation',async()=>{
  for(const value of mobileShippingStatuses){
    const endpoint=setup();const response=await endpoint.patch(change('shipping',value));assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(endpoint.pushes,0);
    const {order}=await response.json();assert.equal(order.shippingStatus,value);assert.equal(order.paymentStatus,'Debe');
    assert.equal(order.balance_cents,12900);assert.equal(order.total_cents,17900);assert.deepEqual(order.payments,original.payments);
    if(value==='Empacado')assert.equal(endpoint.queries.length,0);
    else{const query=endpoint.queries[0];assert.match(query.text,/status_history=/);assert.match(query.text,/cancelled_at IS NULL/);assert.match(query.text,/items_json=/);assert.match(query.text,/preparation->>'version'/);assert.equal(query.values[2],value==='Retornado');assert.equal(query.values[3],`Envío: ${value}`);}
  }
});
test('payment completion clears the shared balance without changing the sale total',async()=>{
  const endpoint=setup();const {order}=await (await endpoint.patch(change('payment','Pago concluido'))).json();
  assert.equal(endpoint.pushes,1);
  assert.equal(order.paymentStatus,'Pago concluido');assert.equal(order.shippingStatus,'Empacado');assert.equal(order.balance_cents,0);assert.equal(order.total_cents,17900);
  const query=endpoint.queries[0];assert.equal(query.values[2],false);assert.equal(query.values[3],'Pago: Pago concluido');
  assert.doesNotMatch(query.text,/\btotal_cents\s*=/);
  assert.equal(query.values[4],true);
  const paid=setup({row:{...original,status:'Pago concluido'}});
  assert.equal((await paid.patch({...change('payment','Debe'),expectedPayment:'Pago concluido'})).status,200);
});
test('a stale selection returns current states rather than overwriting another worker',async()=>{
  const endpoint=setup({row:{...original,shipping_status:'En destino'}});const response=await endpoint.patch();assert.equal(response.status,409);assert.equal((await response.json()).order.shippingStatus,'En destino');assert.equal(endpoint.queries.length,0);
  assert.equal((await setup({race:true}).patch()).status,409);
});
test('cancelled and missing orders cannot be updated; errors hide connection details',async()=>{
  for(const row of [{...original,status:'Anulado'},{...original,cancelled_at:'2026-09-17'}]){const endpoint=setup({row});assert.equal((await endpoint.patch()).status,409);assert.equal(endpoint.queries.length,0);}
  assert.equal((await setup({row:null}).patch()).status,404);
  const response=await setup({fail:true}).patch();assert.equal(response.status,500);assert.doesNotMatch(await response.text(),/credentials/);
});
