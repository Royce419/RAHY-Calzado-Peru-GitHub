import { NextResponse } from "next/server";
import { activeDeviceSession, verifySessionPassword } from "../../../lib/session-access";
import { listDeviceSessions, revokeDeviceSessions, SESSION_COOKIES, sessionCookieOptions } from "../../../lib/device-sessions";
import { checkMutationRequest, readJsonBody } from "../../../lib/request-security";
import { reserveLoginAttempt, clearLoginFailures } from "../../../lib/login-rate-limit";

const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const session = await activeDeviceSession(request);
  if (!session) return Response.json({ error: "Inicia sesión para ver tus dispositivos." }, { status: 401, headers });
  const sessions = await listDeviceSessions(session);
  return Response.json({ sessions: sessions.map(row => ({ id: row.id, device: row.device, createdAt: row.created_at, expiresAt: row.expires_at, current: row.id === session.id })) }, { headers });
}
export async function DELETE(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const session = await activeDeviceSession(request);
  if (!session) return Response.json({ error: "Tu sesión terminó. Inicia sesión nuevamente." }, { status: 401, headers });
  const body = await readJsonBody(request).catch(() => null) as { target?: unknown; password?: unknown } | null;
  const target = typeof body?.target === "string" ? body.target : "";
  if (target !== "all" && target !== "others" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)) return Response.json({ error: "Dispositivo inválido." }, { status: 400, headers });
  const password = typeof body?.password === "string" && body.password.length <= 1000 ? body.password : "";
  const rate = await reserveLoginAttempt(request, "session-management");
  if (rate.blocked) return Response.json({ error: "Demasiados intentos. Espera cinco minutos." }, { status: 429, headers: { ...headers, "Retry-After": String(rate.retryAfter) } });
  
  if (!await verifySessionPassword(session, password)) return Response.json({ error: "Contraseña incorrecta." }, { status: 401, headers });
  await clearLoginFailures(rate.key);
  const removed = await revokeDeviceSessions(session, target);
  if (target !== "all" && target !== "others" && !removed.length) return Response.json({ error: "No encontramos ese dispositivo en tu cuenta." }, { status: 404, headers });
  const signedOut = target === "all" || target === session.id;
  const response = NextResponse.json({ ok: true, signedOut }, { headers });
  if (signedOut) response.cookies.set(SESSION_COOKIES[session.kind], "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
