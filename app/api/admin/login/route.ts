import { ensureStaff, newStaffSession, STAFF_COOKIE } from "../../../../lib/staff-auth";
import { getDb } from "../../../../db";
import { validCustomerPassword } from "../../../../lib/customer-auth";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieValue, validAdminPassword } from "../../../../lib/admin-auth";
import { clearLoginFailures, loginRateStatus, recordLoginFailure } from "../../../../lib/login-rate-limit";

export async function POST(request: Request) {
  const rate = await loginRateStatus(request);
  if (rate.blocked) return NextResponse.redirect(new URL(`/admin-login?error=locked&retry=${rate.retryAfter}`, request.url), 303);
  const form = await request.formData();
  const password = String(form.get("password") || "");
  const email=String(form.get("email")||"").trim().toLowerCase();
  let staffToken="";
  let valid=false;
  if(email){
    await ensureStaff();const sql=getDb();
    const rows=await sql`SELECT id,password_hash,password_salt FROM rahy_staff WHERE email=${email} AND active=TRUE LIMIT 1`;
    if(rows[0]&&validCustomerPassword(password,rows[0].password_salt,rows[0].password_hash)){valid=true;staffToken=await newStaffSession(rows[0].id);}
  }else valid=validAdminPassword(password);
  if (!valid) { await recordLoginFailure(rate.key); return NextResponse.redirect(new URL("/admin-login?error=1", request.url), 303); }
  await clearLoginFailures(rate.key);
  const response = NextResponse.redirect(new URL("/admin-pedidos?unlocked=1", request.url), 303);
  response.cookies.set(staffToken?STAFF_COOKIE:ADMIN_COOKIE, staffToken||adminCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
  response.cookies.set(staffToken?ADMIN_COOKIE:STAFF_COOKIE,"",{path:"/",maxAge:0});
  response.headers.set("Cache-Control", "no-store");
  return response;
}
