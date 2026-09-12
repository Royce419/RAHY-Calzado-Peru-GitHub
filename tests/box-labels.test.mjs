import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import QRCode from 'qrcode';
import * as pdf from '../lib/order-pdf.ts';
import * as operations from '../lib/order-operations.ts';
const exports={},links=[];
const code=ts.transpileModule(readFileSync(new URL('../lib/box-labels.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
vm.runInNewContext(code,{exports,URL,require:name=>name==='qrcode'?{create:(...args)=>{links.push(args[0]);return QRCode.create(...args);}}:name.endsWith('order-pdf')?pdf:operations});
const {buildBoxLabelsPdf}=exports;
const item={model:'TUNDRA',code:'020',color:'Nuez',size:41.5,quantity:7};
const order={id:'701311',shalomAgency:'VISTA ALEGRE CO - ICA',items:[item]};
test('one scannable QR label per physical pair, over multiple A4 pages, with valid xref',()=>{
 links.length=0;
 const bytes=buildBoxLabelsPdf([order],'https://rahy-peru.calzados.workers.dev');
 const text=Buffer.from(bytes).toString('latin1');
 assert.equal((text.match(/\/MediaBox\[0 0 595 842\]/g)||[]).length,2);
 for(let i=1;i<=7;i++)assert.match(text,new RegExp(`Par ${i} de 7`));
 assert.match(text,/020 · TUNDRA/);assert.match(text,/Talla 41.5/);assert.match(text,/VISTA ALEGRE CO - ICA/);
 assert.deepEqual(links,['https://rahy-peru.calzados.workers.dev/admin-pedidos?pedido=701311']);
 const xref=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(xref,xref+4),'xref');
 const entries=text.slice(xref).split('\n'),count=Number(entries[1].split(' ')[1]);
 for(let i=1;i<count;i++)assert.ok(text.slice(Number(entries[2+i].slice(0,10))).startsWith(`${i} 0 obj `));
 if(process.env.BOX_LABEL_PDF)writeFileSync(process.env.BOX_LABEL_PDF,bytes);
});
test('mixed models retain their own color and size with sequence numbers for the whole order',()=>{
 const text=Buffer.from(buildBoxLabelsPdf([{...order,items:[{...item,quantity:2},{...item,model:'Intruder',color:'Negro',size:40,quantity:1}]}],'https://example.test')).toString('latin1');
 assert.match(text,/Par 3 de 3/);assert.match(text,/Talla 40/);assert.match(text,/Color: Negro/);
});
test('invalid quantities, empty orders and oversized batches fail instead of dropping labels',()=>{
 for(const quantity of [0,-1,1.5,601])assert.throws(()=>buildBoxLabelsPdf([{...order,items:[{...item,quantity}]}],'https://example.test'));
 assert.throws(()=>buildBoxLabelsPdf([],'https://example.test'));
 assert.throws(()=>buildBoxLabelsPdf([{...order,items:[]}],'https://example.test'));
});
