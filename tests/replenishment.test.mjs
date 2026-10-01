import {catalogColorName} from "../lib/catalog-color.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import {replenishmentReport} from '../lib/replenishment.ts';
const now=Date.parse('2026-09-12T18:00:00Z');
const catalog=[{id:178,code:'020',model:'TUNDRA',gender:'Hombre'}];
const item={productId:178,color:'Nuez',size:41.5,quantity:3};
const sale=(items=[item],extra={})=>({created_at:'2026-09-12T15:00:00Z',status:'Debe',shipping_status:'Empacado',items_json:JSON.stringify(items),...extra});
const report=(orders,stock=[])=>replenishmentReport(orders,stock,catalog,now,7,14,id=>id===5560?178:id);
test('replenishment aggregates variants and half sizes, subtracts available stock and rounds up',()=>{
 const result=report([sale(),sale([{...item,productId:5560,quantity:2}])],[{product_id:178,color:'Nuez',size:41.5,stock:3}]);
 assert.equal(result.since,'2026-09-06');assert.equal(result.rows.length,1);
 assert.deepEqual(result.rows[0],{productId:178,code:'020',model:'TUNDRA',gender:'Hombre',color:'Nuez',size:41.5,sold:5,stock:3,target:10,suggested:7});
 const rounded=replenishmentReport([sale([{...item,quantity:1}])],[],catalog,now,30,14,id=>id);assert.equal(rounded.rows[0].target,1);
});
test('unknown stock is distinct from zero and excess stock never suggests negative purchases',()=>{
 assert.equal(report([sale()]).rows[0].suggested,null);
 assert.equal(report([sale()],[{product_id:178,color:'Nuez',size:41.5,stock:0}]).rows[0].suggested,6);
 assert.equal(report([sale()],[{product_id:178,color:'Nuez',size:41.5,stock:20}]).rows[0].suggested,0);
});
test('date boundaries use Lima and exclude returns, cancellations, future or invalid sales',()=>{
 const orders=[sale(),...[
  {status:'Anulado'},{shipping_status:'Retornado'},{created_at:'bad'},{created_at:'2026-09-13T10:00:00Z'},
  {created_at:'2026-09-06T04:59:59Z'}].map(extra=>sale([item],extra)),sale([item],{created_at:'2026-09-06T05:00:00Z'})];
 assert.equal(report(orders).rows[0].sold,6);
});
test('legacy products without identifiers are reported instead of inventing stock',()=>{
 const result=report([sale([{model:'Antiguo',quantity:1},null]),sale([],{items_json:'bad'})]);
 assert.equal(result.rows.length,0);assert.equal(result.incomplete,3);
});

test('083 renamed Arena combines old Beige sales and stock without duplicating a variant',()=>{
 const product={id:30,code:'083',model:'CHELSE BOOST',gender:'Hombre'};
 const rows=[sale([{productId:30,color:'Beige',size:40,quantity:2}]),sale([{productId:30,color:'Arena',size:40,quantity:1}])];
 const result=replenishmentReport(rows,[{product_id:30,color:'Beige',size:40,stock:4}],[product],now,7,14,id=>id,catalogColorName);
 assert.equal(result.rows.length,1);assert.equal(result.rows[0].color,'Arena');assert.equal(result.rows[0].sold,3);assert.equal(result.rows[0].stock,4);
});

test('TIM AJA D keeps historic grey crepe sales separate from the new grey sole',()=>{
 const product={id:45,code:'AJÁ D',model:'TIM AJA D',gender:'Dama'};
 const orders=[sale([{productId:45,color:'Plomo',size:37,quantity:2}]),sale([{productId:45,color:'Plomo',image:'/catalog/tim-aja-d/plomo.webp',size:37,quantity:3}])];
 const result=replenishmentReport(orders,[{product_id:45,color:'Plomo',size:37,stock:4},{product_id:45,color:'Plomo suela negra',size:37,stock:1}],[product],now,7,14,id=>id,catalogColorName);
 assert.equal(result.rows.length,2);
 assert.equal(result.rows.find(r=>r.color==='Plomo crepé').sold,2);
 assert.equal(result.rows.find(r=>r.color==='Plomo crepé').stock,4);
 assert.equal(result.rows.find(r=>r.color==='Plomo').sold,3);
 assert.equal(result.rows.find(r=>r.color==='Plomo').stock,1);
});
