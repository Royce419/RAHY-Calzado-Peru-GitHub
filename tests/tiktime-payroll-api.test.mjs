import test from 'node:test';
import assert from 'node:assert/strict';
import {tsLoader} from './helpers/load-ts.mjs';

test('owner payroll API keeps a fixed monthly salary and builds daily attendance filters',async t=>{
  const previous=process.env.TIKTIME_COMPANY_CODE;process.env.TIKTIME_COMPANY_CODE='empresa-uno';
  t.after(()=>{if(previous===undefined)delete process.env.TIKTIME_COMPANY_CODE;else process.env.TIKTIME_COMPANY_CODE=previous;});
  let saved,savedAdjustment,savedDeduction;
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>true},
    '../../../../db/payroll':{
      payrollRates:async()=>[{worker_ref:'empresa-uno:2',worker_email:'',monthly_salary_cents:65000,rahy_actor_ref:'owner'}],
      savePayrollSalary:async(...args)=>(saved=args,{worker_ref:args[0],worker_email:args[1],monthly_salary_cents:args[2]}),
      payrollActorExists:async()=>true,
      payrollAdjustments:async()=>[{worker_ref:'empresa-uno:2',work_date:'2026-11-03',started_at:'2026-11-03T13:00:00Z',ended_at:'2026-11-03T18:00:00Z',break_seconds:0,note:'Olvidó marcar.',updated_at:'2026-11-15T18:00:00Z'}],
      savePayrollAdjustment:async(...args)=>(savedAdjustment=args,{worker_ref:args[0],work_date:args[1]}),
      payrollActivities:async()=>[{at:'2026-11-03T16:00:00Z',actor:{id:'owner-id',name:'Propietario',role:'owner'},category:'Pedido',action:'Actualización',reference:'RAHY-1'}],
      payrollDeductions:async()=>[{worker_ref:'empresa-uno:2',payroll_month:'2026-11',absent_days:3,absent_minutes:100,workday_minutes:300,note:'Inasistencia confirmada.',updated_at:'2026-11-15T18:00:00Z'}],
      savePayrollDeduction:async(...args)=>(savedDeduction=args,{worker_ref:args[0],payroll_month:args[1]}),
    },
    '../../../../lib/tiktime-payroll-server':{
      TikTimeConfigurationError:class extends Error{},
      fetchTikTimePayroll:async()=>({from:'2026-11-01',to:'2026-11-30',generatedAt:'2026-11-15T18:00:00Z',summaries:[{workerId:2,workerName:'Ana',email:'',daysWorked:1,completedDays:1,incompleteDays:0,totalEffectiveSeconds:5400,totalBreakSeconds:0,totalDeficitSeconds:0,totalExtraSeconds:0}],days:[{workerId:2,workerName:'Ana',workDate:'2026-11-02',startedAt:'2026-11-02T13:00:00Z',endedAt:'2026-11-02T14:30:00Z',effectiveSeconds:5400,breakSeconds:0,deficitSeconds:0,extraSeconds:0,status:'JornadaCompletada',statusLabel:'Jornada completada'}]}),
    },
  })('app/api/owner/payroll/route.ts');
  const get=await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-11'));
  assert.equal(get.status,200);const data=await get.json();assert.equal(data.rows[0].paymentCents,65000);assert.equal(data.totalPaymentCents,65000);assert.equal(data.rows[0].deductionCents,7222);assert.equal(data.rows[0].netPaymentCents,57778);assert.equal(data.totalDeductionCents,7222);assert.equal(data.totalNetCents,57778);assert.equal(data.rows[0].rahyActorRef,'owner');assert.ok(data.rows[0].notWorkedDays>0);assert.equal(data.rows[0].daysWorked,2);assert.equal(data.rows[0].totalEffectiveSeconds,23400);assert.ok(data.days.some(day=>day.status==='SinRegistro'));assert.ok(data.days.some(day=>day.status==='AsistenciaManual'&&day.note==='Olvidó marcar.'));assert.deepEqual(data.activities[0],{workerId:2,workerName:'Ana',at:'2026-11-03T16:00:00.000Z',category:'Pedido',action:'Actualización',reference:'RAHY-1'});
  const patch=await route.PATCH(new Request('https://rahy.test/api/owner/payroll',{method:'PATCH',headers:{Origin:'https://rahy.test','Content-Type':'application/json'},body:JSON.stringify({workerId:2,email:'',monthlySalaryCents:65000})}));
  assert.equal(patch.status,200);assert.deepEqual(saved,['empresa-uno:2','',65000,'']);
  const put=await route.PUT(new Request('https://rahy.test/api/owner/payroll',{method:'PUT',headers:{Origin:'https://rahy.test','Content-Type':'application/json'},body:JSON.stringify({workerId:2,workDate:'2026-11-03',startTime:'08:00',endTime:'13:00',breakMinutes:0,note:'Asistencia confirmada por encargado.'})}));
  assert.equal(put.status,200);assert.deepEqual(savedAdjustment,['empresa-uno:2','2026-11-03','2026-11-03T13:00:00.000Z','2026-11-03T18:00:00.000Z',0,'Asistencia confirmada por encargado.']);
  const conflict=await route.PUT(new Request('https://rahy.test/api/owner/payroll',{method:'PUT',headers:{Origin:'https://rahy.test','Content-Type':'application/json'},body:JSON.stringify({workerId:2,workDate:'2026-11-02',startTime:'08:00',endTime:'13:00',breakMinutes:0,note:'No debe reemplazar TikTime.'})}));
  assert.equal(conflict.status,409);
  const post=await route.POST(new Request('https://rahy.test/api/owner/payroll',{method:'POST',headers:{Origin:'https://rahy.test','Content-Type':'application/json'},body:JSON.stringify({workerId:2,month:'2026-11',absentDays:3,absentMinutes:100,workdayMinutes:300,note:'Tres días y una hora cuarenta.'})}));
  assert.equal(post.status,200);assert.deepEqual(savedDeduction,['empresa-uno:2','2026-11',3,100,300,'Tres días y una hora cuarenta.']);
});

