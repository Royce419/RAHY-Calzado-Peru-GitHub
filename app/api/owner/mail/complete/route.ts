import {randomUUID} from "node:crypto";
import {ownerRequest} from "../../../../../lib/owner-request";
import {deviceSessionFromRequest} from "../../../../../lib/device-sessions";
import {checkMutationRequest} from "../../../../../lib/request-security";
import {saveOwnerMailConnection} from "../../../../../db/owner-mail";
import {OWNER_GMAIL_PENDING, ownerMailCookie, ownerMailCookieValue, openOwnerMail, sealOwnerMail} from "../../../../../lib/owner-gmail-auth";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const headers = new Headers({"Cache-Control": "private, no-store"});
  if (!await ownerRequest(request)) return Response.json({error: "Acceso exclusivo del propietario."}, {status: 403, headers});
  const session = await deviceSessionFromRequest(request, "customer");
  const pending = openOwnerMail<{sessionId: string; refreshToken: string; accountEmail: string}>(OWNER_GMAIL_PENDING, ownerMailCookieValue(request, OWNER_GMAIL_PENDING));
  headers.append("Set-Cookie", ownerMailCookie(OWNER_GMAIL_PENDING, "", 0));
  if (!session || !pending || pending.sessionId !== session.id || typeof pending.refreshToken !== "string" || typeof pending.accountEmail !== "string")
    return Response.json({error: "La conexión venció o pertenece a otra sesión. Vuelve a conectar Gmail."}, {status: 400, headers});
  try {
    const id = randomUUID();
    await saveOwnerMailConnection(id, pending.accountEmail, sealOwnerMail(`refresh:${id}`, pending.refreshToken, null));
    return Response.json({connected: true}, {headers});
  } catch {return Response.json({error: "No se pudo guardar la conexión. Revisa la configuración del servidor y vuelve a conectar Gmail."}, {status: 503, headers});}
}
