import test from 'node:test';
import assert from 'node:assert/strict';
import {currentLimaMonth, expectedPayrollDates, expectedPayrollDatesForWorker, parseTikTimePayrollReport, payrollMonthRange, payrollScheduleForWorker, scheduledPayrollMinutes} from '../lib/tiktime-payroll.ts';

test('monthly TikTime range includes the exact calendar month',()=>{
  assert.deepEqual(payrollMonthRange('2026-02'),{from:'2026-02-01',to:'2026-02-28'});
  assert.deepEqual(payrollMonthRange('2028-02'),{from:'2028-02-01',to:'2028-02-29'});
  assert.equal(currentLimaMonth(new Date('2026-12-01T02:00:00Z')),'2026-11');
  for(const month of ['','2026-00','2026-13','19-01']) assert.throws(()=>payrollMonthRange(month));
});

test('expected attendance dates include Monday through Saturday only up to today in Lima',()=>{
  const dates=expectedPayrollDates('2026-11-01','2026-11-30',new Date('2026-11-15T18:00:00Z'));
  assert.equal(dates.length,12);assert.equal(dates[0],'2026-11-02');assert.equal(dates.at(-1),'2026-11-14');
  assert.deepEqual(expectedPayrollDates('2026-12-01','2026-12-31',new Date('2026-11-15T18:00:00Z')),[]);
});

test('Royce Kevin alone works Wednesday through Sunday for 30 hours per week',()=>{
  const schedule=payrollScheduleForWorker('Royce Kevin');
  assert.equal(schedule.custom,true);assert.equal(schedule.weeklyMinutes,30*60);
  assert.equal(scheduledPayrollMinutes('Royce Kevin','2026-11-18'),10*60);
  for(const date of ['2026-11-19','2026-11-20','2026-11-21','2026-11-22'])assert.equal(scheduledPayrollMinutes('Royce Kevin',date),5*60);
  assert.equal(scheduledPayrollMinutes('Royce Kevin','2026-11-16'),0);assert.equal(scheduledPayrollMinutes('Royce Kevin','2026-11-17'),0);
  assert.deepEqual(expectedPayrollDatesForWorker('2026-11-16','2026-11-22','Royce Kevin',new Date('2026-11-23T18:00:00Z')),['2026-11-18','2026-11-19','2026-11-20','2026-11-21','2026-11-22']);
  assert.equal(payrollScheduleForWorker('Kevin Morales').custom,false);
  assert.equal(payrollScheduleForWorker('Royce Ramírez').custom,false);
});

test('TikTime payroll responses are normalized and reject unsafe values',()=>{
  const day={workerId:2,workerName:'Ana',workDate:'2026-10-02',startedAt:'2026-10-02T13:00:00Z',endedAt:'2026-10-02T18:00:00Z',effectiveSeconds:18000,breakSeconds:0,deficitSeconds:0,extraSeconds:0,status:'JornadaCompletada',statusLabel:'Jornada completada'};
  const report=parseTikTimePayrollReport({from:'2026-10-01',to:'2026-10-31',generatedAt:'2026-11-01T00:00:00Z',summaries:[{workerId:2,workerName:' Ana ',email:'ANA@EXAMPLE.COM',daysWorked:20,completedDays:19,incompleteDays:1,totalEffectiveSeconds:360000,totalBreakSeconds:36000,totalDeficitSeconds:1800,totalExtraSeconds:7200}],days:[day]});
  assert.equal(report.summaries[0].email,'ana@example.com');
  assert.equal(report.summaries[0].workerName,'Ana');
  assert.equal(report.days[0].effectiveSeconds,18000);
  assert.throws(()=>parseTikTimePayrollReport({...report,summaries:[{...report.summaries[0],totalEffectiveSeconds:-1}]}));
  assert.throws(()=>parseTikTimePayrollReport({...report,days:[{...day,effectiveSeconds:-1}]}));
});

test('Thalia Rodriguez is paid on the 20th for the 20th-to-19th cycle; everyone else keeps the calendar month',async()=>{
  const {payrollCycleForWorker,payrollPeriodRange,payrollPeriodForWorker}=await import('../lib/tiktime-payroll.ts');
  assert.equal(payrollCycleForWorker('Thalia Rodriguez').startDay,20);
  assert.equal(payrollCycleForWorker('THALÍA RODRÍGUEZ').startDay,20);
  assert.equal(payrollCycleForWorker('Royce Kevin Ramirez Cruz').startDay,27);
  for(const name of ['Anghi Pérez','Royce','Thalia']) assert.equal(payrollCycleForWorker(name).startDay,1);
  assert.deepEqual(payrollPeriodRange('2026-12',27),{from:'2026-11-27',to:'2026-12-26'});
  assert.deepEqual(payrollPeriodRange('2027-01',27),{from:'2026-12-27',to:'2027-01-26'});
  assert.deepEqual(payrollPeriodRange('2027-03',27),{from:'2027-02-27',to:'2027-03-26'});
  assert.deepEqual(payrollPeriodRange('2026-12',20),{from:'2026-11-20',to:'2026-12-19'});
  assert.deepEqual(payrollPeriodRange('2027-01',20),{from:'2026-12-20',to:'2027-01-19'});
  assert.deepEqual(payrollPeriodRange('2026-11',1),{from:'2026-11-01',to:'2026-11-30'});
  assert.deepEqual(payrollPeriodForWorker('2026-12','Thalia Rodriguez').from,'2026-11-20');
  assert.deepEqual(payrollPeriodForWorker('2026-12','Anghi Pérez').from,'2026-12-01');
  for(const day of [0,29,1.5]) assert.throws(()=>payrollPeriodRange('2026-12',day));
});
