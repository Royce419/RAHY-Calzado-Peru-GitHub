import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
import * as pdf from '../lib/order-pdf.ts';
import * as quoteHelpers from '../lib/quotes.ts';
const code=ts.transpileModule(readFileSync(new URL('../lib/quote-pdf.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};vm.runInNewContext(code,{exports,require:name=>name.endsWith('order-pdf')?pdf:quoteHelpers});
const quote={id:crypto.randomUUID(),number:'COT-000001',createdAt:'2026-09-12T18:00:00Z',version:2,validUntil:'2026-09-19',status:'Aceptada',clientName:'Cliente de prueba',document:'20123456789',phone:'900000000',agency:'Agencia Shalom Lima',notes:'Entrega por coordinar.',totalCents:44970,items:[{productId:178,code:'020',model:'TUNDRA',color:'Nuez',size:41.5,quantity:3,price:149.90,image:'/nuez.jpg'}]};
test('quotation PDF has photos, validity and agreed prices without claiming a payment or sale',()=>{
 const bytes=exports.buildQuotePdf(quote,new Map([['/nuez.jpg',{hex:'ffd8ffd9',width:360,height:240}]]));
 const text=Buffer.from(bytes).toString('latin1');
 for(const value of ['COT-000001','19/09/2026','020','TUNDRA','41.5','149.90','449.70'])assert.ok(text.includes(value),value);
 assert.match(text,/\/Subtype\/Image/);assert.match(text,/\/Im0 Do/);
 assert.doesNotMatch(text,/SALDO PENDIENTE|Adelanto|Gracias por tu compra|DETALLE DE TU PEDIDO/);
});
test('quotation PDF fits all thirty shoes and long observations on one A4 sheet with valid cross references',()=>{
 const lots={...quote,items:Array.from({length:30},(_,i)=>({...quote.items[0],model:`Modelo prueba ${i+1}`})),notes:'Condiciones de entrega y disponibilidad. '.repeat(25)};
 const text=Buffer.from(exports.buildQuotePdf(lots)).toString('latin1');
 assert.equal((text.match(/\/Type\/Page\//g)||[]).length,1);
 for(let i=1;i<=30;i++)assert.ok(text.includes(`Modelo prueba ${i})`));
 const xref=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(xref,xref+4),'xref');
 const lines=text.slice(xref).split('\n'),count=Number(lines[1].split(' ')[1]);
 for(let i=1;i<count;i++)assert.ok(text.slice(Number(lines[2+i].slice(0,10))).startsWith(`${i} 0 obj `));
});

test('reference layout uses company, client, tax and bank sections with included tax',()=>{
 const text=Buffer.from(exports.buildQuotePdf({...quote,totalCents:29800})).toString('latin1');
 for(const value of ['COMPRAS PERUVIAN GROUP INC SAC','20609435527','JR. GRAU 631','DNI / RUC','DESTINO','SUBTOTAL','252.54','45.46','298.00','57078272169050','924 158 306'])assert.ok(text.includes(value),value);
 assert.ok(text.includes('12/09/2026'));
 for(const total of [1,10,29800,44970,100000000]){const result=exports.quoteTaxBreakdown(total);assert.equal(result.subtotalCents+result.igvCents,total);}
});

test('four, eight and thirty products keep totals and payment methods on a single sheet',()=>{
 for(const count of [1,4,8,12,30]){
  const text=Buffer.from(exports.buildQuotePdf({...quote,items:Array.from({length:count},()=>quote.items[0])})).toString('latin1');
  assert.equal((text.match(/\/Type\/Page\//g)||[]).length,1);
  assert.ok(text.includes('TOTAL S/'));assert.ok(text.includes('INTERBANK'));assert.ok(text.includes('924 158 306'));
 }
});
test('custom services render description and unit without shoe sizes',()=>{
 const service={...quote,items:[{kind:'custom',model:'Bordado',unit:'servicio',code:'SRV',quantity:2,price:25.50,image:'',size:0}],totalCents:5100};
 const text=Buffer.from(exports.buildQuotePdf(service)).toString('latin1');
 for(const value of ['Bordado','Unidad: servicio','51.00'])assert.ok(text.includes(value),value);
 assert.doesNotMatch(text,/Talla 0/);
});
