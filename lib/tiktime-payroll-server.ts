import 'server-only';
import {parseTikTimePayrollReport, payrollPeriodRange} from './tiktime-payroll';

export class TikTimeConfigurationError extends Error {}

/** Horas de TikTime del periodo pagado en `month`; `cycleStartDay` 1 = mes calendario, 20 = del 20 al 19. */
export async function fetchTikTimePayroll(month: string, cycleStartDay = 1) {
  const {from, to} = payrollPeriodRange(month, cycleStartDay);
  const base = process.env.TIKTIME_API_URL?.trim(), secret = process.env.TIKTIME_RAHY_SECRET?.trim();
  if (!base || !secret) throw new TikTimeConfigurationError('Configura la conexión segura con TikTime para consultar las horas.');
  let url: URL;
  try { url = new URL('/api/integrations/rahy/payroll', base); }
  catch { throw new TikTimeConfigurationError('La dirección configurada de TikTime no es válida.'); }
  url.searchParams.set('from', from); url.searchParams.set('to', to);
  const company = process.env.TIKTIME_COMPANY_CODE?.trim();
  if (company) url.searchParams.set('empresa', company);
  let response: Response;
  try { response = await fetch(url, {headers: {Authorization: `Bearer ${secret}`}, cache: 'no-store', signal: AbortSignal.timeout(15000)}); }
  catch { throw new Error('No se pudo conectar con TikTime. Comprueba que el servicio esté disponible.'); }
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'TikTime rechazó la conexión. Revisa el secreto compartido.' : 'TikTime no pudo generar el reporte solicitado.');
  try { return parseTikTimePayrollReport(await response.json()); }
  catch (cause) { throw cause instanceof Error ? cause : new Error('TikTime devolvió un reporte no válido.'); }
}
