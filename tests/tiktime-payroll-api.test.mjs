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

test('payroll API counts Thalia only inside her 20th-to-19th cycle and keeps the calendar month for others',async()=>{
  const requested=[];
  const summary=(workerId,workerName,daysWorked)=>({workerId,workerName,email:'',daysWorked,completedDays:daysWorked,incompleteDays:0,totalEffectiveSeconds:daysWorked*18000,totalBreakSeconds:0,totalDeficitSeconds:0,totalExtraSeconds:0});
  const day=(workerId,workerName,workDate)=>({workerId,workerName,workDate,startedAt:`${workDate}T13:00:00Z`,endedAt:`${workDate}T18:00:00Z`,effectiveSeconds:18000,breakSeconds:0,deficitSeconds:0,extraSeconds:0,status:'Completa',statusLabel:'Completa'});
  const reports={
    // Mes calendario de octubre: Ana trabajó el 2; Thalia figura con otro día que no es de su ciclo.
    1:{from:'2026-10-01',to:'2026-10-31',generatedAt:'2026-11-01T18:00:00Z',summaries:[summary(2,'Ana',1),summary(7,'Thalia Rodriguez',1)],days:[day(2,'Ana','2026-10-02'),day(7,'Thalia Rodriguez','2026-10-28')]},
    // Ciclo de Thalia pagado el 20/10: del 20/09 al 19/10.
    20:{from:'2026-09-20',to:'2026-10-19',generatedAt:'2026-11-01T18:00:00Z',summaries:[summary(2,'Ana',2),summary(7,'Thalia Rodriguez',2)],days:[day(7,'Thalia Rodriguez','2026-09-21'),day(7,'Thalia Rodriguez','2026-10-19')]},
    // Ciclo del 27 (Royce Kevin): nadie de esta prueba lo usa.
    27:{from:'2026-09-27',to:'2026-10-26',generatedAt:'2026-11-01T18:00:00Z',summaries:[summary(2,'Ana',9),summary(7,'Thalia Rodriguez',9)],days:[]},
  };
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>true},
    '../../../../db/payroll':{payrollRates:async()=>[{worker_ref:'main:7',worker_email:'',monthly_salary_cents:65000,rahy_actor_ref:''}],savePayrollSalary:async()=>{},payrollActorExists:async()=>true,
      payrollAdjustments:async(from,to)=>(requested.push(['adjustments',from,to]),[{worker_ref:'main:7',work_date:'2026-09-22',started_at:'2026-09-22T13:00:00Z',ended_at:'2026-09-22T18:00:00Z',break_seconds:0,note:'Olvidó marcar.',updated_at:'2026-10-01T18:00:00Z'},{worker_ref:'main:7',work_date:'2026-10-27',started_at:'2026-10-27T13:00:00Z',ended_at:'2026-10-27T18:00:00Z',break_seconds:0,note:'Fuera de su ciclo.',updated_at:'2026-10-28T18:00:00Z'}]),
      savePayrollAdjustment:async()=>{},payrollActivities:async()=>[],payrollDeductions:async()=>[],savePayrollDeduction:async()=>{}},
    '../../../../lib/tiktime-payroll-server':{TikTimeConfigurationError:class extends Error{},fetchTikTimePayroll:async(month,startDay=1)=>(requested.push(['tiktime',month,startDay]),reports[startDay])},
  })('app/api/owner/payroll/route.ts');
  const response=await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-10'));
  assert.equal(response.status,200);const data=await response.json();
  assert.deepEqual(requested.filter(entry=>entry[0]==='tiktime').map(entry=>entry[2]).sort((a,b)=>a-b),[1,20,27]);
  assert.deepEqual(requested.find(entry=>entry[0]==='adjustments'),['adjustments','2026-09-20','2026-10-31']);
  const thalia=data.rows.find(row=>row.workerName==='Thalia Rodriguez'),ana=data.rows.find(row=>row.workerName==='Ana');
  assert.equal(thalia.periodFrom,'2026-09-20');assert.equal(thalia.periodTo,'2026-10-19');assert.equal(thalia.payCycleStartDay,20);
  assert.equal(ana.periodFrom,'2026-10-01');assert.equal(ana.periodTo,'2026-10-31');assert.equal(ana.payCycleStartDay,1);
  // 25 días de lunes a sábado en su ciclo; 2 en TikTime + 1 manual dentro del ciclo. El 27 y 28/10 son del ciclo siguiente.
  assert.equal(thalia.expectedWorkDays,25);assert.equal(thalia.daysWorked,3);assert.equal(thalia.notWorkedDays,22);
  assert.equal(thalia.deductionCents,Math.round(65000*22/30));
  assert.equal(ana.expectedWorkDays,27);assert.equal(ana.daysWorked,1);assert.equal(ana.notWorkedDays,26);
  const thaliaDays=data.days.filter(entry=>entry.workerName==='Thalia Rodriguez');
  assert.ok(thaliaDays.every(entry=>entry.workDate>='2026-09-20'&&entry.workDate<='2026-10-19'));
  assert.equal(thaliaDays.length,25);
  assert.deepEqual(thaliaDays.filter(entry=>entry.status!=='SinRegistro').map(entry=>entry.workDate).sort(),['2026-09-21','2026-09-22','2026-10-19']);
});

