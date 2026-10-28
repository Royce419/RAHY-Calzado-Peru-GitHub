import assert from 'node:assert/strict';
import test from 'node:test';
import {isValidShoeSize} from '../../../../lib/shoe-size.ts';
import {registrationItemsKey,availableForRegistration} from '../../../../lib/order-registration.ts';

// Expected values follow the size range and the identity/stock rules of registration.
const validSizes=[30,30.5,40,49.5,50,'40.5'];
for(const [index,value] of validSizes.entries())test(`U07-${String(index+1).padStart(2,'0')} talla admitida ${JSON.stringify(value)}`,()=>{
 assert.equal(isValidShoeSize(value),true);
});
const invalidSizes=[29.5,50.5,40.25,NaN,Infinity,-Infinity,null,undefined,'','cuarenta',true,0];
for(const [index,value] of invalidSizes.entries())test(`U07-${String(index+7).padStart(2,'0')} talla rechazada ${String(value)}`,()=>{
 assert.equal(isValidShoeSize(value),false);
});
const item={productId:1000000,color:'Negro',size:40,quantity:1};
test('U07-19 el orden de productos no cambia la identidad del pedido',()=>{
 const other={...item,color:'Arena'};
 assert.equal(registrationItemsKey([item,other]),registrationItemsKey([other,item]));
});
test('U07-20 repetir una variante equivale a acumular su cantidad',()=>{
 assert.equal(registrationItemsKey([item,item]),registrationItemsKey([{...item,quantity:2}]));
});
for(const [index,change] of [{productId:1000100},{color:'Arena'},{size:40.5},{quantity:2}].entries())test(`U07-${index+21} cambiar ${Object.keys(change)[0]} distingue el pedido`,()=>{
 assert.notEqual(registrationItemsKey([item]),registrationItemsKey([{...item,...change}]));
});
test('U07-25 JSON y arreglo representan el mismo pedido',()=>{
 assert.equal(registrationItemsKey(JSON.stringify([item])),registrationItemsKey([item]));
});
test('U07-26 entradas incompletas o malformadas no generan identidad válida',()=>{
 const invalid=['{malformado','{}','null',null,[],[null],[{...item,productId:1.5}],[{...item,color:''}],[{...item,size:NaN}],[{...item,quantity:0}],[{...item,quantity:-1}],[{...item,quantity:1.5}],[{...item,quantity:Infinity}],[{...item,productId:Symbol('inválido')}]];
 for(const value of invalid)assert.equal(registrationItemsKey(value),'');
});
test('U07-27 construir la identidad no modifica el borrador original',()=>{
 const draft=[{...item},{...item,quantity:2}];const before=structuredClone(draft);
 registrationItemsKey(draft);assert.deepEqual(draft,before);
});
test('U07-28 las variantes de distinto color no se fusionan',()=>{
 assert.notEqual(registrationItemsKey([item,{...item,color:'Arena'}]),registrationItemsKey([{...item,quantity:2}]));
});
test('U07-29 sin selección previa se conserva el stock',()=>{
 assert.equal(availableForRegistration(5,item,[]),5);
});
test('U07-30 se descuentan todas las cantidades de la misma variante',()=>{
 assert.equal(availableForRegistration(5,item,[item,{...item,quantity:2}]),2);
});
test('U07-31 otro producto color o talla no consume esta disponibilidad',()=>{
 const others=[{...item,productId:1000100,quantity:10},{...item,color:'Arena',quantity:10},{...item,size:40.5,quantity:10}];
 assert.equal(availableForRegistration(5,item,others),5);
});
test('U07-32 reservar exactamente el stock devuelve cero',()=>{
 assert.equal(availableForRegistration(5,item,[{...item,quantity:5}]),0);
});
test('U07-33 superar el stock nunca produce disponibilidad negativa',()=>{
 assert.equal(availableForRegistration(2,item,[{...item,quantity:3}]),0);
});
test('U07-34 stock cero permanece agotado',()=>{
 assert.equal(availableForRegistration(0,item,[]),0);
});
test('U07-35 consultar disponibilidad no modifica el borrador',()=>{
 const draft=[{...item,quantity:2}];const before=structuredClone(draft);
 availableForRegistration(5,item,draft);assert.deepEqual(draft,before);
});

// A size is a numeric value or numeric text, never a collection or an object.
test('U07-36 un arreglo no debe aceptarse como talla',()=>{
 assert.equal(isValidShoeSize([40]),false);
});
test('U07-37 un objeto con conversión numérica no debe aceptarse como talla',()=>{
 assert.equal(isValidShoeSize({valueOf:()=>40}),false);
});
test('U07-38 un símbolo debe rechazarse sin lanzar una excepción',()=>{
 assert.equal(isValidShoeSize(Symbol('40')),false);
});
