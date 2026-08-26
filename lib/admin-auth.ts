import { env } from "cloudflare:workers";

export function isAdminEmail(email: string | null | undefined) {
  const allowed = env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(allowed && email?.trim().toLowerCase() === allowed);
}

export function isAdminRequest(request: Request) {
  return isAdminEmail(request.headers.get("oai-authenticated-user-email"));
}
