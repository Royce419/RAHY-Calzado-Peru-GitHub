import {ownerRequest} from "../../../../../lib/owner-request";
import {callRoomId} from "../../../../../lib/call-invitations";
import {TEAMS_HOME_URL} from "../../../../../lib/teams-meetings";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"};

export async function GET(request: Request) {
  if (!await ownerRequest(request)) return Response.json({error: "Solo el propietario puede iniciar la sala desde RAHY. Inicia sesión con tu cuenta de propietario."}, {status: 403, headers});
  const id = callRoomId(new URL(request.url).searchParams.get("sala"));
  if (!id) return Response.json({error: "Sala inválida."}, {status: 400, headers});
  // Teams personal accounts create meetings in Teams, not via the Graph meeting API.
  // Opening Teams does not assert that a meeting was created or started.
  return new Response(null, {status: 303, headers: {...headers, Location: TEAMS_HOME_URL}});
}
