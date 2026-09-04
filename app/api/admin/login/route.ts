import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieValue, validAdminPassword } from "../../../../lib/admin-auth";
import { clearLoginFailures, loginRateStatus, recordLoginFailure } from "../../../../lib/login-rate-limit";

export async function POST(request: Request) {
  const rate = await loginRateStatus(request);
  if (rate.blocked) return NextResponse.redirect(new URL(`/admin-login?error=locked&retry=${rate.retryAfter}`, request.url), 303);
  const form = await request.formData();
  const password = String(form.get("password") || "");
  if (!validAdminPassword(password)) { await recordLoginFailure(rate.key); return NextResponse.redirect(new URL("/admin-login?error=1", request.url), 303); }
  await clearLoginFailures(rate.key);
  const response = NextResponse.redirect(new URL("/admin-pedidos?unlocked=1", request.url), 303);
  response.cookies.set(ADMIN_COOKIE, adminCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
