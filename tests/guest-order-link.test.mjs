import test from 'node:test';
import assert from 'node:assert/strict';
import {guestOrderLink,parseGuestOrderLink} from '../lib/guest-order-link.ts';
test('private link carries credential in fragment without DNI or query',()=>{
 const code='ABCDEF0123456789ABCDEF0123456789';
 const link=guestOrderLink('701536',code);
 const url=new URL(link,'https://rahy-peru.com');
 assert.equal(url.search,'');assert.equal(url.pathname,'/consulta-pedido');
 assert.deepEqual(parseGuestOrderLink(url.href),{orderId:'701536',accessCode:code});
 assert.deepEqual(parseGuestOrderLink(link),{orderId:'701536',accessCode:code});
 assert.equal(parseGuestOrderLink('/consulta-pedido?pedido=701536&acceso='+code),null);
 for(const value of ['', '/consulta-pedido#pedido=701536', '/otra-pagina#pedido=701536&acceso='+code,'/consulta-pedido#pedido=701536&acceso=bad'])assert.equal(parseGuestOrderLink(value),null);
});
