import { validAdminPassword } from "../../../../lib/admin-auth";
import { clearLoginFailures, loginRateStatus, recordLoginFailure } from "../../../../lib/login-rate-limit";

export async function POST(request: Request) {
  const rate = await loginRateStatus(request);
  if (rate.blocked) return Response.json({ error: "Demasiados intentos. Espera 15 minutos." }, { status: 429, headers: { "Cache-Control":"no-store", "Retry-After":String(rate.retryAfter) } });
  const body = await request.json().catch(() => null) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!validAdminPassword(password)) { await recordLoginFailure(rate.key);
    return Response.json({ error: "Contraseña incorrecta." }, { status: 401, headers: { "Cache-Control": "no-store" } }); }
  await clearLoginFailures(rate.key);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
