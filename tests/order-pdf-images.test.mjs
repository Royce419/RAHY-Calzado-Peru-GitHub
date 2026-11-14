import assert from 'node:assert/strict';
import test from 'node:test';
import {buildOrderPdf, buildWarehousePdf, prepareOrderPdfImages, orderPdfImagesReady, orderPdfMissingImages, createOrderPdfFile, ORDER_PDF_LOGO} from '../lib/order-pdf.ts';
const item={model:'TUNDRA',code:'020',color:'Nuez',size:42,quantity:1,price:189,image:'/catalog/tundra/nuez.webp'};
const order={id:'DEMO',createdAt:'2026-09-12T18:00:00Z',fullName:'Cliente Prueba',dni:'12345678',phone:'900000000',shalomAgency:'Agencia',total:189,balance:139,items:[item]};
test('warehouse PDF includes every order and photo across A4 pages with valid cross references',()=>{
 const orders=Array.from({length:25},(_,i)=>({id:`DEMO-${i+1}`,items:[item,{...item,size:41.5}],separated:i===0}));
 const pdf=Buffer.from(buildWarehousePdf(orders,'12/09/2026','Por separar',new Map([[item.image,{width:360,height:240,hex:'ffd8ffd9'}]]))).toString('latin1');
 assert.equal((pdf.match(/\/Subtype\/Image/g)||[]).length,1);
 assert.equal((pdf.match(/\/Im0 Do/g)||[]).length,50);
 assert.match(pdf,/25 pedidos · 50 pares/);
 assert.match(pdf,/41.5/);
 for(const order of orders)assert.ok(pdf.includes(`Pedido ${order.id})`));
 assert.ok((pdf.match(/\/MediaBox\[0 0 595 842\]/g)||[]).length>1);
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),'xref');
 const entries=pdf.slice(xref).split('\n'), count=Number(entries[1].split(' ')[1]);
 for(let i=1;i<count;i++)assert.ok(pdf.slice(Number(entries[2+i].slice(0,10))).startsWith(`${i} 0 obj `));
});
test('PDF embeds all twelve photos on one page with valid cross references',()=>{
 const image={width:360,height:240,hex:'ffd8ffd9'};
 const bytes=buildOrderPdf({...order,items:Array.from({length:12},()=>item)},new Map([[item.image,image]]));
 const pdf=Buffer.from(bytes).toString('latin1');
 assert.equal((pdf.match(/\/Subtype\/Image/g)||[]).length,1);
 assert.equal((pdf.match(/\/Im0 Do/g)||[]).length,12);
 assert.equal((pdf.match(/\/Type\/Page\//g)||[]).length,1);
 assert.match(pdf,/\/Filter\[\/ASCIIHexDecode \/DCTDecode\]/);
 assert.match(pdf,/ffd8ffd9>/);
 const xref=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(xref,xref+4),'xref');
 const entries=pdf.slice(xref).split('\n');const count=Number(entries[1].split(' ')[1]);
 for(let i=1;i<count;i++){const offset=Number(entries[2+i].slice(0,10));assert.ok(pdf.slice(offset).startsWith(`${i} 0 obj `));}
});
test('unavailable images keep product details readable',()=>{const pdf=Buffer.from(buildOrderPdf(order,new Map())).toString('latin1');assert.match(pdf,/Foto no disponible/);assert.match(pdf,/020 TUNDRA/);assert.match(pdf,/Nuez/);});
test('browser preparation embeds a white-backed thumbnail and reuses it without another load',async(t)=>{
 let loads=0,painted=false;const sources=[];
 const oldImage=Object.getOwnPropertyDescriptor(globalThis,'Image'),oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'Image',{configurable:true,value:class{naturalWidth=720;naturalHeight=480;set src(value){loads++;sources.push(value);assert.equal(this.crossOrigin,'anonymous');queueMicrotask(()=>this.onload());}}});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(tag){assert.equal(tag,'canvas');return {getContext(){return {fillStyle:'',fillRect(){assert.equal(this.fillStyle,'#ffffff');painted=true;},drawImage(){}};},toDataURL(){return 'data:image/jpeg;base64,/9j/2Q==';}};}}});
 t.after(()=>{for(const [key,descriptor] of [['Image',oldImage],['document',oldDocument]])if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 assert.equal(orderPdfImagesReady(order),false);
 await Promise.all([prepareOrderPdfImages(order),prepareOrderPdfImages(order)]);
 assert.equal(loads,2);assert.ok(sources.includes(`/_next/image?url=${encodeURIComponent(item.image)}&w=384&q=75`));assert.equal(painted,true);assert.equal(orderPdfImagesReady(order),true);
 const file=createOrderPdfFile(order);const pdf=Buffer.from(await file.arrayBuffer()).toString('latin1');assert.match(pdf,/\/Subtype\/Image\/Width 360\/Height 240/);
});

