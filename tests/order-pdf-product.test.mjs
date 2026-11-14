import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
const cache={};
function load(name){if(cache[name])return cache[name];const exports={};cache[name]=exports;const source=readFileSync(new URL(`../lib/${name}.ts`,import.meta.url),'utf8');const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(code,{exports,require:path=>load(path.replace('./',''))});return exports;}
const {orderPdfProduct}=load('order-pdf-product');
const item={model:'Intruder Dama',code:'255 D',color:'Negro y blanco',size:35,quantity:1};
test('recovers missing order photos by exact product and color',()=>{for(const product of [{...item,productId:41,gender:'No especificado'},{...item,productId:37,color:'Rosado'},{...item,productId:27,model:'Invader II',code:'500',color:'Negro'}]){const result=orderPdfProduct(product);assert.ok(result.image);assert.ok(existsSync(new URL(`../public${result.image}`,import.meta.url)),result.image);assert.equal(result.color,product.color);}});
test('retains original order images and does not guess an unknown color',()=>{assert.equal(orderPdfProduct({...item,image:'/original.png'}).image,'/original.png');assert.equal(orderPdfProduct({...item,productId:41,color:'Unknown'}).image,undefined);});
test('recovers a uniquely matching legacy model without a product ID',()=>{assert.ok(orderPdfProduct({model:'TUNDRA',code:'020',color:'Nuez',size:42,quantity:1}).image.endsWith('/nuez.webp'));});

test('083 historic Beige still resolves the Arena photo',()=>{
 const result=orderPdfProduct({productId:30,model:'CHELSE BOOST',code:'083',color:'Beige',size:40,quantity:1});
 assert.equal(result.image,'/catalog/invader-v/beige.webp');assert.equal(result.color,'Beige');
});
