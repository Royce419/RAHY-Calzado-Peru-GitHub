/**
 * FUNCIÓN PRINCIPAL: Comprobación del acceso administrativo y de las sesiones aceptadas por el panel.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {ownerRequest} from "./owner-request";
import {staffAllowed} from "./staff-permissions";
import { staffFromRequest } from "./staff-auth";
import { createHash, timingSafeEqual } from "node:crypto";
import { createDeviceSession, deviceSessionFromRequest, SESSION_COOKIES } from "./device-sessions";
import { ADMIN_SESSION_MAX_AGE } from "./admin-session";

export const ADMIN_COOKIE = SESSION_COOKIES.admin;

export function validAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD || "";
  if (!expected || password.length > 1000) return false;
  return timingSafeEqual(createHash("sha256").update(password).digest(), createHash("sha256").update(expected).digest());
}
export function adminCookieValue(request?: Request) { return createDeviceSession("admin", "shared-admin", ADMIN_SESSION_MAX_AGE, request); }

export async function isAdminRequest(request: Request) {
  if(await deviceSessionFromRequest(request,"admin"))return true;
  if(await ownerRequest(request))return true;
  const staff=await staffFromRequest(request);
  if(!staff)return false;
  return staffAllowed(staff.role,request.method,new URL(request.url).pathname);
}
