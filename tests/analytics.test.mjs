import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(id, pathname='/') {
  const exports = {};
  const window = {location:{pathname,origin:'https://rahy-peru.com',search:'?dni=12345678'}};
  const source = readFileSync(new URL('../lib/analytics.ts', import.meta.url),'utf8');
  const code = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  vm.runInNewContext(code,{exports,window,process:{env:{NEXT_PUBLIC_GA_MEASUREMENT_ID:id}}});
  return {exports,window};
}
test('does not queue events without a valid ID or on private routes',()=>{
  for (const [id,path] of [['','/'],['bad','/'],['G-ABC123','/seguimiento/12345678'],['G-ABC123','/admin-pedidos']]) {
    const {exports,window}=load(id,path); exports.trackEvent('page_view'); assert.equal(window.dataLayer,undefined);
  }
});
test('events override raw locations and isolate the destination',()=>{
  const {exports,window}=load('G-ABC123');
  exports.trackEvent('page_view',{page_location:'https://example.com/?dni=123',page_referrer:'private',send_to:'other'});
  const event = window.dataLayer[0];
  assert.equal(event[0],'event'); assert.equal(event[1],'page_view');
  assert.equal(event[2].page_location,'https://rahy-peru.com/');
  assert.equal(event[2].page_referrer,''); assert.equal(event[2].send_to,'G-ABC123');
});
test('items contain catalog fields only',()=>{
  const {exports}=load('G-ABC123');
  const item=exports.analyticsItem({id:42,n:'Calzado',b:'RAHY',c:'Sport',p:150,email:'private'},38,'Negro',2);
  assert.equal(item.item_id,'42'); assert.equal(item.quantity,2); assert.equal(item.item_variant,'Negro / 38');
  assert.equal(item.email,undefined);
});

 test('quick checkout diagnostics strip query and stop on private routes',()=>{
  const {exports,window}=load('G-ABC123','/compra-rapida');
  exports.trackEvent('checkout_error',{purchase_flow:'quick',error_stage:'order_submit',error_type:'connection'});
  assert.equal(window.dataLayer[0][2].page_location,'https://rahy-peru.com/compra-rapida');
  assert.equal(window.dataLayer[0][2].error_type,'connection');
  window.location.pathname='/administrador';
  exports.trackEvent('order_submit_attempt');
  assert.equal(window.dataLayer.length,1);
});
