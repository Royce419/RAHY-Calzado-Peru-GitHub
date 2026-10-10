import { checkMutationRequest, readTextBody } from "../../../lib/request-security";
import { getDb } from "../../../db";
import { parseComplaint } from "../../../lib/complaints";
import { complaintProvider, ensureComplaintsTable } from "../../../lib/complaints-server";
import { reserveLoginAttempt } from "../../../lib/login-rate-limit";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return Response.json({error:"Origen no permitido."}, {status:403});
  let body: Record<string, unknown>;
  let complaint;
  try {
    if (Number(request.headers.get("content-length")) > 24000) throw new Error("Formulario demasiado extenso.");
    const raw = await readTextBody(request);
    if (raw.length > 24000) throw new Error("Formulario demasiado extenso.");
    body = JSON.parse(raw);
    complaint = parseComplaint(body);
    if (typeof body.requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestKey)) throw new Error("Recarga el formulario e inténtalo de nuevo.");
  } catch (error) {
    return Response.json({error: error instanceof SyntaxError ? "Formulario inválido." : error instanceof Error ? error.message : "Formulario inválido."}, {status:400});
  }
  try {
    const limit = await reserveLoginAttempt(request, "complaints");
    if (limit.blocked) return Response.json({error:"Has enviado varias solicitudes. Espera unos minutos y vuelve a intentar."}, {status:429, headers:{"Retry-After":String(limit.retryAfter)}});
    await ensureComplaintsTable();
    const sql = getDb();
    const provider = complaintProvider();
    const rows = await sql`INSERT INTO rahy_complaints (request_key, data, provider)
      VALUES (${body.requestKey as string}, ${JSON.stringify(complaint)}::jsonb, ${JSON.stringify(provider)}::jsonb)
      ON CONFLICT (request_key) DO UPDATE SET request_key=EXCLUDED.request_key
      WHERE rahy_complaints.data=EXCLUDED.data
      RETURNING number, created_at, data, provider`;
    const row = rows[0];
    if (!row) return Response.json({error:"Este intento no corresponde a los datos enviados. Recarga el formulario e inténtalo de nuevo."}, {status:409, headers:{"Cache-Control":"no-store"}});
    return Response.json({number: `LR-${String(row.number).padStart(6,"0")}`, createdAt: new Date(row.created_at).toISOString(), data:row.data, provider:row.provider}, {status:201, headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({error:"No se pudo registrar tu solicitud. Conserva tus datos y vuelve a intentarlo."}, {status:503});
  }
}