test('payroll API rejects invalid months, foreign origins and unauthenticated reads',async()=>{
  let owner=true;
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>owner},
    '../../../../db/payroll':{payrollRates:async()=>[],savePayrollSalary:async()=>{},payrollActorExists:async()=>true,payrollAdjustments:async()=>[],savePayrollAdjustment:async()=>{},payrollActivities:async()=>[],payrollDeductions:async()=>[],savePayrollDeduction:async()=>{}},
    '../../../../lib/tiktime-payroll-server':{TikTimeConfigurationError:class extends Error{},fetchTikTimePayroll:async()=>{throw new Error('should not fetch');}},
  })('app/api/owner/payroll/route.ts');
  assert.equal((await route.GET(new Request('https://rahy.test/api/owner/payroll?month=bad'))).status,400);
  assert.equal((await route.PATCH(new Request('https://rahy.test/api/owner/payroll',{method:'PATCH',headers:{Origin:'https://evil.test','Content-Type':'application/json'},body:'{}'}))).status,403);
  owner=false;assert.equal((await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-11'))).status,403);
});

test('payroll API applies the Wednesday to Sunday schedule only to Royce Kevin',async()=>{
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>true},
    '../../../../db/payroll':{payrollRates:async()=>[],savePayrollSalary:async()=>{},payrollActorExists:async()=>true,payrollAdjustments:async()=>[],savePayrollAdjustment:async()=>{},payrollActivities:async()=>[],payrollDeductions:async()=>[],savePayrollDeduction:async()=>{}},
    '../../../../lib/tiktime-payroll-server':{
      TikTimeConfigurationError:class extends Error{},
      fetchTikTimePayroll:async()=>({from:'2026-10-01',to:'2026-10-31',generatedAt:'2026-11-01T18:00:00Z',summaries:[{workerId:9,workerName:'Royce Kevin',email:'',daysWorked:1,completedDays:1,incompleteDays:0,totalEffectiveSeconds:28800,totalBreakSeconds:0,totalDeficitSeconds:0,totalExtraSeconds:0}],days:[{workerId:9,workerName:'Royce Kevin',workDate:'2026-10-07',startedAt:'2026-10-07T13:00:00Z',endedAt:'2026-10-07T21:00:00Z',effectiveSeconds:28800,breakSeconds:0,deficitSeconds:0,extraSeconds:0,status:'JornadaCompletada',statusLabel:'Jornada completada'}]}),
    },
  })('app/api/owner/payroll/route.ts');
  const response=await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-10'));
  assert.equal(response.status,200);const data=await response.json(),row=data.rows[0];
  assert.equal(row.customSchedule,true);assert.equal(row.weeklyScheduledMinutes,1800);assert.equal(row.totalDeficitSeconds,7200);assert.equal(row.deductionMinutes,120);
  const missing=new Set(data.days.filter(day=>day.status==='SinRegistro').map(day=>day.workDate));
  assert.equal(missing.has('2026-10-04'),true);assert.equal(missing.has('2026-10-05'),false);assert.equal(missing.has('2026-10-06'),false);
  assert.equal(data.days.find(day=>day.workDate==='2026-10-07').scheduledMinutes,600);
});
