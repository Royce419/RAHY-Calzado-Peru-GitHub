import {ownerRequest} from "../../../../lib/owner-request";
import {checkMutationRequest, readJsonBody, RequestBodyError} from "../../../../lib/request-security";
import {callRoomId} from "../../../../lib/call-invitations";
import {teamsMeetingUrl} from "../../../../lib/teams-meetings";
import {saveTeamCall} from "../../../../db/team-calls";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store"};
function failure(error: string, status: number) {return Response.json({error}, {status, headers});}

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  try {
    if (!await ownerRequest(request)) return failure("Solo el propietario puede publicar o cambiar la reunión de Teams.", 403);
    const body = await readJsonBody(request) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return failure("Solicitud inválida.", 400);
    const roomId = callRoomId(body.roomId);
    const raw = typeof body.meetingUrl === "string" ? body.meetingUrl.trim() : null;
    const meetingUrl = raw === "" ? "" : teamsMeetingUrl(raw);
    const version = body.version;
    if (!roomId || meetingUrl === null || typeof version !== "number" || !Number.isSafeInteger(version) || version < 0 || version > 2147483646)
      return failure("Revisa la sala y pega el enlace completo de una reunión de Microsoft Teams.", 400);
    const row = await saveTeamCall(roomId, meetingUrl, version);
    if (!row) return failure("Esta sala cambió en otra pestaña. Pulsa Actualizar reuniones antes de guardar.", 409);
    return Response.json({meeting: {roomId, available: Boolean(meetingUrl), meetingUrl, version: Number(row.version), updatedAt: new Date(row.updated_at).toISOString()}}, {headers});
  } catch (error) {
    if (error instanceof RequestBodyError) return failure("La solicitud es demasiado grande.", 413);
    if (error instanceof SyntaxError) return failure("Solicitud inválida.", 400);
    return failure("No se pudo guardar la reunión. Revisa la conexión y la configuración del servidor.", 503);
  }
}
