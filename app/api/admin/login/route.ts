import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieValue, validAdminPassword } from "../../../../lib/admin-auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const password = String(form.get("password") || "");
  if (!validAdminPassword(password)) return NextResponse.redirect(new URL("/admin-login?error=1", request.url), 303);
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
