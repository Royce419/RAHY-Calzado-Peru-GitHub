import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBillingDraft,validRuc} from '../lib/billing.ts';
const source={id:'1001',full_name:'Cliente',dni:'12345678',items_json:JSON.stringify([{model:'Calzado',color:'Negro',size:38,quantity:3,price:59}]),total_cents:17700,status:'Debe'};
const form={documentType:'03',buyerDocument:'12345678',buyerName:'Cliente',buyerAddress:'Lima',taxTreatment:'gravado'};
test('billing separates included IGV in integer cents and preserves the sale',()=>{
 const draft=prepareBillingDraft(source,form);
 assert.equal(draft.totalCents,17700);assert.equal(draft.baseCents,15000);assert.equal(draft.igvCents,2700);
 for(const taxTreatment of ['exonerado','inafecto']){const d=prepareBillingDraft(source,{...form,taxTreatment});assert.equal(d.igvCents,0);assert.equal(d.baseCents,17700);}
 const d=prepareBillingDraft({...source,items_json:JSON.stringify([{model:'A',quantity:1,price:0.10},{model:'B',quantity:3,price:0.01}]),total_cents:13},form);
 assert.equal(d.baseCents+d.igvCents,13);
});
test('billing rejects cancelled sales, mismatched totals and incomplete legacy prices',()=>{
 for(const patch of [{status:'Anulado'},{cancelled_at:'2026-11-04'},{total_cents:17699},{items_json:'bad'},{items_json:'[]'},{items_json:JSON.stringify([{model:'A',quantity:1}])},{items_json:JSON.stringify([{model:'A',quantity:0.5,price:354}])},{items_json:JSON.stringify([{model:'A',quantity:1,price:1.001}])}])assert.throws(()=>prepareBillingDraft({...source,...patch},form));
 for(const patch of [{taxTreatment:''},{documentType:'07'},{buyerName:''},{buyerAddress:''},{buyerDocument:'123'}])assert.throws(()=>prepareBillingDraft(source,{...form,...patch}));
});
test('invoice drafts require a valid RUC checksum',()=>{
 assert.ok(validRuc('20131312955'));assert.equal(validRuc('20131312956'),false);assert.equal(validRuc('00000000000'),false);
 assert.throws(()=>prepareBillingDraft(source,{...form,documentType:'01'}),/RUC/);
 assert.equal(prepareBillingDraft(source,{...form,documentType:'01',buyerDocument:'20131312955'}).documentType,'01');
});