test('PDF preparation retries the original photo when image optimization fails',async(t)=>{
 const sources=[];
 const retryItem={...item,image:'/catalog/test-retry.png'};
 const oldImage=Object.getOwnPropertyDescriptor(globalThis,'Image'),oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'Image',{configurable:true,value:class{
  naturalWidth=360;naturalHeight=240;
  set src(value){sources.push(value);queueMicrotask(()=>value.startsWith('/_next/image?')?this.onerror():this.onload());}
 }});
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){return {getContext(){return {fillRect(){},drawImage(){}};},toDataURL(){return 'data:image/jpeg;base64,/9j/2Q==';}};}}});
 t.after(()=>{for(const [key,descriptor] of [['Image',oldImage],['document',oldDocument]])if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];});
 await prepareOrderPdfImages({items:[retryItem]});
 assert.deepEqual(sources,[`/_next/image?url=${encodeURIComponent(retryItem.image)}&w=384&q=75`,retryItem.image]);
 assert.equal(orderPdfMissingImages({...order,items:[retryItem]}),false);
});

test('three and four pairs fit compactly with the brand and every product detail',()=>{
 const images=new Map([[item.image,{width:360,height:240,hex:'ffd8ffd9'}],[ORDER_PDF_LOGO,{width:900,height:300,hex:'ffd8ffd9'}]]);
 for(const count of [1,3,4]){
  const items=Array.from({length:count},(_,i)=>({...item,model:`MODELO ${i+1}`,size:39+i}));
  const pdf=Buffer.from(buildOrderPdf({...order,total:189*count,items},images)).toString('latin1');
  assert.equal((pdf.match(/\/Type\/Page\//g)||[]).length,1,`${count} pairs should fit on one page`);
  assert.match(pdf,/RAHY PERÚ/);assert.match(pdf,/\/Im1 Do/);
  for(const row of items){assert.ok(pdf.includes(row.model));assert.ok(pdf.includes(String(row.size)));}
  assert.equal((pdf.match(/S\/ 189.00 por par/g)||[]).length,count);
 }
 const pdf=Buffer.from(buildOrderPdf({...order,total:567,items:[{...item,quantity:3}]},images)).toString('latin1');
 assert.match(pdf,/PRODUCTOS DEL PEDIDO · 3 PARES/);assert.match(pdf,/S\/ 567.00/);assert.match(pdf,/\/F1 8 Tf/);
});

test('payment amounts precede products with wrapped details and large orders',()=>{
 for(const count of [1,12])for(const balance of [89,0]){
  const items=Array.from({length:count},()=>({...item,model:'Botín Intruder',color:'Blanco, gris y naranja'}));
  const pdf=Buffer.from(buildOrderPdf({...order,total:139,balance,items},new Map())).toString('latin1');
  const first=pdf.match(/stream\n([\s\S]*?)\nendstream/)[1];
  assert.match(first,/TOTAL DEL PEDIDO/);assert.match(first,/MONTO RECIBIDO/);assert.match(first,/SALDO PENDIENTE/);
  assert.ok(first.includes(`(S/ ${balance.toFixed(2)})`));assert.ok(first.includes(`(S/ ${(139-balance).toFixed(2)})`));
  assert.ok(first.indexOf('SALDO PENDIENTE')<first.indexOf('PRODUCTOS DEL PEDIDO'));
  if(count===1)assert.equal((pdf.match(/\/Type\/Page\//g)||[]).length,1);
 }
});

test('all products, policies and footer fit within a single sheet as the order grows',()=>{
 const images=new Map([[item.image,{width:360,height:240,hex:'ffd8ffd9'}]]);
 let previousScale=1;
 for(const count of [0,1,2,3,4,8,12,30,60]){
  const items=Array.from({length:count},(_,i)=>({...item,code:`ITEM-${i+1}`,model:'Botín Intruder',color:'Blanco, gris y naranja'}));
  const pdf=Buffer.from(buildOrderPdf({...order,items,total:189*count,shalomAgency:'CACHIMAYO - SAN SEBASTIAN Cusco / Cusco / San Sebastian / Cachimayo - San Sebastian'},images)).toString('latin1');
  assert.equal((pdf.match(/\/Type\/Page\//g)||[]).length,1);
  const height=Number(pdf.match(/\/MediaBox\[0 0 420 ([\d.]+)\]/)[1]);
  assert.ok(height<=595);
  const stream=pdf.match(/stream\n([\s\S]*?)\nendstream/)[1];
  const matrix=stream.match(/^q ([\d.e+-]+) 0 0 ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+) cm/);
  const scale=Number(matrix[1]),dy=Number(matrix[4]);
  assert.ok(scale>0&&scale<=1);
  assert.equal(scale,Number(matrix[2]),'Photos retain their proportions');
  if(count>=8)assert.ok(scale<previousScale,'Longer orders shrink further');
  previousScale=scale;
  for(const row of items)assert.ok(stream.includes(row.code),`Missing ${row.code}`);
  assert.equal((stream.match(/\/Im0 Do/g)||[]).length,count);
  for(const match of stream.matchAll(/1 0 0 1 [\d.-]+ ([\d.-]+) Tm/g)){
   const baseline=Number(match[1])*scale+dy;
   assert.ok(baseline>0&&baseline<height,'Text is inside the page');
  }
  for(const title of ['POLÍTICA DE CAMBIOS','POLÍTICA DE ENVÍOS']){
   assert.ok(stream.split('\n').some(line=>line.includes(`(${title})`)&&line.includes('/F2 7 Tf 0 0 0 rg')));
  }
  assert.match(stream,/Gracias por tu compra/);
 }
});
