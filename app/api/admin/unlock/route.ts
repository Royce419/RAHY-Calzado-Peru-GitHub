import { checkMutationRequest, readJsonBody } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Verifica las credenciales para desbloquear una pestaña del panel.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { ownerRequest } from "../../../../lib/owner-request";
import {customerIdFromRequest} from "../../../../lib/customer-auth";
import { staffFromRequest } from "../../../../lib/staff-auth";
import { getDb } from "../../../../db";
import { validCustomerPassword } from "../../../../lib/customer-auth";
import { validAdminPassword } from "../../../../lib/admin-auth";
import { clearLoginFailures, reserveLoginAttempt } from "../../../../lib/login-rate-limit";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const rate = await reserveLoginAttempt(request);
  if (rate.blocked) return Response.json({ error: "Demasiados intentos. Espera 5 minutos." }, { status: 429, headers: { "Cache-Control":"no-store", "Retry-After":String(rate.retryAfter) } });
  const body = await readJsonBody(request).catch(() => null) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  const staff=await staffFromRequest(request);
  let valid=validAdminPassword(password);
  if(staff){const sql=getDb();const rows=await sql`SELECT password_hash,password_salt FROM rahy_staff WHERE id=${staff.id}`;valid=Boolean(rows[0]&&validCustomerPassword(password,rows[0].password_salt,rows[0].password_hash));}
  if(await ownerRequest(request)){const sql=getDb();const rows=await sql`SELECT password_hash,password_salt FROM rahy_customers WHERE id=${await customerIdFromRequest(request)} LIMIT 1`;valid=Boolean(rows[0]&&validCustomerPassword(password.trim().slice(0,100),rows[0].password_salt,rows[0].password_hash));}
  if (!valid) { 
    return Response.json({ error: "Contraseña incorrecta." }, { status: 401, headers: { "Cache-Control": "no-store" } }); }
  await clearLoginFailures(rate.key);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
