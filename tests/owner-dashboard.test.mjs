import test from "node:test";
import assert from "node:assert/strict";
import {isOwnerCustomer,isReservedOwnerEmail} from "../lib/owner-access.ts";
import {customerInsights} from "../lib/customer-insights.ts";
import {commercialPeriods} from "../lib/commercial-insights.ts";
import {orderDestination} from "../lib/order-destination.ts";
test("only the designated secondary owner uses a separate customer account",()=>{
 assert.equal(isOwnerCustomer({id:"esleyter-account",email:"Esleytergomez@gmail.com"}),true);
 assert.equal(isOwnerCustomer({id:"luzmaria-account",email:" Luzmariavegabermudo@gmail.com "}),false);
 assert.equal(isOwnerCustomer({id:"other-account",email:"customer@gmail.com"}),false);
 assert.equal(isOwnerCustomer({id:"other-account",email:"esleytergomez@gmail.com.evil.test"}),false);
 assert.equal(isOwnerCustomer({id:"",email:"esleytergomez@gmail.com"}),false);
 assert.equal(isReservedOwnerEmail("esleytergomez@gmail.com"),true);
 assert.equal(isReservedOwnerEmail("luzmariavegabermudo@gmail.com"),false);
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
test("historic orders link to exactly one customer by a valid DNI for analytics",()=>{
 const customers=[{id:"a",full_name:"Ana",email:"a@example.com",dni:"12345678",phone:"999",created_at:"2026-01-01"}];
 const order={customer_id:null,dni:"12345678",total_cents:25000,balance_cents:0,status:"Pagado",shipping_status:"Entregado",items_json:'[{"quantity":2}]',created_at:"2026-01-02"};
 const linked=customerInsights(customers,[order]);
 assert.equal(linked.unlinked,0);assert.equal(linked.buyers,1);assert.equal(linked.rows[0].pairs,2);
 const duplicate=customerInsights([...customers,{...customers[0],id:"b",email:"b@example.com"}],[order]);
 assert.equal(duplicate.unlinked,1);assert.equal(duplicate.buyers,0);
});
test("malformed quantities do not break the dashboard",()=>{
 const data=customerInsights([{id:"a",full_name:"Ana",email:"a@example.com",phone:"",created_at:"2026-01-01"}],[{customer_id:"a",total_cents:500,balance_cents:0,status:"Pagado",shipping_status:"Entregado",items_json:"broken",created_at:"2026-01-01"}]);
 assert.equal(data.malformed,1);
 assert.equal(data.rows[0].pairs,0);
 assert.equal(data.buyers,1);
});
test("dashboard ranks shoe models by pairs and destinations by valid orders",()=>{
 const official="BAGUA CAPITAL · AMAZONAS / BAGUA / BAGUA / BAGUA CAPITAL";
 const order={customer_id:null,total_cents:50000,balance_cents:0,status:"Pagado",shipping_status:"Entregado",items_json:JSON.stringify([{code:"250",model:"Botín Intruder",quantity:2},{code:"090",model:"GP Anti Clavo",quantity:1}]),shalom_agency:official,created_at:"2026-10-01"};
 const data=customerInsights([], [
  order,
  {...order,items_json:JSON.stringify([{code:"250",model:"Botín Intruder",quantity:3}])},
  {...order,items_json:JSON.stringify([{code:"090",model:"GP Anti Clavo",quantity:20}]),status:"Anulado"},
  {...order,items_json:JSON.stringify([{code:"090",model:"GP Anti Clavo",quantity:4}]),shalom_agency:"Marvisur Arequipa"},
 ]);
 assert.equal(data.pairs,10);
 assert.deepEqual(data.topProducts.map(row=>[row.label,row.pairs,row.orders]),[["090 · GP Anti Clavo",5,2],["250 · Botín Intruder",5,2]]);
 assert.equal(data.topDestinations[0].label,"Bagua");
 assert.equal(data.topDestinations[0].orders,2);
 assert.equal(data.topDestinations[0].pairs,6);
 assert.equal(data.topDestinations[0].verified,true);
 assert.equal(data.topDestinations[1].label,"Marvisur Arequipa");
 assert.equal(data.topDestinations[1].verified,false);
});
test("dashboard excludes shipping channels and merges historic names for the same shoe identity",()=>{
 const order={customer_id:null,total_cents:50000,balance_cents:0,status:"Pagado",shipping_status:"Entregado",created_at:"2026-10-01",shalom_agency:"SHALOM",items_json:JSON.stringify([{code:"255",model:"INTRUDER SPORT",gender:"Hombre",category:"Sport",quantity:2}])};
 const data=customerInsights([], [
  order,
  {...order,created_at:"2026-10-02",shalom_agency:"SHALOM - LA JOYA",items_json:JSON.stringify([{code:"255",model:"Intruder",gender:"Hombre",category:"Sport",quantity:3}])},
  {...order,shalom_agency:"DELIVERY",items_json:JSON.stringify([{code:"040",model:"Jaguar",gender:"Hombre",category:"Industrial",quantity:1}])},
 ]);
 assert.equal(data.topProducts[0].label,"255 · Intruder");
 assert.equal(data.topProducts[0].pairs,5);
 assert.equal(data.topProducts[0].orders,2);
 assert.ok(!data.topDestinations.some(row=>["SHALOM","DELIVERY"].includes(row.label)));
 assert.equal(data.topDestinations[0].label,"La Joya");
});
test("commercial periods use Peru calendar boundaries and exclude future orders",()=>{
 const now=new Date("2026-11-12T20:00:00.000Z");
 const base={customer_id:null,total_cents:10000,balance_cents:0,status:"Pagado",shipping_status:"Entregado",shalom_agency:"CAJAMARCA CO · CAJAMARCA / CAJAMARCA / CAJAMARCA / CAJAMARCA CO",items_json:JSON.stringify([{code:"255",model:"Intruder",gender:"Hombre",category:"Sport",quantity:1}])};
 const periods=commercialPeriods([
  {...base,created_at:"2026-11-12T14:00:00-05:00"},
  {...base,created_at:"2026-11-09T08:00:00-05:00"},
  {...base,created_at:"2026-11-01T08:00:00-05:00"},
  {...base,created_at:"2026-10-15T08:00:00-05:00"},
  {...base,created_at:"2026-01-03T08:00:00-05:00"},
  {...base,created_at:"2025-12-31T08:00:00-05:00"},
  {...base,created_at:"2026-11-13T08:00:00-05:00"},
 ],now);
 assert.deepEqual([periods.day.includedOrders,periods.week.includedOrders,periods.month.includedOrders,periods.quarter.includedOrders,periods.year.includedOrders,periods.all.includedOrders],[1,2,3,4,5,6]);
 assert.equal(periods.month.pairs,3);
 assert.equal(periods.month.amount,30000);
 assert.equal(periods.month.mapDestinations[0].country,"Perú");
 assert.equal(periods.month.mapDestinations[0].percentage,100);
 assert.equal(periods.month.countries[0].percentage,100);
});
test("destination demand keeps real payment and shipping filters",()=>{
 const base={customer_id:null,total_cents:10000,status:"Pago concluido",shipping_status:"Empacado",shalom_agency:"CAJAMARCA CO · CAJAMARCA / CAJAMARCA / CAJAMARCA / CAJAMARCA CO",items_json:JSON.stringify([{code:"255",model:"Intruder",quantity:1}]),created_at:"2026-11-12T10:00:00-05:00"};
 const destination=commercialPeriods([
  {...base,status:"Debe"},
  base,
  {...base,shipping_status:"Enviado"},
  {...base,shipping_status:"Entregado"},
 ],new Date("2026-11-12T20:00:00Z")).day.mapDestinations[0];
 assert.deepEqual(destination.demand,{all:{orders:4,pairs:4},due:{orders:1,pairs:1},packing:{orders:2,pairs:2},transit:{orders:1,pairs:1},delivered:{orders:1,pairs:1}});
});
test("order destinations store official geography and never invent generic locations",()=>{
 const official=orderDestination("CAJAMARCA CO · CAJAMARCA / CAJAMARCA / CAJAMARCA / CAJAMARCA CO");
 assert.equal(official.source,"directory");assert.equal(official.country,"Perú");assert.equal(official.department,"Cajamarca");assert.equal(official.province,"Cajamarca");assert.equal(official.district,"Cajamarca");assert.ok(official.agencyId);assert.ok(Number.isFinite(official.latitude));
 const foreign=orderDestination("Entrega en São Paulo, Brasil");assert.equal(foreign.source,"country");assert.equal(foreign.country,"Brasil");
 const generic=orderDestination("SHALOM");assert.equal(generic.source,"generic");assert.equal(generic.country,"");assert.equal(generic.latitude,null);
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
