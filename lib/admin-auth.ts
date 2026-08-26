import { createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "rahy_admin";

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

export function isAdminRequest(request: Request) {
  const cookies = request.headers.get("cookie") || "";
  const value = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${ADMIN_COOKIE}=`))?.split("=")[1];
  return isAdminCookie(value);
}
