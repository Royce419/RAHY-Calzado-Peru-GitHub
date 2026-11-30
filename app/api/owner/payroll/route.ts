import {payrollActivities, payrollActorExists, payrollAdjustments, payrollDeductions, payrollRates, savePayrollAdjustment, savePayrollDeduction, savePayrollSalary} from '../../../../db/payroll';
import {ownerRequest} from '../../../../lib/owner-request';
import {checkMutationRequest, readJsonBody, RequestBodyError} from '../../../../lib/request-security';
import {currentLimaDate, expectedPayrollDates, expectedPayrollDatesForWorker, PAYROLL_CYCLE_START_DAYS, payrollMonthRange, payrollPeriodForWorker, payrollPeriodRange, payrollScheduleForWorker, scheduledPayrollMinutes} from '../../../../lib/tiktime-payroll';
import {fetchTikTimePayroll, TikTimeConfigurationError} from '../../../../lib/tiktime-payroll-server';

const headers = {'Cache-Control': 'private, no-store', Vary: 'Cookie'};
const reply = (body: unknown, status = 200) => Response.json(body, {status, headers});
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function workerRef(workerId: number) { return `${process.env.TIKTIME_COMPANY_CODE?.trim() || 'main'}:${workerId}`; }
function databaseDate(value: Date | string) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const match = /^\d{4}-\d{2}-\d{2}/.exec(String(value));
  if (!match) throw new Error('La corrección manual contiene una fecha inválida.');
  return match[0];
}
function databaseInstant(value: Date | string) {
  const instant = new Date(value).toISOString();
  if (!Number.isFinite(Date.parse(instant))) throw new Error('La corrección manual contiene una hora inválida.');
  return instant;
}
function activityActorRef(actor: unknown) {
  if (!actor || typeof actor !== 'object') return '';
  const value = actor as Record<string, unknown>;
  if (value.role === 'owner') return 'owner';
  return typeof value.id === 'string' && /^[0-9a-f-]{36}$/i.test(value.id) ? `staff:${value.id}` : '';
}

