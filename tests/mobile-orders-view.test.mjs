import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as React from 'react';
import * as jsx from 'react/jsx-runtime';
import {renderToStaticMarkup} from 'react-dom/server';
import * as view from '../lib/admin-order-view.ts';
import * as statuses from '../lib/mobile-order-status.ts';
const code=ts.transpileModule(readFileSync(new URL('../app/admin-pedidos/movil/MobileOrders.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText;
const order={id:'701500',createdAt:'2026-09-17T15:00:00Z',fullName:'Cliente de prueba',dni:'12345678',phone:'912345678',shalomAgency:'Agencia Lima',shippingStatus:'Empacado',paymentStatus:'Debe',products:[{quantity:2,code:'010',model:'Tacoma',color:'Habano',size:40}],items:'2 Tacoma',trackingNumber:'GUIA-123',total:358,balance:308};
function render(expanded,initialOrderId=""){
 const exports={};vm.runInNewContext(code,{exports,Intl,AbortController,require:name=>{
   if(name.endsWith('PushSettings'))return {default:()=>React.createElement('section',{},'Avisos en este dispositivo')};
   if(name==='react/jsx-runtime')return jsx;
   if(name==='react')return {...React,useState:initial=>React.useState(expanded&&initial===null?'701500':initial)};
   if(name==='next/link')return {default:props=>{const linkProps={...props};delete linkProps.prefetch;delete linkProps.children;return React.createElement('a',linkProps,props.children);}};
   if(name.endsWith('useOrdersRefresh'))return {useOrdersRefresh:()=>({refresh:async()=>{},refreshing:false,refreshError:'',lastUpdated:null})};
   if(name.endsWith('admin-order-view'))return view;
   if(name.endsWith('mobile-order-status'))return statuses;
   if(name.endsWith('read-api-json'))return {};
   if(name.endsWith('.css'))return {default:new Proxy({},{get:(_,key)=>String(key)})};
   throw new Error(name);
 }});
 return renderToStaticMarkup(React.createElement(exports.default,{initialOrders:[order],initialOrderId}));
}
test('mobile list shows customer and states without financial or registration forms',()=>{
 const html=render(false);assert.match(html,/Cliente de prueba/);assert.match(html,/Ver pedido y cambiar estado/);assert.match(html,/Buscar pedido/);assert.equal((html.match(/<option[^>]*>Todos<\/option>/g)||[]).length,2);assert.doesNotMatch(html,/S\/|Anular pedido|GUARDAR IMPORTES/);
});
test('an open order has all shipping states and only actual payment states',()=>{
 const html=render(true);assert.match(html,/2 × Tacoma/);assert.match(html,/Habano · Talla 40/);assert.match(html,/GUIA-123/);
 const payment=html.match(/<select aria-label="Estado del pago del pedido 701500"[\s\S]*?<\/select>/)?.[0];
 assert.ok(payment);assert.match(payment,/Debe/);assert.match(payment,/Pago concluido/);assert.doesNotMatch(payment,/Todos/);
 const shipping=html.match(/<select aria-label="Estado del envío del pedido 701500"[\s\S]*?<\/select>/)?.[0];
 for(const status of statuses.mobileShippingStatuses)assert.ok(shipping.includes(status));
});
test('an order link opens the requested mobile card with a visible work marker',()=>{
 const html=render(false,'701500');
 assert.match(html,/data-expanded="true"/);assert.match(html,/EN GESTIÓN/);assert.match(html,/2 pares/);assert.match(html,/value="701500"/);
 assert.match(html,/\/admin-pedidos\?vista=completa/);
});
