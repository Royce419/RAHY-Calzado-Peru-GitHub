import assert from 'node:assert/strict';
import test from 'node:test';
import {buildOrderPdf, prepareOrderPdfImages, orderPdfImagesReady, createOrderPdfFile} from '../lib/order-pdf.ts';
const item={model:'TUNDRA',code:'020',color:'Nuez',size:42,quantity:1,price:189,image:'/catalog/tundra/nuez.png'};
const order={id:'DEMO',createdAt:'2026-09-12T18:00:00Z',fullName:'Cliente Prueba',dni:'12345678',phone:'900000000',shalomAgency:'Agencia',total:189,balance:139,items:[item]};
test('PDF embeds one reusable image and valid cross references across multiple pages',()=>{
 const image={width:360,height:240,hex:'ffd8ffd9'};
 const bytes=buildOrderPdf({...order,items:Array.from({length:12},()=>item)},new Map([[item.image,image]]));
 const pdf=Buffer.from(bytes).toString('latin1');
 assert.equal((pdf.match(/\/Subtype\/Image/g)||[]).length,1);
 assert.equal((pdf.match(/\/Im0 Do/g)||[]).length,12);
 assert.ok((pdf.match(/\/Type\/Page\//g)||[]).length>1);
 assert.match(pdf,/\/Filter\[\/ASCIIHexDecode \/DCTDecode\]/);
 assert.match(pdf,/ffd8ffd9>/);
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),'xref');
 const entries=pdf.slice(xref).split('\n');const count=Number(entries[1].split(' ')[1]);
 for(let i=1;i<count;i++){const offset=Number(entries[2+i].slice(0,10));assert.ok(pdf.slice(offset).startsWith(`${i} 0 obj `));}
});
test('unavailable images keep product details readable',()=>{const pdf=Buffer.from(buildOrderPdf(order,new Map())).toString('latin1');assert.match(pdf,/Foto no disponible/);assert.match(pdf,/020 TUNDRA/);assert.match(pdf,/Nuez/);});
test('browser preparation embeds a white-backed thumbnail and reuses it without another load',async(t)=>{
 let loads=0,painted=false;
 const oldImage=Object.getOwnPropertyDescriptor(globalThis,'Image'),oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'Image',{configurable:true,value:class{naturalWidth=720;naturalHeight=480;set src(value){loads++;assert.equal(this.crossOrigin,'anonymous');queueMicrotask(()=>this.onload());}}});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(tag){assert.equal(tag,'canvas');return {getContext(){return {fillStyle:'',fillRect(){assert.equal(this.fillStyle,'#ffffff');painted=true;},drawImage(){}};},toDataURL(){return 'data:image/jpeg;base64,/9j/2Q==';}};}}});
 t.after(()=>{for(const [key,descriptor] of [['Image',oldImage],['document',oldDocument]])if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 assert.equal(orderPdfImagesReady(order),false);
 await Promise.all([prepareOrderPdfImages(order),prepareOrderPdfImages(order)]);
 assert.equal(loads,1);assert.equal(painted,true);assert.equal(orderPdfImagesReady(order),true);
 const file=createOrderPdfFile(order);const pdf=Buffer.from(await file.arrayBuffer()).toString('latin1');assert.match(pdf,/\/Subtype\/Image\/Width 360\/Height 240/);
});