test('payroll API pays Royce Kevin on the 27th for the 27th-to-26th cycle',async()=>{
  const day=workDate=>({workerId:9,workerName:'Royce Kevin Ramirez Cruz',workDate,startedAt:`${workDate}T13:00:00Z`,endedAt:`${workDate}T18:00:00Z`,effectiveSeconds:18000,breakSeconds:0,deficitSeconds:0,extraSeconds:0,status:'JornadaCompletada',statusLabel:'Jornada completada'});
  const summary=daysWorked=>({workerId:9,workerName:'Royce Kevin Ramirez Cruz',email:'',daysWorked,completedDays:daysWorked,incompleteDays:0,totalEffectiveSeconds:daysWorked*18000,totalBreakSeconds:0,totalDeficitSeconds:0,totalExtraSeconds:0});
  const reports={
    1:{from:'2026-10-01',to:'2026-10-31',generatedAt:'2026-11-01T18:00:00Z',summaries:[summary(1)],days:[day('2026-10-29')]},
    20:{from:'2026-09-20',to:'2026-10-19',generatedAt:'2026-11-01T18:00:00Z',summaries:[summary(1)],days:[day('2026-09-24')]},
    27:{from:'2026-09-27',to:'2026-10-26',generatedAt:'2026-11-01T18:00:00Z',summaries:[summary(2)],days:[day('2026-09-27'),day('2026-10-24')]},
  };
  const route=tsLoader({
    '../../../../lib/owner-request':{ownerRequest:async()=>true},
    '../../../../db/payroll':{payrollRates:async()=>[],savePayrollSalary:async()=>{},payrollActorExists:async()=>true,payrollAdjustments:async()=>[],savePayrollAdjustment:async()=>{},payrollActivities:async()=>[],payrollDeductions:async()=>[],savePayrollDeduction:async()=>{}},
    '../../../../lib/tiktime-payroll-server':{TikTimeConfigurationError:class extends Error{},fetchTikTimePayroll:async(month,startDay=1)=>reports[startDay]},
  })('app/api/owner/payroll/route.ts');
  const data=await (await route.GET(new Request('https://rahy.test/api/owner/payroll?month=2026-10'))).json(),row=data.rows[0];
  assert.equal(row.payCycleStartDay,27);assert.equal(row.periodFrom,'2026-09-27');assert.equal(row.periodTo,'2026-10-26');
  assert.equal(row.daysWorked,2);assert.equal(row.customSchedule,true);
  const dates=data.days.map(entry=>entry.workDate);
  assert.ok(dates.every(date=>date>='2026-09-27'&&date<='2026-10-26'));
  assert.ok(dates.includes('2026-09-27')&&dates.includes('2026-10-24')&&!dates.includes('2026-10-29'));
});
