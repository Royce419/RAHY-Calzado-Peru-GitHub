import {isAdminRequest} from "../../../../lib/admin-auth";
import {ownerRequest} from "../../../../lib/owner-request";
import {listTeamCalls} from "../../../../db/team-calls";
import {teamsMeetingUrl} from "../../../../lib/teams-meetings";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store"};

export async function GET(request: Request) {
  try {
    if (!await isAdminRequest(request)) return Response.json({error: "Acceso exclusivo del equipo. Inicia sesión de nuevo."}, {status: 403, headers});
    const isHost = await ownerRequest(request);
    const rows = await listTeamCalls();
    return Response.json({meetings: rows.map(row => ({roomId: row.room_id, available: Boolean(teamsMeetingUrl(row.meeting_url)),
      ...(isHost ? {meetingUrl: row.meeting_url} : {}), version: Number(row.version), updatedAt: new Date(row.updated_at).toISOString()}))}, {headers});
  } catch {return Response.json({error: "No se pudieron cargar las reuniones guardadas. Reintenta o revisa la configuración del servidor."}, {status: 503, headers});}
}