export async function GET(request: Request) {
  if (!await ownerRequest(request)) return reply({error: 'Acceso exclusivo del propietario.'}, 403);
  const month = new URL(request.url).searchParams.get('month') || '';
  try { payrollMonthRange(month); }
  catch (cause) { return reply({error: (cause as Error).message}, 400); }
  try {
    // Una consulta a TikTime por ciclo de pago: cada trabajador usa solo el reporte de su propio periodo.
    const periods = PAYROLL_CYCLE_START_DAYS.map(startDay => ({startDay, ...payrollPeriodRange(month, startDay)}));
    const unionFrom = periods.reduce((min, period) => period.from < min ? period.from : min, periods[0].from);
    const unionTo = periods.reduce((max, period) => period.to > max ? period.to : max, periods[0].to);
    const [fetchedReports, savedRates, adjustments, recordedActivities, savedDeductions] = await Promise.all([
      Promise.all(PAYROLL_CYCLE_START_DAYS.map(async startDay => [startDay, await fetchTikTimePayroll(month, startDay)] as const)),
      payrollRates(), payrollAdjustments(unionFrom, unionTo), payrollActivities(unionFrom, unionTo), payrollDeductions(month)]);
    const reports = new Map(fetchedReports);
    const report = reports.get(1) ?? fetchedReports[0][1];
    const salaries = new Map(savedRates.map(rate => [rate.worker_ref, Number(rate.monthly_salary_cents)]));
    const actorRefs = new Map(savedRates.map(rate => [rate.worker_ref, rate.rahy_actor_ref || '']));
    const deductions = new Map(savedDeductions.map(deduction => [deduction.worker_ref, deduction]));
    const workers = new Map<number, string>();
    for (const [, cycleReport] of fetchedReports) for (const summary of cycleReport.summaries) if (!workers.has(summary.workerId)) workers.set(summary.workerId, summary.workerName);
    const results = [...workers].map(([workerId, baseName]) => {
      const period = payrollPeriodForWorker(month, baseName), cycleReport = reports.get(period.cycle.startDay) ?? report;
      const summary = cycleReport.summaries.find(entry => entry.workerId === workerId)
        ?? {workerId, workerName: baseName, email: report.summaries.find(entry => entry.workerId === workerId)?.email || '', daysWorked: 0, completedDays: 0, incompleteDays: 0, totalEffectiveSeconds: 0, totalBreakSeconds: 0, totalDeficitSeconds: 0, totalExtraSeconds: 0};
      const workerName = summary.workerName, ref = workerRef(workerId), schedule = payrollScheduleForWorker(workerName);
      const inPeriod = (date: string) => date >= period.from && date <= period.to;
      const actual = cycleReport.days.filter(day => day.workerId === workerId && inPeriod(day.workDate)).map(day => {
        const scheduledMinutes = scheduledPayrollMinutes(workerName, day.workDate);
        if (!schedule.custom) return {...day, workerName, scheduledMinutes};
        const scheduledSeconds = scheduledMinutes * 60;
        return {...day, workerName, scheduledMinutes, deficitSeconds: Math.max(0, scheduledSeconds - day.effectiveSeconds), extraSeconds: Math.max(0, day.effectiveSeconds - scheduledSeconds)};
      });
      const actualDates = new Set(actual.map(day => day.workDate));
      const manual = adjustments.filter(adjustment => adjustment.worker_ref === ref).flatMap(adjustment => {
        const workDate = databaseDate(adjustment.work_date);
        if (!inPeriod(workDate) || actualDates.has(workDate)) return [];
        const startedAt = databaseInstant(adjustment.started_at), endedAt = databaseInstant(adjustment.ended_at);
        const breakSeconds = Number(adjustment.break_seconds), effectiveSeconds = Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000) - breakSeconds);
        const scheduledMinutes = scheduledPayrollMinutes(workerName, workDate), scheduledSeconds = scheduledMinutes * 60;
        return [{workerId, workerName, workDate, startedAt, endedAt, effectiveSeconds, breakSeconds, scheduledMinutes,
          deficitSeconds: schedule.custom ? Math.max(0, scheduledSeconds - effectiveSeconds) : 0,
          extraSeconds: schedule.custom ? Math.max(0, effectiveSeconds - scheduledSeconds) : 0,
          status: 'AsistenciaManual', statusLabel: 'Asistencia manual', manual: true, note: adjustment.note, updatedAt: databaseInstant(adjustment.updated_at)}];
      });
      const expectedDates = expectedPayrollDatesForWorker(period.from, period.to, workerName);
      const workedDates = new Set([...actual, ...manual].map(day => day.workDate));
      const missingDates = expectedDates.filter(date => !workedDates.has(date));
      const notWorkedDays = missingDates.length, savedDeduction = deductions.get(ref);
      const monthlySalaryCents = salaries.get(ref) ?? 0;
      const totalDeficitSeconds = schedule.custom ? [...actual, ...manual].reduce((sum, day) => sum + day.deficitSeconds, 0) : summary.totalDeficitSeconds;
      const totalExtraSeconds = schedule.custom ? [...actual, ...manual].reduce((sum, day) => sum + day.extraSeconds, 0) : summary.totalExtraSeconds;
      const deductionDays = savedDeduction?.absent_days ?? notWorkedDays, deductionMinutes = savedDeduction?.absent_minutes ?? Math.round(totalDeficitSeconds / 60);
      const workdayMinutes = savedDeduction?.workday_minutes ?? (schedule.custom ? Math.round(schedule.weeklyMinutes / 5) : 300);
      const deductionCents = Math.min(monthlySalaryCents, Math.round(monthlySalaryCents * (deductionDays + deductionMinutes / workdayMinutes) / 30));
      const row = {...summary, daysWorked: summary.daysWorked + manual.length, completedDays: summary.completedDays + manual.length,
        totalEffectiveSeconds: summary.totalEffectiveSeconds + manual.reduce((sum, day) => sum + day.effectiveSeconds, 0),
        totalBreakSeconds: summary.totalBreakSeconds + manual.reduce((sum, day) => sum + day.breakSeconds, 0),
        totalDeficitSeconds, totalExtraSeconds, customSchedule: schedule.custom, weeklyScheduledMinutes: schedule.weeklyMinutes, scheduleLabel: schedule.label, expectedWorkDays: expectedDates.length,
        periodFrom: period.from, periodTo: period.to, payCycleStartDay: period.cycle.startDay, payCycleLabel: period.cycle.label,
        notWorkedDays, monthlySalaryCents, paymentCents: monthlySalaryCents, rahyActorRef: actorRefs.get(ref) || '',
        deductionDays, deductionMinutes, workdayMinutes, deductionCents, netPaymentCents: monthlySalaryCents - deductionCents, deductionSaved: Boolean(savedDeduction), deductionNote: savedDeduction?.note || ''};
      const missing = missingDates.map(workDate => ({workerId, workerName, workDate, startedAt: null, endedAt: null, effectiveSeconds: 0, breakSeconds: 0, scheduledMinutes: scheduledPayrollMinutes(workerName, workDate), deficitSeconds: 0, extraSeconds: 0, status: 'SinRegistro', statusLabel: 'Sin registro', manual: false, note: '', updatedAt: null}));
      const days = [...actual.map(day => ({...day, manual: false, note: '', updatedAt: null})), ...manual, ...missing];
      return {row, days, period};
    });
    const rows = results.map(result => result.row);
    const days = results.flatMap(result => result.days).sort((a, b) => b.workDate.localeCompare(a.workDate) || a.workerName.localeCompare(b.workerName, 'es'));
    const workersByActor = new Map(results.filter(result => result.row.rahyActorRef).map(result => [result.row.rahyActorRef, result]));
    const activities = recordedActivities.flatMap(activity => {
      const worker = workersByActor.get(activityActorRef(activity.actor));
      if (!worker) return [];
      const at = databaseInstant(activity.at), date = currentLimaDate(new Date(at));
      if (date < worker.period.from || date > worker.period.to) return [];
      return [{workerId: worker.row.workerId, workerName: worker.row.workerName, at, category: activity.category, action: activity.action, reference: activity.reference}];
    });
    return reply({...report, rows, days, activities, expectedWorkDays: expectedPayrollDates(report.from, report.to).length,
      totalPaymentCents: rows.reduce((sum, row) => sum + row.paymentCents, 0), totalDeductionCents: rows.reduce((sum, row) => sum + row.deductionCents, 0), totalNetCents: rows.reduce((sum, row) => sum + row.netPaymentCents, 0)});
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo sincronizar con TikTime.';
    return reply({error: message, configurationRequired: cause instanceof TikTimeConfigurationError}, cause instanceof TikTimeConfigurationError ? 503 : 502);
  }
}

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return reply({error: 'Acceso exclusivo del propietario.'}, 403);
  let input: Record<string, unknown>;
  try { input = await readJsonBody(request) as Record<string, unknown>; }
  catch (cause) { return reply({error: 'No se pudo leer el descuento.'}, cause instanceof RequestBodyError ? 413 : 400); }
  const workerId = input.workerId, month = typeof input.month === 'string' ? input.month : '', absentDays = input.absentDays, absentMinutes = input.absentMinutes, workdayMinutes = input.workdayMinutes;
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  try { payrollMonthRange(month); } catch (cause) { return reply({error: (cause as Error).message}, 400); }
  if (!Number.isSafeInteger(workerId) || Number(workerId) <= 0 || !Number.isSafeInteger(absentDays) || Number(absentDays) < 0 || Number(absentDays) > 31 || !Number.isSafeInteger(absentMinutes) || Number(absentMinutes) < 0 || Number(absentMinutes) > 44640 || !Number.isSafeInteger(workdayMinutes) || Number(workdayMinutes) < 60 || Number(workdayMinutes) > 1440 || note.length > 300) return reply({error: 'Indica días, tiempo faltante y jornada diaria válidos.'}, 400);
  try {
    const report = await fetchTikTimePayroll(month);
    if (!report.summaries.some(summary => summary.workerId === Number(workerId))) return reply({error: 'El trabajador ya no está disponible en TikTime.'}, 404);
    return reply({deduction: await savePayrollDeduction(workerRef(Number(workerId)), month, Number(absentDays), Number(absentMinutes), Number(workdayMinutes), note)});
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo guardar el descuento.';
    return reply({error: message}, cause instanceof TikTimeConfigurationError ? 503 : 502);
  }
}

