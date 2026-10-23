import test from 'node:test';
import assert from 'node:assert/strict';
import { tsLoader } from './helpers/load-ts.mjs';
const load=tsLoader();
const {quickOrderItems,quickSizes}=load('lib/quick-purchase.ts');
const {manualOrderCatalog}=load('lib/manual-order-catalog.ts');
const {catalogColorName}=load('lib/catalog-color.ts');
const p=manualOrderCatalog.find(p=>p.id===5);
const item={productId:p.id,color:catalogColorName(p.id,p.colors[0].name,p.colors[0].image),size:38,quantity:1,price:p.price};
test('quick purchase uses canonical product identity and rejects tampering',()=>{
 const [saved]=quickOrderItems(JSON.stringify([{...item,model:'Inventado',image:'https://evil.test',gender:'Dama'}]),[],[]);
 assert.equal(saved.model,p.model); assert.equal(saved.image,p.colors[0].image||p.image);assert.equal(saved.gender,p.gender);
 for(const invalid of [{price:1},{color:'Inventado'},{size:35},{quantity:0},{quantity:11},{productId:999999}])assert.throws(()=>quickOrderItems(JSON.stringify([{...item,...invalid}]),[],[]));
 assert.throws(()=>quickOrderItems(JSON.stringify([item]),[],[{id:p.id,deleted:true}]));
});
test('dynamic quick purchase maps the chosen color to its variant ID',()=>{
 const product={id:1000000,model:'Nuevo',code:'N1',gender:'Dama',price:180,category:'Sport',image:'/a.png',colors:[{name:'Negro',hex:'#000000',image:'/a.png'},{name:'Blanco',hex:'#ffffff',image:'/b.png'}]};
 const [saved]=quickOrderItems(JSON.stringify([{productId:product.id,color:'Blanco',size:36,quantity:2,price:180}]),[product],[]);
 assert.equal(saved.productId,1000001);assert.equal(saved.image,'/b.png');assert.equal(saved.quantity,2);
 assert.deepEqual([...quickSizes(product)],[35,36,37,38,39]);
});
