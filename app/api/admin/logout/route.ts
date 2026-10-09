import { checkMutationRequest } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Cierra la sesión administrativa.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {CUSTOMER_COOKIE} from "../../../../lib/customer-auth";
import {STAFF_COOKIE} from "../../../../lib/staff-auth";
import { revokeRequestSessions } from "../../../../lib/device-sessions";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "../../../../lib/admin-auth";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  await revokeRequestSessions(request);
  const response = NextResponse.redirect(new URL("/admin-login", request.url));
  response.cookies.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set("rahy_admin", "", { path: "/", maxAge: 0 });
  response.cookies.set(STAFF_COOKIE,"",{path:"/",maxAge:0});
  response.cookies.set(CUSTOMER_COOKIE,"",{path:"/",maxAge:0});
  response.headers.set("Cache-Control", "no-store");
  return response;
}
