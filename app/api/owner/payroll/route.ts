import {payrollRates, savePayrollRate} from '../../../../db/payroll';
import {ownerRequest} from '../../../../lib/owner-request';
import {checkMutationRequest, readJsonBody, RequestBodyError} from '../../../../lib/request-security';
import {paymentForSeconds, payrollMonthRange} from '../../../../lib/tiktime-payroll';
import {fetchTikTimePayroll, TikTimeConfigurationError} from '../../../../lib/tiktime-payroll-server';

const headers = {'Cache-Control': 'private, no-store', Vary: 'Cookie'};
const reply = (body: unknown, status = 200) => Response.json(body, {status, headers});
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function workerRef(workerId: number) { return `${process.env.TIKTIME_COMPANY_CODE?.trim() || 'main'}:${workerId}`; }

export async function GET(request: Request) {
  if (!await ownerRequest(request)) return reply({error: 'Acceso exclusivo del propietario.'}, 403);
  const month = new URL(request.url).searchParams.get('month') || '';
  try { payrollMonthRange(month); }
  catch (cause) { return reply({error: (cause as Error).message}, 400); }
  try {
    const [report, savedRates] = await Promise.all([fetchTikTimePayroll(month), payrollRates()]);
    const rates = new Map(savedRates.map(rate => [rate.worker_ref, Number(rate.hourly_rate_cents)]));
    const rows = report.summaries.map(summary => {
      const hourlyRateCents = rates.get(workerRef(summary.workerId)) ?? 0;
      return {...summary, hourlyRateCents, paymentCents: paymentForSeconds(summary.totalEffectiveSeconds, hourlyRateCents)};
    });
    return reply({...report, rows, totalPaymentCents: rows.reduce((sum, row) => sum + row.paymentCents, 0)});
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'No se pudo sincronizar con TikTime.';
    return reply({error: message, configurationRequired: cause instanceof TikTimeConfigurationError}, cause instanceof TikTimeConfigurationError ? 503 : 502);
  }
}

export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return reply({error: 'Acceso exclusivo del propietario.'}, 403);
  let input: Record<string, unknown>;
  try { input = await readJsonBody(request) as Record<string, unknown>; }
  catch (cause) { return reply({error: 'No se pudo leer la tarifa.'}, cause instanceof RequestBodyError ? 413 : 400); }
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const workerId = input.workerId, hourlyRateCents = input.hourlyRateCents;
  if (!Number.isSafeInteger(workerId) || Number(workerId) <= 0 || (email !== '' && (!emailPattern.test(email) || email.length > 254)) || !Number.isSafeInteger(hourlyRateCents) || Number(hourlyRateCents) < 0 || Number(hourlyRateCents) > 10000000) return reply({error: 'Indica un trabajador de TikTime y una tarifa por hora válida.'}, 400);
  try { return reply({rate: await savePayrollRate(workerRef(Number(workerId)), email, Number(hourlyRateCents))}); }
  catch { return reply({error: 'No se pudo guardar la tarifa. Comprueba que la migración de base de datos esté aplicada.'}, 503); }
}
