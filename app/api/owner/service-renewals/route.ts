import {getDb} from "../../../../db";
import {ensureServiceRenewals} from "../../../../db/service-renewals";
import {ownerRequest} from "../../../../lib/owner-request";
import {checkMutationRequest, readJsonBody, RequestBodyError} from "../../../../lib/request-security";
import {advanceRenewalDate, limaDate, parseServicePayment, parseServiceRenewal, ServiceRenewalValidationError, validRenewalDate} from "../../../../lib/service-renewals";

const headers = {"Cache-Control": "private, no-store", Vary: "Cookie"};
const reply = (body: unknown, status = 200) => Response.json(body, {status, headers});
const validId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const databaseDate = (value: unknown) => value && typeof value === "object" && "toISOString" in value && typeof value.toISOString === "function" ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);

async function rows() {
  const sql = getDb();
  const month = limaDate().slice(0, 7), start = `${month}-01`;
  const next = new Date(`${start}T00:00:00Z`); next.setUTCMonth(next.getUTCMonth() + 1);
  const [renewals, payments, monthly] = await Promise.all([
    sql`SELECT id,provider,category,next_charge_date,cycle,amount_cents,currency,notice_days,status,notes,updated_at
      FROM rahy_service_renewals ORDER BY status='cancelled',next_charge_date NULLS LAST,provider`,
    sql`SELECT id,service_id,provider,category,charge_date,paid_on,amount_cents,currency,reference,created_at,updated_at
      FROM rahy_service_payments ORDER BY paid_on DESC,created_at DESC LIMIT 36`,
    sql`SELECT currency,SUM(amount_cents) AS total_cents FROM rahy_service_payments
      WHERE paid_on>=${start}::date AND paid_on<${next.toISOString().slice(0,10)}::date GROUP BY currency`
  ]);
  const totals = {USD:0,PEN:0};
  for (const row of monthly as Array<{currency:"USD"|"PEN";total_cents:number|string}>) totals[row.currency] = Number(row.total_cents);
  return {renewals, payments, totals, totalsMonth: month};
}

async function snapshot(message?: string) {
  return {...await rows(), updatedAt: new Date().toISOString(), ...(message ? {message} : {})};
}

export async function GET(request: Request) {
  if (!await ownerRequest(request)) return reply({error: "Acceso exclusivo del propietario."}, 403);
  try { await ensureServiceRenewals(); return reply(await snapshot()); }
  catch { return reply({error: "No se pudo cargar el calendario de cobros. Comprueba que la migración esté aplicada."}, 503); }
}

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return reply({error: "Acceso exclusivo del propietario."}, 403);
  let input: Record<string, unknown>;
  try { input = await readJsonBody(request); }
  catch (cause) { return reply({error: "No se pudo leer el formulario."}, cause instanceof RequestBodyError ? 413 : 400); }
  try {
    await ensureServiceRenewals(); const sql = getDb();
    if (input.action === "delete") {
      if (!validId(input.id)) return reply({error: "Servicio no válido."}, 400);
      await sql`DELETE FROM rahy_service_renewals WHERE id=${input.id}`;
      return reply(await snapshot("Servicio retirado del calendario. Su historial de pagos se conserva."));
    }
    if (input.action === "recordPayment") {
      if (!validId(input.id)) return reply({error: "Servicio no válido."}, 400);
      const payment = parseServicePayment(input);
      const found = await sql`SELECT provider,category,next_charge_date,cycle,status FROM rahy_service_renewals WHERE id=${input.id} LIMIT 1` as Array<{provider:string;category:string;next_charge_date:string|null;cycle:"monthly"|"annual"|"once";status:"active"|"migrating"|"planned"|"cancelled"}>;
      if (!found.length || !found[0].next_charge_date) return reply({error: "Configura primero la fecha de cobro."}, 400);
      const chargeDate = databaseDate(found[0].next_charge_date);
      if (!validRenewalDate(input.chargeDate) || input.chargeDate !== chargeDate) return reply({error: "La fecha de cobro cambió. Actualiza la página antes de registrar el pago."}, 409);
      const next = advanceRenewalDate(chargeDate, found[0].cycle);
      const nextStatus = next ? found[0].status === "planned" ? "active" : found[0].status : "cancelled";
      const result = await sql.transaction([
        sql`INSERT INTO rahy_service_payments(id,service_id,provider,category,charge_date,paid_on,amount_cents,currency,reference)
          SELECT ${crypto.randomUUID()}::uuid,id,${found[0].provider},${found[0].category},${chargeDate}::date,${payment.paidOn}::date,${payment.amountCents},${payment.currency},${payment.reference}
          FROM rahy_service_renewals WHERE id=${input.id} AND next_charge_date=${chargeDate}::date RETURNING id`,
        sql`UPDATE rahy_service_renewals SET next_charge_date=${next}::date,status=${nextStatus},updated_at=NOW()
          WHERE id=${input.id} AND next_charge_date=${chargeDate}::date RETURNING id`
      ]);
      if (!result[0].length || !result[1].length) return reply({error: "La fecha de cobro cambió. Actualiza la página antes de registrar el pago."}, 409);
      return reply(await snapshot(next ? "Pago exacto guardado y próxima fecha calculada." : "Pago único exacto guardado."));
    }
    if (input.action === "updatePayment") {
      if (!validId(input.paymentId)) return reply({error: "Pago no válido."}, 400);
      const payment = parseServicePayment(input);
      const updated = await sql`UPDATE rahy_service_payments SET paid_on=${payment.paidOn}::date,amount_cents=${payment.amountCents},currency=${payment.currency},reference=${payment.reference},updated_at=NOW()
        WHERE id=${input.paymentId} RETURNING id`;
      if (!updated.length) return reply({error: "El pago ya no existe."}, 404);
      return reply(await snapshot("Pago corregido. Los totales confirmados ya usan el monto actualizado."));
    }
    if (input.action !== "save") return reply({error: "Acción no válida."}, 400);
    const value = parseServiceRenewal(input);
    const id = validId(input.id) ? input.id : crypto.randomUUID();
    await sql`INSERT INTO rahy_service_renewals(id,provider,category,next_charge_date,cycle,amount_cents,currency,notice_days,status,notes)
      VALUES(${id}::uuid,${value.provider},${value.category},${value.nextChargeDate}::date,${value.cycle},${value.amountCents}::integer,${value.currency},${value.noticeDays},${value.status},${value.notes})
      ON CONFLICT(id) DO UPDATE SET provider=EXCLUDED.provider,category=EXCLUDED.category,next_charge_date=EXCLUDED.next_charge_date,
      cycle=EXCLUDED.cycle,amount_cents=EXCLUDED.amount_cents,currency=EXCLUDED.currency,notice_days=EXCLUDED.notice_days,status=EXCLUDED.status,notes=EXCLUDED.notes,updated_at=NOW()`;
    return reply(await snapshot("Calendario actualizado."));
  } catch (cause) {
    if (cause instanceof ServiceRenewalValidationError) return reply({error: cause.message}, 400);
    return reply({error: "No se pudo actualizar el calendario de cobros."}, 503);
  }
}