export async function PUT(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return reply({error: 'Acceso exclusivo del propietario.'}, 403);
  let input: Record<string, unknown>;
  try { input = await readJsonBody(request) as Record<string, unknown>; }
  catch (cause) { return reply({error: 'No se pudo leer la asistencia.'}, cause instanceof RequestBodyError ? 413 : 400); }
  const workerId = input.workerId, workDate = typeof input.workDate === 'string' ? input.workDate : '';
  const startTime = typeof input.startTime === 'string' ? input.startTime : '', endTime = typeof input.endTime === 'string' ? input.endTime : '';
  const breakMinutes = input.breakMinutes, note = typeof input.note === 'string' ? input.note.trim() : '';
  if (!Number.isSafeInteger(workerId) || Number(workerId) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(workDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || !Number.isSafeInteger(breakMinutes) || Number(breakMinutes) < 0 || Number(breakMinutes) > 1440 || !note || note.length > 300) return reply({error: 'Completa la fecha, las horas, el refrigerio y una observación válida.'}, 400);
  let range: {from: string; to: string};
  try { range = payrollMonthRange(workDate.slice(0, 7)); }
  catch (cause) { return reply({error: (cause as Error).message}, 400); }
  const startedAt = new Date(`${workDate}T${startTime}:00-05:00`), endedAt = new Date(`${workDate}T${endTime}:00-05:00`);
  const durationSeconds = Math.round((endedAt.getTime() - startedAt.getTime()) / 1000), breakSeconds = Number(breakMinutes) * 60;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > 18 * 3600 || breakSeconds >= durationSeconds) return reply({error: 'La salida debe ser posterior a la entrada, la jornada no puede superar 18 horas y el refrigerio debe ser menor que la jornada.'}, 400);
  try {
    const report = await fetchTikTimePayroll(workDate.slice(0, 7));
    const worker = report.summaries.find(summary => summary.workerId === Number(workerId));
    if (!worker) return reply({error: 'El trabajador ya no está disponible en TikTime.'}, 404);
    if (!expectedPayrollDatesForWorker(range.from, range.to, worker.workerName).includes(workDate)) return reply({error: 'La fecha no corresponde al horario laboral configurado para este trabajador o todavía no ha transcurrido.'}, 400);
    if (report.days.some(day => day.workerId === Number(workerId) && day.workDate === workDate)) return reply({error: 'TikTime ya tiene una jornada para ese día; no se reemplazó el registro original.'}, 409);
    const adjustment = await savePayrollAdjustment(workerRef(Number(workerId)), workDate, startedAt.toISOString(), endedAt.toISOString(), breakSeconds, note);
    return reply({adjustment});
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo guardar la asistencia manual.';
    return reply({error: message}, cause instanceof TikTimeConfigurationError ? 503 : 502);
  }
}

