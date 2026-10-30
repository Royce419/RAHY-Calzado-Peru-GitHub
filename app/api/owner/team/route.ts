import { checkMutationRequest, readJsonBody } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Administración del equipo y sus permisos, reservada al propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {ownerRequest} from "../../../../lib/owner-request";
import {ensureStaff, revokeStaffSessions} from "../../../../lib/staff-auth";
import {hashCustomerPassword} from "../../../../lib/customer-auth";
import {getDb} from "../../../../db";

function staffId(value: unknown) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : "";
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function roleOf(value: unknown) {
  return value === "operator" || value === "manager" ? value : "";
}

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return Response.json({error: "Acceso exclusivo del propietario."}, {status: 403});
  const body = await readJsonBody(request).catch(() => null) as Record<string, unknown> | null;
  if (!body) return Response.json({error: "Solicitud inválida."}, {status: 400});
  await ensureStaff();
  const sql = getDb();
  const id = staffId(body.id);
  const action = text(body.action, 20);

  if (action === "disable" || action === "enable" || action === "delete") {
    if (!id) return Response.json({error: "Cuenta inválida."}, {status: 400});
    // Remove authorization first: even if session cleanup fails, an old token
    // must never keep administrative access or allow a concurrent staff login.
    const rows = await sql`UPDATE rahy_staff SET active=${action === "enable"} WHERE id=${id} RETURNING id`;
    if (!rows.length) return Response.json({error: "No encontramos esa cuenta."}, {status: 404});
    if (action === "delete") {
      await revokeStaffSessions(id);
      const removed = await sql`DELETE FROM rahy_staff WHERE id=${id} RETURNING id`;
      if (!removed.length) return Response.json({error: "No encontramos esa cuenta."}, {status: 404});
      return Response.json({ok: true});
    }
    if (action === "disable") await revokeStaffSessions(id);
    return Response.json({ok: true});
  }

  if (action === "update") {
    if (!id) return Response.json({error: "Cuenta inválida."}, {status: 400});
    const name = text(body.name, 120);
    const email = text(body.email, 160).toLowerCase();
    const role = roleOf(body.role);
    const password = typeof body.password === "string" ? body.password : "";
    if (name.length < 3 || !/^\S+@\S+\.\S+$/.test(email) || !role)
      return Response.json({error: "Revisa nombre, correo y perfil."}, {status: 400});
    if (password && (password.length < 12 || password.length > 100))
      return Response.json({error: "La nueva contraseña debe tener entre 12 y 100 caracteres."}, {status: 400});
    const taken = await sql`SELECT id FROM rahy_staff WHERE email=${email} AND id<>${id} LIMIT 1`;
    if (taken.length) return Response.json({error: "Ese correo ya tiene una cuenta de trabajador."}, {status: 409});
    if (password) {
      const secured = hashCustomerPassword(password);
      await revokeStaffSessions(id);
      const rows = await sql`UPDATE rahy_staff SET name=${name}, email=${email}, role=${role}, password_hash=${secured.hash}, password_salt=${secured.salt} WHERE id=${id} RETURNING id`;
      if (!rows.length) return Response.json({error: "No encontramos esa cuenta."}, {status: 404});
    } else {
      const rows = await sql`UPDATE rahy_staff SET name=${name}, email=${email}, role=${role} WHERE id=${id} RETURNING id`;
      if (!rows.length) return Response.json({error: "No encontramos esa cuenta."}, {status: 404});
    }
    return Response.json({ok: true});
  }

  const name = text(body.name, 120);
  const email = text(body.email, 160).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const role = roleOf(body.role);
  if (name.length < 3 || name.length > 120 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 12 || password.length > 100 || !role)
    return Response.json({error: "Revisa nombre, correo, perfil y contraseña (12 a 100 caracteres)."}, {status: 400});
  const secured = hashCustomerPassword(password);
  const rows = await sql`INSERT INTO rahy_staff(id,name,email,password_hash,password_salt,role) VALUES(${crypto.randomUUID()},${name},${email},${secured.hash},${secured.salt},${role}) ON CONFLICT(email) DO NOTHING RETURNING id`;
  if (!rows.length) return Response.json({error: "Ese correo ya tiene una cuenta de trabajador."}, {status: 409});
  return Response.json({ok: true});
}
