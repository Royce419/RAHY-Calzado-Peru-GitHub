import test from 'node:test';
import assert from 'node:assert/strict';
import {parseQuote,quoteState,quoteDay,validQuoteDate,quoteId} from '../lib/quotes.ts';
const catalog=[{id:178,code:'020',model:'TUNDRA',gender:'Hombre',category:'Construcción',price:189,image:'/tundra.png',colors:[{name:'Nuez',hex:'#654321',image:'/nuez.png'}]}];
const input={clientName:'Cliente Prueba',document:'12345678',phone:'900000000',agency:'Lima',validUntil:'2026-09-19',items:[{productId:178,color:'Nuez',size:41.5,quantity:3,price:149.90}]};
test('quotation totals use integer cents and saved catalog snapshots with editable prices',()=>{
 const result=parseQuote({...input,totalCents:1,items:[{...input.items[0],image:'https://evil.test',model:'Fake'}]},catalog,'2026-09-12');
 assert.equal(result.totalCents,44970);assert.equal(result.items[0].price,149.90);assert.equal(result.items[0].image,'/nuez.png');assert.equal(result.items[0].model,'TUNDRA');
});
test('invalid, fractional quantities and prices or invalid variants are rejected',()=>{
 for(const item of [null,{quantity:0},{quantity:1.5},{quantity:101},{price:0},{price:-1},{price:1.001},{price:Infinity},{size:41.3},{size:51},{productId:999},{color:'Inexistente'}])assert.throws(()=>parseQuote({...input,items:[item===null?null:{...input.items[0],...item}]},catalog,'2026-09-12'));
 for(const validUntil of ['2026-02-30','12/09/2026','2026-09-11'])assert.throws(()=>parseQuote({...input,validUntil},catalog,'2026-09-12'));
 assert.throws(()=>parseQuote({...input,items:[]},catalog,'2026-09-12'));
});
test('documents may be omitted for a quote and accept either DNI or RUC',()=>{
 for(const document of ['', '12345678','20123456789'])assert.equal(parseQuote({...input,document},catalog,'2026-09-12').document,document);
 assert.throws(()=>parseQuote({...input,document:'123'},catalog,'2026-09-12'));
});
test('validity uses Peru dates and does not change converted or rejected status',()=>{
 assert.equal(quoteDay('2026-09-13T04:59:59Z'),'2026-09-12');
 assert.equal(quoteState({status:'Aceptada',validUntil:'2026-09-12'},'2026-09-12'),'Aceptada');
 assert.equal(quoteState({status:'Aceptada',validUntil:'2026-09-12'},'2026-09-13'),'Vencida');
 for(const status of ['Convertida','Rechazada'])assert.equal(quoteState({status,validUntil:'2026-09-12'},'2026-09-13'),status);
 assert.equal(validQuoteDate('2026-02-30'),false);assert.equal(quoteId('anything'),'');
});
test('custom products and services can be quoted without catalog, color or size',()=>{
 const custom={kind:'custom',model:'Servicio de bordado',unit:'servicio',code:'B-01',quantity:2,price:25.50,image:'https://untrusted.test/photo.jpg',productId:178};
 const result=parseQuote({...input,items:[custom]},[],'2026-09-12');
 assert.equal(result.totalCents,5100);
 assert.equal(result.items[0].kind,'custom');assert.equal(result.items[0].unit,'servicio');
 assert.equal(result.items[0].image,'');assert.equal(result.items[0].productId,0);
 assert.equal(parseQuote({...input,items:[...input.items,custom]},catalog,'2026-09-12').totalCents,50070);
 for(const invalid of [{model:''},{unit:''},{quantity:0},{quantity:1.5},{price:0},{price:1.001}])assert.throws(()=>parseQuote({...input,items:[{...custom,...invalid}]},[],'2026-09-12'));
});
