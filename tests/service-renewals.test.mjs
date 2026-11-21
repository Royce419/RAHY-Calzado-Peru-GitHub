import test from "node:test";
import assert from "node:assert/strict";
import {advanceRenewalDate, parseServicePayment, parseServiceRenewal, renewalState} from "../lib/service-renewals.ts";

const base={provider:"Cloudflare",category:"Alojamiento",nextChargeDate:"2026-12-05",cycle:"monthly",amountCents:500,currency:"USD",noticeDays:10,status:"migrating",notes:"Migrar a Hostinger"};

test("renewal notices use Peru dates and distinguish upcoming, due and overdue",()=>{
 assert.deepEqual(renewalState("2026-12-05",10,"active",new Date("2026-11-18T18:00:00Z")),{kind:"upcoming",days:17});
 assert.deepEqual(renewalState("2026-11-25",10,"active",new Date("2026-11-18T18:00:00Z")),{kind:"due",days:7});
 assert.deepEqual(renewalState("2026-11-17",10,"active",new Date("2026-11-18T18:00:00Z")),{kind:"overdue",days:-1});
 assert.deepEqual(renewalState(null,10,"active"),{kind:"unconfigured",days:null});
 assert.deepEqual(renewalState("2026-11-17",10,"cancelled"),{kind:"inactive",days:null});
});

test("recording a charge advances monthly and annual dates without overflowing",()=>{
 assert.equal(advanceRenewalDate("2026-01-31","monthly"),"2026-02-28");
 assert.equal(advanceRenewalDate("2024-02-29","annual"),"2025-02-28");
 assert.equal(advanceRenewalDate("2026-12-05","monthly"),"2027-01-05");
 assert.equal(advanceRenewalDate("2026-12-05","once"),null);
});

test("renewal input accepts bounded business data and rejects invented dates or notices",()=>{
 assert.deepEqual(parseServiceRenewal(base),base);
 assert.throws(()=>parseServiceRenewal({...base,nextChargeDate:"2026-02-30"}),/fecha/);
 assert.throws(()=>parseServiceRenewal({...base,noticeDays:90}),/1 y 60/);
 assert.throws(()=>parseServiceRenewal({...base,amountCents:-1}),/importe/);
});

test("confirmed payments require an exact amount, real date and supported currency",()=>{
 assert.deepEqual(parseServicePayment({paidOn:"2026-11-21",amountCents:1075,currency:"USD",reference:" INV-42 "}),{paidOn:"2026-11-21",amountCents:1075,currency:"USD",reference:"INV-42"});
 assert.deepEqual(parseServicePayment({paidOn:"2026-11-21",amountCents:0,currency:"PEN",reference:""}),{paidOn:"2026-11-21",amountCents:0,currency:"PEN",reference:""});
 assert.throws(()=>parseServicePayment({paidOn:"2026-02-30",amountCents:100,currency:"USD",reference:""}),/fecha/);
 assert.throws(()=>parseServicePayment({paidOn:"2026-11-21",amountCents:1.5,currency:"USD",reference:""}),/monto exacto/);
 assert.throws(()=>parseServicePayment({paidOn:"2026-11-21",amountCents:100,currency:"EUR",reference:""}),/moneda/);
});
