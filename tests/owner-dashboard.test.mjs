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
 assert.equal(data.balance,30000);
 assert.equal(data.pending,2);
 assert.equal(data.unlinked,1);
 assert.equal(data.excluded,1);
});
test("malformed quantities do not break the dashboard",()=>{
 const data=customerInsights([{id:"a",full_name:"Ana",email:"a@example.com",phone:"",created_at:"2026-01-01"}],[{customer_id:"a",total_cents:500,balance_cents:0,status:"Pagado",shipping_status:"Entregado",items_json:"broken",created_at:"2026-01-01"}]);
 assert.equal(data.malformed,1);
 assert.equal(data.rows[0].pairs,0);
 assert.equal(data.buyers,1);
});
