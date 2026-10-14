import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupDocument } from './document-lookup.ts';
test('rejects invalid documents and missing credentials before calling provider', async () => {
 const never = () => { throw new Error('unexpected request'); };
 await assert.rejects(lookupDocument('123', 'token', never), { status: 400 });
 await assert.rejects(lookupDocument('12345678', undefined, never), { status: 503 });
});
test('routes RUC and DNI, authenticates server-side and returns the name and available fiscal address', async () => {
 for (const [document, endpoint, payload, name] of [
  ['20601030013','sunat/ruc',{numero_documento:'20601030013',razon_social:'EMPRESA SAC',direccion:'private'},'EMPRESA SAC'],
  ['12345678','reniec/dni',{document_number:'12345678',full_name:'CLIENTE PRUEBA'},'CLIENTE PRUEBA'],
 ]) {
  const result = await lookupDocument(document, 'secret', async (url, options) => {
   assert.equal(url, `https://api.decolecta.com/v1/${endpoint}?numero=${document}`);
   assert.equal(options.headers.Authorization, 'Bearer secret');
   assert.equal(options.cache, 'no-store');
   assert.equal(options.redirect, 'manual');
   return Response.json(payload);
  });
  assert.deepEqual(result, {document,clientName:name,address:document.length===11?'private':'',source:document.length===11?'SUNAT':'RENIEC'});
 }
});
test('does not accept mismatched identity or expose provider errors', async () => {
 await assert.rejects(lookupDocument('12345678', 'secret', async()=>Response.json({document_number:'87654321',full_name:'OTHER PERSON'})),{status:502});
 await assert.rejects(lookupDocument('12345678', 'secret', async()=>Response.json({error:'secret'},{status:401})),{status:502});
 await assert.rejects(lookupDocument('12345678', 'secret', async()=>new Response(null,{status:429})),{status:429});
 await assert.rejects(lookupDocument('12345678', 'secret', async()=>{throw new Error('timeout');}),{status:502});
});

test('rejects redirects without forwarding credentials', async () => {
 await assert.rejects(lookupDocument('12345678', 'secret', async()=>new Response(null,{status:302,headers:{Location:'https://example.com'}})),{status:502});
});
