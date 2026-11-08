import {isAdminRequest} from "../../../../../lib/admin-auth";
import {callRoomId} from "../../../../../lib/call-invitations";
import {teamsMeetingUrl} from "../../../../../lib/teams-meetings";
import {findTeamCall} from "../../../../../db/team-calls";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"};

export async function GET(request: Request) {
  try {
    if (!await isAdminRequest(request)) return Response.json({error: "Acceso exclusivo del equipo. Inicia sesión de nuevo."}, {status: 403, headers});
    const roomId = callRoomId(new URL(request.url).searchParams.get("sala"));
    if (!roomId) return Response.json({error: "Sala inválida."}, {status: 400, headers});
    const row = await findTeamCall(roomId);
    const target = teamsMeetingUrl(row?.meeting_url);
    if (!target) return Response.json({error: "El propietario todavía no ha compartido una reunión de Teams para esta sala. Vuelve a RAHY y pulsa Actualizar reuniones."}, {status: 404, headers});
    return new Response(null, {status: 303, headers: {...headers, Location: target}});
  } catch {return Response.json({error: "No se pudo abrir la reunión. Vuelve a RAHY e inténtalo de nuevo."}, {status: 503, headers});}
}
