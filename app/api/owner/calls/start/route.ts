import {ownerRequest} from "../../../../../lib/owner-request";
import {callRooms} from "../../../../../lib/call-rooms";
import {callRoomId} from "../../../../../lib/call-invitations";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer"};

export async function GET(request: Request) {
  if (!await ownerRequest(request)) return Response.json({error: "Solo el propietario puede iniciar la sala desde RAHY. Inicia sesión con tu cuenta de propietario."}, {status: 403, headers});
  const id = callRoomId(new URL(request.url).searchParams.get("sala"));
  if (!id) return Response.json({error: "Sala inválida."}, {status: 400, headers});
  const room = callRooms(process.env.CALLS_ROOM_SECRET || process.env.ADMIN_PASSWORD).find(item => item.id === id);
  if (!room) return Response.json({error: "Falta configurar las salas de llamadas."}, {status: 503, headers});
  // This opens Jitsi's host sign-in; opening a tab is not proof the conference started.
  return new Response(null, {status: 303, headers: {...headers, Location: `https://meet.jit.si/${room.roomName}`}});
}
