import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
let customer=null, admin=false, queries=[], accountDni='12345678', orders=[];
globalThis.trackingMocks={isAdminRequest:async()=>admin,customerIdFromRequest:()=>customer,ensureOrdersTable:async()=>{},ensureOrderTrackingArchive:async()=>{},getDb:()=>async(parts,...values)=>{const sql=parts.join('?');queries.push({sql,values});return sql.startsWith('SELECT dni FROM rahy_customers')?[{dni:accountDni}]:orders;}};
async function load(path){let code=ts.transpileModule(await readFile(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;code=code.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g,(_,names)=>`const {${names}}={...globalThis.trackingMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));}
const tracking=await load('../app/api/seguimiento/route.ts');
const upload=await load('../app/api/seguimiento/comprobante/route.ts');
const request=(dni='12345678')=>new Request('https://example.com/api/seguimiento',{method:'POST',body:JSON.stringify({dni})});
test.beforeEach(()=>{customer=null;admin=false;queries=[];orders=[];accountDni='12345678';});
test('anonymous users cannot read tracking or upload a receipt, even with a DNI',async()=>{for(const api of [tracking,upload])assert.equal((await api.POST(request())).status,401);assert.equal(queries.length,0);});
test('a customer querying another DNI gets an account mismatch without reading orders',async()=>{customer='customer-id';const response=await tracking.POST(request('87654321'));assert.equal(response.status,403);assert.match((await response.json()).error,/no corresponde a tu cuenta/);assert.equal(queries.length,1);assert.match(queries[0].sql,/FROM rahy_customers/);});
test('tracking still checks the signed-in customer against the order DNI',async()=>{customer='customer-id';const response=await tracking.POST(request());assert.equal(response.status,404);assert.match(queries[1].sql,/EXISTS.*c.id=.*c.dni=rahy_orders.dni/);assert.deepEqual(queries[1].values,['12345678','customer-id']);});
const order={id:'700001',created_at:'2026-09-12T12:00:00Z',full_name:'Cliente Prueba',shalom_agency:'Agencia de prueba',items_json:'[]',total_cents:15900,balance_cents:10900,status:'Debe',shipping_status:'En destino',balance_status:'Pendiente',pickup_code:'SECRET',tracking_number:'GUIA-TEST'};
test('authorized staff can find manually registered orders without a customer account',async()=>{admin=true;orders=[order];const response=await tracking.POST(request());assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(queries.length,1);assert.doesNotMatch(queries[0].sql,/rahy_customers/);assert.deepEqual(queries[0].values,['12345678']);const result=await response.json();assert.equal(result.orders[0].id,'700001');assert.equal(result.orders[0].shippingStatus,'En destino');assert.equal(result.orders[0].balance,109);assert.equal(result.orders[0].pickupCode,null);});
test('admin session takes precedence over an unrelated customer session and reads latest changes',async()=>{admin=true;customer='another-customer';orders=[order];await tracking.POST(request());orders=[{...order,balance_cents:0,status:'Pago concluido',balance_status:'Confirmado'}];const response=await tracking.POST(request());const result=await response.json();assert.equal(result.orders[0].balance,0);assert.equal(result.orders[0].paymentStatus,'Pago concluido');assert.equal(result.orders[0].pickupCode,'SECRET');assert.equal(queries.length,2);});
test('the buyer can track manually registered orders using their own DNI',async()=>{customer='customer-id';orders=[order];const response=await tracking.POST(request());assert.equal(response.status,200);assert.equal((await response.json()).orders[0].id,'700001');});
test('invalid DNIs do not query the database even for staff',async()=>{admin=true;assert.equal((await tracking.POST(request('123'))).status,400);assert.equal(queries.length,0);});

test('confirmed delivery is returned to the buyer without disclosing an unconfirmed pickup code',async()=>{customer='customer-id';orders=[{...order,shipping_status:'Entregado'}];const response=await tracking.POST(request());assert.equal(response.status,200);const data=await response.json();assert.equal(data.orders[0].shippingStatus,'Entregado');assert.equal(data.orders[0].pickupCode,null);assert.equal(data.orders[0].balance,109);});