export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return reply({error: 'Acceso exclusivo del propietario.'}, 403);
  let input: Record<string, unknown>;
  try { input = await readJsonBody(request) as Record<string, unknown>; }
  catch (cause) { return reply({error: 'No se pudo leer la tarifa.'}, cause instanceof RequestBodyError ? 413 : 400); }
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const workerId = input.workerId, monthlySalaryCents = input.monthlySalaryCents, rahyActorRef = typeof input.rahyActorRef === 'string' ? input.rahyActorRef : '';
  if (!Number.isSafeInteger(workerId) || Number(workerId) <= 0 || (email !== '' && (!emailPattern.test(email) || email.length > 254)) || !Number.isSafeInteger(monthlySalaryCents) || Number(monthlySalaryCents) < 0 || Number(monthlySalaryCents) > 100000000 || !/^(|owner|staff:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(rahyActorRef)) return reply({error: 'Indica un trabajador, un sueldo y una cuenta RAHY válidos.'}, 400);
  try {
    if (!await payrollActorExists(rahyActorRef)) return reply({error: 'La cuenta RAHY seleccionada ya no existe.'}, 404);
    return reply({rate: await savePayrollSalary(workerRef(Number(workerId)), email, Number(monthlySalaryCents), rahyActorRef)});
  } catch (cause) {
    if ((cause as {code?: string}).code === '23505') return reply({error: 'Esa cuenta RAHY ya está vinculada a otro trabajador de TikTime.'}, 409);
    return reply({error: 'No se pudo guardar el sueldo y el vínculo. Comprueba que la migración de base de datos esté aplicada.'}, 503);
  }
}
