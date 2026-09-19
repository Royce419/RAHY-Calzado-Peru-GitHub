import test from "node:test";
import assert from "node:assert/strict";
import {isOwnerCustomer} from "../lib/owner-access.ts";
import {customerInsights} from "../lib/customer-insights.ts";
test("both designated administrators use separate customer accounts",()=>{
 assert.equal(isOwnerCustomer({id:"esleyter-account",email:"Esleytergomez@gmail.com"}),true);
 assert.equal(isOwnerCustomer({id:"luzmaria-account",email:" Luzmariavegabermudo@gmail.com "}),true);
 assert.equal(isOwnerCustomer({id:"other-account",email:"customer@gmail.com"}),false);
 assert.equal(isOwnerCustomer({id:"other-account",email:"esleytergomez@gmail.com.evil.test"}),false);
 assert.equal(isOwnerCustomer({id:"",email:"esleytergomez@gmail.com"}),false);
});
test("owner requires both the provisioned account ID and email",()=>{
 const previous=process.env.OWNER_CUSTOMER_ID;
 try{
 delete process.env.OWNER_CUSTOMER_ID;
 assert.equal(isOwnerCustomer({id:"owner",email:"royceramirez0409@gmail.com"}),false);
 process.env.OWNER_CUSTOMER_ID="owner";
 assert.equal(isOwnerCustomer({id:"other",email:"royceramirez0409@gmail.com"}),false);
 assert.equal(isOwnerCustomer({id:"owner",email:"other@gmail.com"}),false);
 assert.equal(isOwnerCustomer({id:"owner",email:"ROY CERAMIREZ0409@gmail.com"}),false);
 assert.equal(isOwnerCustomer({id:"owner",email:"royceramirez0409@gmail.com"}),true);
 }finally{if(previous===undefined)delete process.env.OWNER_CUSTOMER_ID;else process.env.OWNER_CUSTOMER_ID=previous;}
});
test("insights exclude returns and retain unlinked totals without inventing customers",()=>{
 const customers=[{id:"a",full_name:"Ana",email:"a@example.com",phone:"123",created_at:"2026-01-01"}];
 const order={customer_id:"a",total_cents:50000,balance_cents:10000,status:"Debe",shipping_status:"Empacado",items_json:'[{"quantity":3}]',created_at:"2026-01-02"};
 const data=customerInsights(customers,[order,{...order,shipping_status:"Entregado"},{...order,status:"Devuelto"},{...order,customer_id:null}]);
 assert.equal(data.rows[0].pairs,6);
 assert.equal(data.repeat,1);
 assert.equal(data.amount,150000);
 assert.equal(data.balance,0);
 assert.equal(data.rows[0].balance,0);
 assert.equal(data.pending,0);
 assert.equal(data.unlinked,1);
 assert.equal(data.excluded,1);
});
test("malformed quantities do not break the dashboard",()=>{
 const data=customerInsights([{id:"a",full_name:"Ana",email:"a@example.com",phone:"",created_at:"2026-01-01"}],[{customer_id:"a",total_cents:500,balance_cents:0,status:"Pagado",shipping_status:"Entregado",items_json:"broken",created_at:"2026-01-01"}]);
 assert.equal(data.malformed,1);
 assert.equal(data.rows[0].pairs,0);
 assert.equal(data.buyers,1);
});
test("pending balances start on September 1 in Peru for linked and unlinked orders",()=>{
 const customers=[{id:"a",full_name:"Ana",email:"a@example.com",phone:"123",created_at:"2026-01-01"}];
 const order={customer_id:"a",total_cents:50000,balance_cents:10000,status:"Debe",shipping_status:"Empacado",items_json:'[{"quantity":1}]',created_at:"2026-09-01T05:00:00.000Z"};
 const data=customerInsights(customers,[
  {...order,created_at:"2026-09-01T04:59:59.999Z"},
  {...order,customer_id:null,created_at:"2026-08-31T12:00:00Z"},
  order,
  {...order,customer_id:null,created_at:"2026-09-19T12:00:00Z",balance_cents:2500},
  {...order,status:"Anulado"},
  {...order,shipping_status:"Devuelto"},
  {...order,balance_cents:0},
  {...order,balance_cents:-500},
 ]);
 assert.equal(data.balance,12500);
 assert.equal(data.rows[0].balance,10000);
 assert.equal(data.amount,300000);
 assert.equal(data.rows[0].orders,4);
 assert.equal(data.unlinked,2);
 assert.equal(data.excluded,2);
});
test("undelivered orders start at September 1 midnight in Peru regardless of balance",()=>{
 const order={customer_id:null,total_cents:50000,balance_cents:0,status:"Pago concluido",shipping_status:"Empacado",items_json:"[]",created_at:"2026-09-01T05:00:00Z"};
 const data=customerInsights([], [
  {...order,created_at:"2026-09-01T04:59:59.999Z"},
  order,
  {...order,created_at:"2026-09-19T12:00:00Z",shipping_status:"En destino"},
  {...order,shipping_status:"Entregado"},
  {...order,status:"Anulado"},
  {...order,status:"Cancelado"},
  {...order,shipping_status:"Devuelto"},
  {...order,created_at:"invalid"},
 ]);
 assert.equal(data.pending,2);
 assert.equal(data.balance,0);
 assert.equal(data.excluded,3);
});
