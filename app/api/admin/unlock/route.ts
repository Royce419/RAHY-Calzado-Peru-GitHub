import { validAdminPassword } from "../../../../lib/admin-auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!validAdminPassword(password))
    return Response.json({ error: "Contraseña incorrecta." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
