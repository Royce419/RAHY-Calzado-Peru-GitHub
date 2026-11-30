export type TikTimePayrollSummary = {
  workerId: number;
  workerName: string;
  email: string;
  daysWorked: number;
  completedDays: number;
  incompleteDays: number;
  totalEffectiveSeconds: number;
  totalBreakSeconds: number;
  totalDeficitSeconds: number;
  totalExtraSeconds: number;
};

export type TikTimePayrollDay = {
  workerId: number; workerName: string; workDate: string; startedAt: string; endedAt: string | null;
  effectiveSeconds: number; breakSeconds: number; deficitSeconds: number; extraSeconds: number;
  status: string; statusLabel: string;
};

export type TikTimePayrollReport = {from: string; to: string; generatedAt: string; summaries: TikTimePayrollSummary[]; days: TikTimePayrollDay[]};

export function payrollMonthRange(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error('Selecciona un mes válido.');
  const year = Number(match[1]), monthIndex = Number(match[2]);
  if (year < 2020 || year > 2100 || monthIndex < 1 || monthIndex > 12) throw new Error('Selecciona un mes válido.');
  const lastDay = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  return {from: `${match[1]}-${match[2]}-01`, to: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, '0')}`};
}

export function currentLimaMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Lima', year: 'numeric', month: '2-digit'}).formatToParts(now);
  const year = parts.find(part => part.type === 'year')?.value, month = parts.find(part => part.type === 'month')?.value;
  if (!year || !month) throw new Error('No se pudo determinar el mes actual.');
  return `${year}-${month}`;
}

export function currentLimaDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(value => value.type === type)?.value;
  const year = part('year'), month = part('month'), day = part('day');
  if (!year || !month || !day) throw new Error('No se pudo determinar la fecha actual.');
  return `${year}-${month}-${day}`;
}

export type PayrollSchedule = {custom: boolean; weeklyMinutes: number; label: string; minutesByDay: Readonly<Record<number, number>>};
const DEFAULT_PAYROLL_SCHEDULE: PayrollSchedule = {custom:false,weeklyMinutes:1800,label:'Lunes a sábado · 5 h diarias',minutesByDay:{0:0,1:300,2:300,3:300,4:300,5:300,6:300}};
const ROYCE_KEVIN_SCHEDULE: PayrollSchedule = {custom:true,weeklyMinutes:1800,label:'Miércoles 10 h · jueves a domingo 5 h',minutesByDay:{0:300,1:0,2:0,3:600,4:300,5:300,6:300}};

function normalizedWorkerName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/).filter(Boolean);
}

/**
 * Ciclo de pago. startDay 1 = mes calendario. startDay 20 = del 20 del mes anterior al 19 del mes de pago
 * (el pago del 20 de diciembre cubre del 20 de noviembre al 19 de diciembre); startDay 27 = del 27 al 26.
 * El mes elegido en la planilla siempre es el mes en que se paga.
 */
export type PayrollCycle = {startDay: number; label: string};
const CALENDAR_PAYROLL_CYCLE: PayrollCycle = {startDay: 1, label: 'Mes calendario'};
const TWENTIETH_PAYROLL_CYCLE: PayrollCycle = {startDay: 20, label: 'Del 20 al 19 · pago el día 20'};
const TWENTY_SEVENTH_PAYROLL_CYCLE: PayrollCycle = {startDay: 27, label: 'Del 27 al 26 · pago el día 27'};
/** Días de inicio de ciclo en uso; la API consulta TikTime una vez por cada uno. */
export const PAYROLL_CYCLE_START_DAYS = [CALENDAR_PAYROLL_CYCLE.startDay, TWENTIETH_PAYROLL_CYCLE.startDay, TWENTY_SEVENTH_PAYROLL_CYCLE.startDay] as const;

/** Thalia Rodriguez cobra el día 20 y Royce Kevin el 27. El resto del equipo mantiene el mes calendario. */
export function payrollCycleForWorker(workerName: string): PayrollCycle {
  const names = normalizedWorkerName(workerName);
  if (names.includes('thalia') && names.includes('rodriguez')) return TWENTIETH_PAYROLL_CYCLE;
  if (names.includes('royce') && names.includes('kevin')) return TWENTY_SEVENTH_PAYROLL_CYCLE;
  return CALENDAR_PAYROLL_CYCLE;
}

/** Periodo que se paga en `month` para un ciclo que empieza el día `startDay`. */
export function payrollPeriodRange(month: string, startDay = 1) {
  const calendar = payrollMonthRange(month);
  if (startDay === 1) return calendar;
  if (!Number.isSafeInteger(startDay) || startDay < 2 || startDay > 28) throw new Error('El ciclo de pago no es válido.');
  const [year, monthIndex] = month.split('-').map(Number);
  const previous = new Date(Date.UTC(year, monthIndex - 2, 1));
  const day = (value: number) => String(value).padStart(2, '0');
  return {
    from: `${previous.getUTCFullYear()}-${day(previous.getUTCMonth() + 1)}-${day(startDay)}`,
    to: `${month}-${day(startDay - 1)}`,
  };
}

export function payrollPeriodForWorker(month: string, workerName: string) {
  const cycle = payrollCycleForWorker(workerName);
  return {...payrollPeriodRange(month, cycle.startDay), cycle};
}

/** Royce Kevin has an individual 30-hour schedule. Every other worker keeps the existing schedule. */
export function payrollScheduleForWorker(workerName: string): PayrollSchedule {
  const names = normalizedWorkerName(workerName);
  return names.includes('royce') && names.includes('kevin') ? ROYCE_KEVIN_SCHEDULE : DEFAULT_PAYROLL_SCHEDULE;
}

export function scheduledPayrollMinutes(workerName: string, workDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) return 0;
  return payrollScheduleForWorker(workerName).minutesByDay[new Date(`${workDate}T00:00:00Z`).getUTCDay()] || 0;
}

/** Monday through Saturday, capped at today in Lima. Sundays are not absences. */
export function expectedPayrollDates(from: string, to: string, now = new Date()) {
  return expectedPayrollDatesForWorker(from, to, '', now);
}

export function expectedPayrollDatesForWorker(from: string, to: string, workerName: string, now = new Date()) {
  const today = currentLimaDate(now), last = to < today ? to : today;
  if (last < from) return [];
  const result: string[] = [];
  for (let cursor = Date.parse(`${from}T00:00:00Z`); cursor <= Date.parse(`${last}T00:00:00Z`); cursor += 86400000) {
    const date = new Date(cursor);
    const workDate = date.toISOString().slice(0, 10);
    if (scheduledPayrollMinutes(workerName, workDate) > 0) result.push(workDate);
  }
  return result;
}

function nonNegativeInteger(value: unknown, field: string) {
  if (!Number.isSafeInteger(value) || Number(value) < 0) throw new Error(`TikTime devolvió un valor inválido en ${field}.`);
  return Number(value);
}

export function parseTikTimePayrollReport(value: unknown): TikTimePayrollReport {
  const report = value as Record<string, unknown>;
  if (!report || typeof report !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(report.from)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(report.to)) || !Number.isFinite(Date.parse(String(report.generatedAt))) || !Array.isArray(report.summaries) || report.summaries.length > 500 || !Array.isArray(report.days) || report.days.length > 20000) throw new Error('TikTime devolvió un reporte no válido.');
  const summaries = report.summaries.map((entry, index) => {
    const row = entry as Record<string, unknown>;
    if (!row || typeof row !== 'object' || !Number.isSafeInteger(row.workerId) || Number(row.workerId) <= 0 || typeof row.workerName !== 'string' || !row.workerName.trim() || row.workerName.length > 200 || typeof row.email !== 'string' || row.email.length > 254) throw new Error(`TikTime devolvió un trabajador inválido en la fila ${index + 1}.`);
    const email = row.email.trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`TikTime devolvió un correo inválido en la fila ${index + 1}.`);
    return {
      workerId: Number(row.workerId), workerName: row.workerName.trim(), email,
      daysWorked: nonNegativeInteger(row.daysWorked, 'días trabajados'), completedDays: nonNegativeInteger(row.completedDays, 'días completos'), incompleteDays: nonNegativeInteger(row.incompleteDays, 'días incompletos'),
      totalEffectiveSeconds: nonNegativeInteger(row.totalEffectiveSeconds, 'horas efectivas'), totalBreakSeconds: nonNegativeInteger(row.totalBreakSeconds, 'refrigerios'), totalDeficitSeconds: nonNegativeInteger(row.totalDeficitSeconds, 'déficit'), totalExtraSeconds: nonNegativeInteger(row.totalExtraSeconds, 'horas extra'),
    };
  });
  const days = report.days.map((entry, index) => {
    const row = entry as Record<string, unknown>;
    const startedAt = typeof row?.startedAt === 'string' && Number.isFinite(Date.parse(row.startedAt)) ? new Date(row.startedAt).toISOString() : '';
    const endedAt = row?.endedAt == null ? null : typeof row.endedAt === 'string' && Number.isFinite(Date.parse(row.endedAt)) ? new Date(row.endedAt).toISOString() : '';
    if (!row || typeof row !== 'object' || !Number.isSafeInteger(row.workerId) || Number(row.workerId) <= 0 || typeof row.workerName !== 'string' || !row.workerName.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(String(row.workDate)) || !startedAt || endedAt === '' || typeof row.status !== 'string' || row.status.length > 80 || typeof row.statusLabel !== 'string' || row.statusLabel.length > 120) throw new Error(`TikTime devolvió un día inválido en la fila ${index + 1}.`);
    return {workerId: Number(row.workerId), workerName: row.workerName.trim(), workDate: String(row.workDate), startedAt, endedAt, effectiveSeconds: nonNegativeInteger(row.effectiveSeconds, 'horas efectivas diarias'), breakSeconds: nonNegativeInteger(row.breakSeconds, 'refrigerio diario'), deficitSeconds: nonNegativeInteger(row.deficitSeconds, 'déficit diario'), extraSeconds: nonNegativeInteger(row.extraSeconds, 'horas extra diarias'), status: row.status, statusLabel: row.statusLabel};
  });
  return {from: String(report.from), to: String(report.to), generatedAt: new Date(String(report.generatedAt)).toISOString(), summaries, days};
}

export function paymentForSeconds(totalEffectiveSeconds: number, hourlyRateCents: number) {
  if (!Number.isSafeInteger(totalEffectiveSeconds) || totalEffectiveSeconds < 0 || !Number.isSafeInteger(hourlyRateCents) || hourlyRateCents < 0) throw new Error('No se puede calcular el pago con esos valores.');
  return Math.round(totalEffectiveSeconds * hourlyRateCents / 3600);
}
