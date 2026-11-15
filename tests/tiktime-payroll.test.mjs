import test from 'node:test';
import assert from 'node:assert/strict';
import {currentLimaMonth, parseTikTimePayrollReport, paymentForSeconds, payrollMonthRange} from '../lib/tiktime-payroll.ts';

test('monthly TikTime range includes the exact calendar month',()=>{
  assert.deepEqual(payrollMonthRange('2026-02'),{from:'2026-02-01',to:'2026-02-28'});
  assert.deepEqual(payrollMonthRange('2028-02'),{from:'2028-02-01',to:'2028-02-29'});
  assert.equal(currentLimaMonth(new Date('2026-12-01T02:00:00Z')),'2026-11');
  for(const month of ['','2026-00','2026-13','19-01']) assert.throws(()=>payrollMonthRange(month));
});

test('payment uses effective seconds and rounds once to the nearest cent',()=>{
  assert.equal(paymentForSeconds(3600,1250),1250);
  assert.equal(paymentForSeconds(5400,1250),1875);
  assert.equal(paymentForSeconds(1,1000),0);
  assert.throws(()=>paymentForSeconds(-1,1000));
});

test('TikTime payroll responses are normalized and reject unsafe values',()=>{
  const report=parseTikTimePayrollReport({from:'2026-10-01',to:'2026-10-31',generatedAt:'2026-11-01T00:00:00Z',summaries:[{workerId:2,workerName:' Ana ',email:'ANA@EXAMPLE.COM',daysWorked:20,completedDays:19,incompleteDays:1,totalEffectiveSeconds:360000,totalBreakSeconds:36000,totalDeficitSeconds:1800,totalExtraSeconds:7200}]});
  assert.equal(report.summaries[0].email,'ana@example.com');
  assert.equal(report.summaries[0].workerName,'Ana');
  assert.throws(()=>parseTikTimePayrollReport({...report,summaries:[{...report.summaries[0],totalEffectiveSeconds:-1}]}));
});
