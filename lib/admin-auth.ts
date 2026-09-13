/**
 * FUNCIÓN PRINCIPAL: Comprobación del acceso administrativo y de las sesiones aceptadas por el panel.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {ownerRequest} from "./owner-request";
import {staffAllowed} from "./staff-permissions";
import { staffFromRequest } from "./staff-auth";
import { createHash, timingSafeEqual } from "node:crypto";

// La versión del nombre invalida las sesiones antiguas que permanecían 12 horas.
export const ADMIN_COOKIE = "rahy_admin_session_v2";

function token() {
  const password = process.env.ADMIN_PASSWORD || "";
  return password ? createHash("sha256").update(password).digest("hex") : "";
}

export function validAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD || "";
  if (!expected || password.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(password), Buffer.from(expected));
}

export function isAdminCookie(value?: string | null) {
  const expected = token();
  return Boolean(expected && value && value === expected);
}

export function adminCookieValue() { return token(); }

export async function isAdminRequest(request: Request) {
  const cookies = request.headers.get("cookie") || "";
  const value = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${ADMIN_COOKIE}=`))?.split("=")[1];
  if(isAdminCookie(value))return true;
  if(await ownerRequest(request))return true;
  const staff=await staffFromRequest(request);
  if(!staff)return false;
  return staffAllowed(staff.role,request.method,new URL(request.url).pathname);
}
