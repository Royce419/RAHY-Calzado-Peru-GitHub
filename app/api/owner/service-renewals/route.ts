import {getDb} from "../../../../db";
import {ensureServiceRenewals} from "../../../../db/service-renewals";
import {ownerRequest} from "../../../../lib/owner-request";
import {checkMutationRequest, readJsonBody, RequestBodyError} from "../../../../lib/request-security";
import {advanceRenewalDate, parseServiceRenewal, ServiceRenewalValidationError} from "../../../../lib/service-renewals";

const headers = {"Cache-Control": "private, no-store", Vary: "Cookie"};
const reply = (body: unknown, status = 200) => Response.json(body, {status, headers});
const validId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

async function rows() {
  const sql = getDb();
  return sql`SELECT id,provider,category,next_charge_date,cycle,amount_cents,currency,notice_days,status,notes,updated_at
    FROM rahy_service_renewals ORDER BY status='cancelled',next_charge_date NULLS LAST,provider`;
}

export async function GET(request: Request) {
  if (!await ownerRequest(request)) return reply({error: "Acceso exclusivo del propietario."}, 403);
  try { await ensureServiceRenewals(); return reply({renewals: await rows(), updatedAt: new Date().toISOString()}); }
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
      return reply({renewals: await rows(), message: "Servicio retirado del calendario."});
    }
    if (input.action === "paid") {
      if (!validId(input.id)) return reply({error: "Servicio no válido."}, 400);
      const found = await sql`SELECT next_charge_date,cycle,status FROM rahy_service_renewals WHERE id=${input.id} LIMIT 1` as Array<{next_charge_date:string|null;cycle:"monthly"|"annual"|"once";status:"active"|"migrating"|"planned"|"cancelled"}>;
      if (!found.length || !found[0].next_charge_date) return reply({error: "Configura primero la fecha de cobro."}, 400);
      const next = advanceRenewalDate(String(found[0].next_charge_date).slice(0, 10), found[0].cycle);
      const nextStatus = next ? found[0].status === "planned" ? "active" : found[0].status : "cancelled";
      await sql`UPDATE rahy_service_renewals SET next_charge_date=${next}::date,status=${nextStatus},updated_at=NOW() WHERE id=${input.id}`;
      return reply({renewals: await rows(), message: next ? "Cobro registrado y próxima fecha calculada." : "Pago único registrado."});
    }
    if (input.action !== "save") return reply({error: "Acción no válida."}, 400);
    const value = parseServiceRenewal(input);
    const id = validId(input.id) ? input.id : crypto.randomUUID();
    await sql`INSERT INTO rahy_service_renewals(id,provider,category,next_charge_date,cycle,amount_cents,currency,notice_days,status,notes)
      VALUES(${id}::uuid,${value.provider},${value.category},${value.nextChargeDate}::date,${value.cycle},${value.amountCents}::integer,${value.currency},${value.noticeDays},${value.status},${value.notes})
      ON CONFLICT(id) DO UPDATE SET provider=EXCLUDED.provider,category=EXCLUDED.category,next_charge_date=EXCLUDED.next_charge_date,
      cycle=EXCLUDED.cycle,amount_cents=EXCLUDED.amount_cents,currency=EXCLUDED.currency,notice_days=EXCLUDED.notice_days,status=EXCLUDED.status,notes=EXCLUDED.notes,updated_at=NOW()`;
    return reply({renewals: await rows(), message: "Calendario actualizado."});
  } catch (cause) {
    if (cause instanceof ServiceRenewalValidationError) return reply({error: cause.message}, 400);
    return reply({error: "No se pudo actualizar el calendario de cobros."}, 503);
  }
}
