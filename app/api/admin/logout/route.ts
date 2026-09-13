/**
 * FUNCIÓN PRINCIPAL: Cierra la sesión administrativa.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {CUSTOMER_COOKIE} from "../../../../lib/customer-auth";
import {STAFF_COOKIE,tokenHash} from "../../../../lib/staff-auth";
import {getDb} from "../../../../db";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "../../../../lib/admin-auth";

export async function GET(request: Request) {
  const token=(request.headers.get("cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(STAFF_COOKIE+"="))?.slice(STAFF_COOKIE.length+1);
  if(token){const sql=getDb();await sql`DELETE FROM rahy_staff_sessions WHERE token_hash=${tokenHash(token)}`;}
  const response = NextResponse.redirect(new URL("/admin-login", request.url));
  response.cookies.set(ADMIN_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set("rahy_admin", "", { path: "/", maxAge: 0 });
  response.cookies.set(STAFF_COOKIE,"",{path:"/",maxAge:0});
  response.cookies.set(CUSTOMER_COOKIE,"",{path:"/",maxAge:0});
  response.headers.set("Cache-Control", "no-store");
  return response;
}
