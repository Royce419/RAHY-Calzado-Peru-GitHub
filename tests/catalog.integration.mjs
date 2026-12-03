import * as securityLogMocks from "../lib/security-log.ts";
import * as securityRequestMocks from "../lib/request-security.ts";
import * as securityReceiptMocks from "../lib/receipt-validation.ts";
import * as securityDownloadMocks from "../lib/receipt-download.ts";
globalThis.securityRequestMocks={...securityRequestMocks,...securityLogMocks};globalThis.securityReceiptMocks=securityReceiptMocks;globalThis.securityDownloadMocks=securityDownloadMocks;
import * as catalogColors from "../lib/catalog-color.ts";
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import {zlibSync} from 'fflate';
import * as management from '../lib/catalog-management.ts';
import * as promotions from '../lib/promotions.ts';
import * as drafts from '../lib/dynamic-catalog.ts';
import * as photoChecks from '../lib/catalog-photo.ts';
import {isValidShoeSize} from '../lib/shoe-size.ts';
const {PGlite} = await import(process.env.PGLITE_TEST_MODULE || '@electric-sql/pglite');
const db = new PGlite();
function query(text, values = []) {return {text, values, then(resolve, reject) {return db.query(text, values).then(result => result.rows).then(resolve, reject);}};}
function sql(parts, ...values) {return query(parts.reduce((text, part, i) => text + (i ? '$' + i : '') + part, ''), values);}
sql.query=(text,values=[])=>query(text,values);
sql.transaction = async queries => {await db.exec('BEGIN'); try {const result = []; for (const q of queries) result.push((await db.query(q.text, q.values)).rows); await db.exec('COMMIT'); return result;} catch (cause) {await db.exec('ROLLBACK'); throw cause;}};
let owner = true, uploads = 0, deleted = 0;
globalThis.catalogMocks = {...await import("../lib/public-catalog-cache.ts"),...promotions,...management,...catalogColors,...drafts, ...photoChecks, getDb: () => sql, manualOrderCatalog: [], ownerRequest: async () => owner, catalogRequest: async () => owner, isValidShoeSize,
  put: async key => {uploads++; return {url: `https://example.test/${key}`};}, del: async urls => {deleted += urls.length;},
};
async function moduleAt(path, extra = '') {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source + extra, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText.replace(/import\s*\{([^}]+)\}\s*from\s*["'][^"']+["'];/g, (_, names) => `const {${names}}={...globalThis.catalogMocks,...globalThis.securityRequestMocks,...globalThis.securityReceiptMocks,...globalThis.securityDownloadMocks};`);
  return import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
}
Object.assign(globalThis.catalogMocks, await import("../lib/botin-028-catalog.ts"), await import("../lib/infi-catalog.ts"), await import("../lib/tim-tbr-dama-catalog.ts"), await import("../lib/k3-catalog.ts"), await import("../lib/keneddy-catalog.ts"), await import("../lib/botin-versage-556-catalog.ts"), await import("../lib/versage-525-catalog.ts"), await import("../lib/maxus-catalog.ts"), await import("../lib/ecot-485-catalog.ts"), await import("../lib/raptor-dama-catalog.ts"), await import("../lib/raptor-pro-dama-catalog.ts"), await import("../lib/maxus-886-dama-catalog.ts"), await import("../lib/blezz-852-dama-catalog.ts"));
const {unzlibSync} = await import('fflate'); Object.assign(globalThis.catalogMocks, {unzlibSync, tundraCatalog: {id:178,price:189}, storeBaseDetails: (await import('../lib/store-base-products.ts')).storeBaseDetails});
const pixels = new Uint8Array(900 * 900 * 4).fill(255);
for (let y=240;y<670;y++) for(let x=100;x<800;x++) {const i=(y*900+x)*4;pixels[i]=35;pixels[i+1]=30;pixels[i+2]=25;}
function png(pixels) {
  const raw = new Uint8Array(900 * (900 * 4 + 1));
  for(let y=0;y<900;y++) raw.set(pixels.slice(y*900*4,(y+1)*900*4), y*(900*4+1)+1);
  const header = Buffer.alloc(13); header.writeUInt32BE(900,0);header.writeUInt32BE(900,4);header[8]=8;header[9]=6;
  function chunk(name,data) {const length=Buffer.alloc(4);length.writeUInt32BE(data.length);const body=Buffer.concat([Buffer.from(name),data]);let crc=0xffffffff;for(const byte of body){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const checksum=Buffer.alloc(4);checksum.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([length,body,checksum]);}
  return new File([Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',Buffer.from(zlibSync(raw))),chunk('IEND',Buffer.alloc(0))])], 'shoe.png', {type:'image/png'});
}
const photo = png(pixels);
const validation = await moduleAt('../lib/catalog-photo-server.ts'); Object.assign(globalThis.catalogMocks, await import("../lib/maxus-catalog.ts"), validation);
const catalogDb = await moduleAt('../db/catalog.ts'); Object.assign(globalThis.catalogMocks, await import("../lib/maxus-catalog.ts"), catalogDb);
const prices = await moduleAt('../lib/catalog-prices.ts'); Object.assign(globalThis.catalogMocks, await import("../lib/maxus-catalog.ts"), prices);
Object.assign(globalThis.catalogMocks,await moduleAt('../lib/catalog-audit.ts'),{catalogActor:async()=>({id:'test-owner',name:'Propietario',role:'owner'})});
const api = await moduleAt('../app/api/owner/catalog/route.ts');
const checkout = await moduleAt('../app/api/orders/route.ts', '\nexport {validatedItems};');
const quoteDb = await moduleAt('../db/quotes.ts'); Object.assign(globalThis.catalogMocks, await import("../lib/maxus-catalog.ts"),quoteDb,await import('../lib/quotes.ts'));
const quotes = await moduleAt('../app/api/owner/quotes/route.ts');
const draft = {model:'Modelo desde web',code:'001-NUEVO',gender:'Hombre',category:'Sport',price:'189.90',originalPrice:'199',description:'Foto blanca',photos:[{index:0,name:'Negro',hex:'#111111'},{index:1,name:'Nuez',hex:'#654321'}]};
const batch = (products=[draft],mode='single') => ({products,mode,whiteBackgroundConfirmed:true});
const send = (data=batch(),id=crypto.randomUUID(),files=[photo,photo]) => {const form=new FormData();form.set('id',id);form.set('data',JSON.stringify(data));files.forEach(file=>form.append('photos',file));return api.POST(new Request('https://example.test/api/owner/catalog',{method:'POST',body:form}));};

test('catalog publication, photos, checkout and quotations use one persistent catalog',async t => {
 process.env.BLOB_PUBLIC_READ_WRITE_TOKEN='test-only';
 await t.test('public catalog works before owner initializes schema',async()=>assert.deepEqual(await catalogDb.publishedCatalog(),[]));
 await t.test('owner permission is required before processing files',async()=>{owner=false;assert.equal((await send()).status,403);assert.equal(uploads,0);owner=true;});
 await t.test('reject colored backgrounds, empty photos, invalid metadata and repeated colors',async()=>{
   await validation.validateCatalogPhoto(photo);
   const dark=new Uint8Array(pixels.length).fill(30);for(let i=3;i<dark.length;i+=4)dark[i]=255;
   await assert.rejects(validation.validateCatalogPhoto(png(dark)),/fondo blanco/);
   await assert.rejects(validation.validateCatalogPhoto(png(new Uint8Array(pixels.length).fill(255))),/no se distingue/);
   await assert.rejects(validation.validateCatalogPhoto(new File(['not a photo'],'bad.png')),/seleccionar/);
   for(const change of [{price:200},{price:1.001},{code:''},{gender:'Otro'},{photos:[draft.photos[0],{...draft.photos[1],name:'NEGRO'}]}]) assert.throws(()=>drafts.parseCatalogBatch(batch([{...draft,...change}]),2));
   assert.equal((await send({...batch(),whiteBackgroundConfirmed:false})).status,400);assert.equal(uploads,0);
 });
 let saved;
 await t.test('one model with colors persists photos and both prices; retry does not duplicate uploads',async()=>{
   const id=crypto.randomUUID(),response=await send(batch(),id);assert.equal(response.status,201,await response.clone().text());
   saved=(await response.json()).products[0];assert.equal(saved.id,1000000);assert.equal(saved.code,'001-NUEVO');assert.equal(saved.price,189.90);assert.equal(saved.originalPrice,199);assert.equal(saved.colors.length,2);assert.match(saved.colors[1].image,/catalogo/);
   const count=uploads;assert.equal((await send(batch(),id)).status,200);assert.equal(uploads,count);assert.equal((await catalogDb.fullCatalog()).length,1);
 });
 await t.test('distinct models are atomic and duplicate codes roll back with uploaded-file cleanup',async()=>{
   const second={...draft,code:'002-NUEVO',photos:[{...draft.photos[1],index:0}]},third={...draft,code:'003-NUEVO',photos:[{...draft.photos[0],index:1}]};
   const before=deleted;assert.equal((await send(batch([second,{...third,code:draft.code}],'multiple'))).status,409);assert.equal(deleted-before,2);assert.equal((await catalogDb.publishedCatalog()).length,1);
   assert.equal((await send(batch([second,third],'multiple'))).status,201);const all=await catalogDb.publishedCatalog();assert.equal(all.length,3);for(const product of all)assert.equal(product.id%100,0);
 });
 await t.test('checkout resolves variant IDs to trusted price, photo, name and base inventory ID',async()=>{
   const value={productId:saved.id+1,model:'Forged',image:'https://wrong.test',color:'Nuez',quantity:2,size:41.5,price:189.90};
   assert.throws(()=>checkout.validatedItems(JSON.stringify([{...value,price:.01}]),[saved]),/precio/);
   const [item]=checkout.validatedItems(JSON.stringify([value]),[saved]);assert.equal(item.productId,saved.id);assert.equal(item.price,189.90);assert.equal(item.model,saved.model);assert.equal(item.image,saved.colors[1].image);
   assert.throws(()=>checkout.validatedItems(JSON.stringify([{...value,color:'Unknown'}]),[saved]));assert.throws(()=>checkout.validatedItems(JSON.stringify([{...value,productId:saved.id+20}]),[saved]));assert.throws(()=>checkout.validatedItems(JSON.stringify([value]),[]));
   assert.equal(prices.baseProductId(saved.id+1),saved.id);assert.equal(prices.baseProductId(5561),178);assert.equal(prices.catalogPrice(5561),189);
 });
 await t.test('checkout checks promotion dates, colors, sizes and stale cart prices on the server',()=>{
   const now=Date.now()-1000;
   const promotion=promotions.parsePromotion({price:149,colors:['Nuez'],sizes:[41.5]},saved,now);
   const item={productId:saved.id+1,color:'Nuez',size:41.5,quantity:1,price:149};
   const settings=[{id:saved.id,promotion}];
   assert.equal(checkout.validatedItems(JSON.stringify([item]),[saved],settings)[0].price,149);
   assert.equal(checkout.validatedItems(JSON.stringify([{...item,size:40,price:189.90}]),[saved],settings)[0].price,189.90);
   assert.equal(checkout.validatedItems(JSON.stringify([{...item,productId:saved.id,color:'Negro',price:189.90}]),[saved],settings)[0].price,189.90);
   const expired=promotions.parsePromotion({price:149,colors:[],sizes:[]},saved,Date.now()-promotions.PROMOTION_DURATION_MS-1000);
   assert.throws(()=>checkout.validatedItems(JSON.stringify([item]),[saved],[{id:saved.id,promotion:expired}]),/promoción terminó/);
   assert.equal(checkout.validatedItems(JSON.stringify([{...item,price:189.90}]),[saved],[{id:saved.id,promotion:expired}])[0].price,189.90);
 });
 await t.test('newly published products can be saved in quotations with the correct photo',async()=>{
   const response=await quotes.POST(new Request('https://example.test/api/owner/quotes',{method:'POST',body:JSON.stringify({id:crypto.randomUUID(),clientName:'Cliente prueba',validUntil:globalThis.catalogMocks.quoteDay(),items:[{productId:saved.id,color:'Nuez',size:41.5,quantity:2,price:179.90}]})}));
   assert.equal(response.status,201,await response.clone().text());const quote=(await response.json()).quote;assert.equal(quote.items[0].image,saved.colors[1].image);assert.equal(quote.totalCents,35980);
 });
 await t.test('owner manages prices and featured models, removes and restores without losing stored products', async () => {
   const manager = await moduleAt('../app/api/owner/catalog/manage/route.ts');
   const patch = value => manager.PATCH(new Request('https://example.test/api/owner/catalog/manage', {method:'PATCH', body:JSON.stringify(value)}));
   owner=false; assert.equal((await patch({id:saved.id,featured:true})).status,403); owner=true;
   assert.equal((await patch({id:saved.id,price:250,originalPrice:200})).status,400);
   assert.equal((await patch({id:999999,featured:true})).status,404);
   const base={...saved,id:2,code:'BASE',price:199}; globalThis.catalogMocks.manualOrderCatalog.push(base);
   assert.equal((await patch({id:2,price:205,originalPrice:220,featured:true})).status,200);
   assert.equal((await catalogDb.fullCatalog()).find(p=>p.id===2).price,205);
   assert.equal((await patch({id:saved.id,price:180,originalPrice:199,featured:true})).status,200);
   assert.equal((await catalogDb.catalogSettings()).find(p=>p.id===saved.id).featured,true);
   const item={productId:saved.id+1,color:'Nuez',quantity:1,size:41};
   assert.equal(checkout.validatedItems(JSON.stringify([item]),[saved],await catalogDb.catalogSettings())[0].price,180);
   assert.equal((await patch({id:saved.id,deleted:true})).status,200);
   assert.equal((await catalogDb.fullCatalog()).some(p=>p.id===saved.id),false);
   assert.throws(()=>checkout.validatedItems(JSON.stringify([item]),[saved],[{id:saved.id,deleted:true}]), /retirado/);
   assert.equal((await catalogDb.publishedCatalog()).some(p=>p.id===saved.id),true);
   assert.equal((await patch({id:saved.id,deleted:false})).status,200);
   assert.equal((await catalogDb.fullCatalog()).find(p=>p.id===saved.id).price,180);
 });
 await t.test('owner adds colors to a published model without moving the existing ones', async () => {
   const colorsApi = await moduleAt('../app/api/owner/catalog/colors/route.ts');
   const add = (colors, files = colors.map(() => photo), productId = saved.id) => {const form = new FormData(); form.set('productId', String(productId)); form.set('data', JSON.stringify({colors, whiteBackgroundConfirmed: true})); files.forEach(file => form.append('photos', file)); return colorsApi.POST(new Request('https://example.test/api/owner/catalog/colors', {method: 'POST', body: form}));};
   const before = (await catalogDb.publishedCatalog()).find(p => p.id === saved.id).colors;
   owner = false; assert.equal((await add([{name: 'Azul', hex: '#123456'}])).status, 403); owner = true;
   assert.equal((await add([{name: 'Azul', hex: '#123456'}], [photo], 2)).status, 400, 'los modelos base no se editan por aquí');
   assert.equal((await add([{name: 'Azul', hex: '#123456'}], [photo], 1000000 + 99900)).status, 404);
   assert.equal((await add([{name: 'negro', hex: '#000000'}])).status, 400, 'no repite un color existente');
   const uploadsBefore = uploads;
   const response = await add([{name: 'Azul', hex: '#123456'}, {name: 'Vino', hex: '#5a1020'}]);
   assert.equal(response.status, 201, await response.clone().text());
   assert.equal(uploads, uploadsBefore + 2);
   const after = (await catalogDb.publishedCatalog()).find(p => p.id === saved.id).colors;
   assert.deepEqual(after.slice(0, before.length), before, 'los colores anteriores conservan su posición');
   assert.deepEqual(after.slice(before.length).map(c => c.name), ['Azul', 'Vino']);
   const item = {productId: saved.id + before.length + 1, color: 'Vino', quantity: 1, size: 41};
   assert.equal(checkout.validatedItems(JSON.stringify([item]), await catalogDb.publishedCatalog(), await catalogDb.catalogSettings())[0].color, 'Vino');
 });
 await t.test('the chosen cover persists as the model image without losing colors', async () => {
   const response=await send(batch([{...draft,code:'COVER-NUEVO',photos:[draft.photos[1],draft.photos[0]]}]));
   assert.equal(response.status,201,await response.clone().text());
   const product=(await response.json()).products.find(p=>p.code==='COVER-NUEVO');
   assert.equal(product.colors[0].name,'Nuez');
   assert.equal(product.colors[1].name,draft.photos[0].name);
   assert.equal(product.image,product.colors[0].image);
 });
 await t.test('catalog audit is atomic, attributed and skips identical edits',async()=>{
   const before=(await db.query('SELECT * FROM rahy_catalog_audit ORDER BY id')).rows;
   assert.equal(before.filter(row=>row.action==='Publicación').length,4);
   assert.ok(before.some(row=>row.action==='Retirado'));
   assert.ok(before.some(row=>row.action==='Restaurado'));
   assert.ok(before.every(row=>row.actor.id==='test-owner'));
   const manager=await moduleAt('../app/api/owner/catalog/manage/route.ts');
   const patch=()=>manager.PATCH(new Request('https://example.test/api/owner/catalog/manage',{method:'PATCH',body:JSON.stringify({id:saved.id,deleted:false})}));
   assert.equal((await patch()).status,200);
   assert.equal((await db.query('SELECT count(*)::int AS n FROM rahy_catalog_audit')).rows[0].n,before.length);
   await assert.rejects(db.exec(`BEGIN; UPDATE rahy_catalog_settings SET settings='{"price":1}' WHERE product_id=${saved.id}; SELECT 1/0; COMMIT`));
   await db.exec('ROLLBACK');
   assert.equal((await db.query('SELECT count(*)::int AS n FROM rahy_catalog_audit')).rows[0].n,before.length);
 });
 await db.close();
});
