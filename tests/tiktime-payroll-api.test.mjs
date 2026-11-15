import test from 'node:test';
import assert from 'node:assert/strict';
import {tsLoader} from './helpers/load-ts.mjs';

test('owner payroll API calculates a month and stores rates by TikTime worker identity',async t=>{
  const previous=process.env.TIKTIME_COMPANY_CODE;process.env.TIKTIME_COMPANY_CODE='empresa-uno';
  t.after(()=>{if(previous===undefined)delete process.env.TIKTIME_COMPANY_CODE;else process.env.TIKTIME_COMPANY_CODE=previous;});
  let saved;
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>true},
    '../../../../db/payroll':{
      payrollRates:async()=>[{worker_ref:'empresa-uno:2',worker_email:'',hourly_rate_cents:1250}],
      savePayrollRate:async(...args)=>(saved=args,{worker_ref:args[0],worker_email:args[1],hourly_rate_cents:args[2]}),
    },
    '../../../../lib/tiktime-payroll-server':{
      TikTimeConfigurationError:class extends Error{},
      fetchTikTimePayroll:async()=>({from:'2026-11-01',to:'2026-11-30',generatedAt:'2026-12-01T00:00:00Z',summaries:[{workerId:2,workerName:'Ana',email:'',daysWorked:1,completedDays:1,incompleteDays:0,totalEffectiveSeconds:5400,totalBreakSeconds:0,totalDeficitSeconds:0,totalExtraSeconds:0}]}),
    },
  })('app/api/owner/payroll/route.ts');
  const get=await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-11'));
  assert.equal(get.status,200);const data=await get.json();assert.equal(data.rows[0].paymentCents,1875);assert.equal(data.totalPaymentCents,1875);
  const patch=await route.PATCH(new Request('https://rahy.test/api/owner/payroll',{method:'PATCH',headers:{Origin:'https://rahy.test','Content-Type':'application/json'},body:JSON.stringify({workerId:2,email:'',hourlyRateCents:1500})}));
  assert.equal(patch.status,200);assert.deepEqual(saved,['empresa-uno:2','',1500]);
});

test('payroll API rejects invalid months, foreign origins and unauthenticated reads',async()=>{
  let owner=true;
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>owner},
    '../../../../db/payroll':{payrollRates:async()=>[],savePayrollRate:async()=>{}},
    '../../../../lib/tiktime-payroll-server':{TikTimeConfigurationError:class extends Error{},fetchTikTimePayroll:async()=>{throw new Error('should not fetch');}},
  })('app/api/owner/payroll/route.ts');
  assert.equal((await route.GET(new Request('https://rahy.test/api/owner/payroll?month=bad'))).status,400);
  assert.equal((await route.PATCH(new Request('https://rahy.test/api/owner/payroll',{method:'PATCH',headers:{Origin:'https://evil.test','Content-Type':'application/json'},body:'{}'}))).status,403);
  owner=false;assert.equal((await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-11'))).status,403);
});
