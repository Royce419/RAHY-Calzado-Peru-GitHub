import { deviceSessionFromRequest, type DeviceSession } from "./device-sessions";
import { getDb } from "../db";
import { validAdminPassword } from "./admin-auth";
import { validCustomerPassword } from "./customer-auth";

export async function activeDeviceSession(request: Request): Promise<DeviceSession | null> {
  return await deviceSessionFromRequest(request, "admin") || await deviceSessionFromRequest(request, "staff") || await deviceSessionFromRequest(request, "customer");
}
export async function verifySessionPassword(session: DeviceSession, password: string) {
  if (session.kind === "admin") return validAdminPassword(password);
  const sql = getDb();
  const rows = session.kind === "staff"
    ? await sql`SELECT password_hash,password_salt FROM rahy_staff WHERE id=${session.subject} AND active=TRUE LIMIT 1`
    : await sql`SELECT password_hash,password_salt FROM rahy_customers WHERE id=${session.subject} LIMIT 1`;
  return Boolean(rows[0] && validCustomerPassword(session.kind === "customer" ? password.trim() : password, rows[0].password_salt, rows[0].password_hash));
}
