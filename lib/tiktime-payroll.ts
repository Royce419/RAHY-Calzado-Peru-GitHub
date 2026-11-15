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

export type TikTimePayrollReport = {from: string; to: string; generatedAt: string; summaries: TikTimePayrollSummary[]};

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

function nonNegativeInteger(value: unknown, field: string) {
  if (!Number.isSafeInteger(value) || Number(value) < 0) throw new Error(`TikTime devolvió un valor inválido en ${field}.`);
  return Number(value);
}

export function parseTikTimePayrollReport(value: unknown): TikTimePayrollReport {
  const report = value as Record<string, unknown>;
  if (!report || typeof report !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(report.from)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(report.to)) || !Number.isFinite(Date.parse(String(report.generatedAt))) || !Array.isArray(report.summaries) || report.summaries.length > 500) throw new Error('TikTime devolvió un reporte no válido.');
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
  return {from: String(report.from), to: String(report.to), generatedAt: new Date(String(report.generatedAt)).toISOString(), summaries};
}

export function paymentForSeconds(totalEffectiveSeconds: number, hourlyRateCents: number) {
  if (!Number.isSafeInteger(totalEffectiveSeconds) || totalEffectiveSeconds < 0 || !Number.isSafeInteger(hourlyRateCents) || hourlyRateCents < 0) throw new Error('No se puede calcular el pago con esos valores.');
  return Math.round(totalEffectiveSeconds * hourlyRateCents / 3600);
}
