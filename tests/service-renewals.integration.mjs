import test from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {tsLoader} from "./helpers/load-ts.mjs";
import {SERVICE_PAYMENTS_SCHEMA, SERVICE_RENEWALS_SCHEMA} from "../db/service-renewals.ts";
import {limaDate} from "../lib/service-renewals.ts";

test("service costs keep exact confirmed payments, monthly totals and duplicate protection", async t => {
 const db=new PGlite();t.after(()=>db.close());let owner=true;
 const sql=(parts,...values)=>{const text=parts.reduce((result,part,index)=>result+(index?`$${index}`:"")+part,"");return {text,values,then(resolve,reject){return db.query(text,values).then(result=>result.rows).then(resolve,reject);}};};
 sql.query=text=>db.exec(text);
 sql.transaction=queries=>db.transaction(async tx=>{const rows=[];for(const query of queries)rows.push((await tx.query(query.text,query.values)).rows);return rows;});
 const {GET,POST}=tsLoader({db:{getDb:()=>sql},"../../../../db/service-renewals":{ensureServiceRenewals:async()=>{}},"../../../../lib/owner-request":{ownerRequest:async()=>owner}})("app/api/owner/service-renewals/route.ts");
 const serviceId="10000000-0000-4000-8000-000000000001";
 const paidOn=limaDate();
 const post=body=>POST(new Request("https://rahy.test/api/owner/service-renewals",{method:"POST",headers:{Origin:"https://rahy.test","Content-Type":"application/json"},body:JSON.stringify(body)}));
 await db.exec(SERVICE_RENEWALS_SCHEMA);await db.exec(SERVICE_PAYMENTS_SCHEMA);
 await db.query("INSERT INTO rahy_service_renewals(id,provider,category,next_charge_date,cycle,amount_cents,currency,notice_days,status) VALUES($1,'Cloudflare','Alojamiento','2026-11-21','monthly',1000,'USD',7,'active')",[serviceId]);
 owner=false;assert.equal((await GET(new Request("https://rahy.test/api/owner/service-renewals"))).status,403);
 owner=true;
 const saved=await post({action:"recordPayment",id:serviceId,chargeDate:"2026-11-21",paidOn,amountCents:1075,currency:"USD",reference:"CF-42"});
 assert.equal(saved.status,200);const first=await saved.json();assert.equal(first.payments[0].amount_cents,1075);assert.equal(first.totals.USD,1075);assert.equal(String(first.renewals[0].next_charge_date).slice(0,10),"2026-12-21");
 assert.equal((await post({action:"recordPayment",id:serviceId,chargeDate:"2026-11-21",paidOn,amountCents:1075,currency:"USD",reference:"CF-42"})).status,409);
 assert.equal((await db.query("SELECT COUNT(*)::int AS count FROM rahy_service_payments")).rows[0].count,1);
 const paymentId=first.payments[0].id;
 const corrected=await post({action:"updatePayment",paymentId,paidOn,amountCents:1100,currency:"USD",reference:"CF-42 corregida"});
 assert.equal(corrected.status,200);const final=await corrected.json();assert.equal(final.payments[0].amount_cents,1100);assert.equal(final.totals.USD,1100);assert.equal(String(final.renewals[0].next_charge_date).slice(0,10),"2026-12-21");
});
