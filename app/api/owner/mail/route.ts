import {ownerRequest} from "../../../../lib/owner-request";
import {ownerMailConnection, deleteOwnerMailConnection} from "../../../../db/owner-mail";
import {ownerGmailConfig, ownerMailCookie, OWNER_GMAIL_FLOW, OWNER_GMAIL_PENDING} from "../../../../lib/owner-gmail-auth";
import {listSalesMail, readSalesMail} from "../../../../lib/owner-gmail";
import {checkMutationRequest} from "../../../../lib/request-security";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store"};
export async function GET(request: Request) {
  try {
    if (!await ownerRequest(request)) return Response.json({error: "Acceso exclusivo del propietario."}, {status: 403, headers});
    if (!ownerGmailConfig()) return Response.json({configured: false, connected: false}, {headers});
    const connection = await ownerMailConnection();
    if (!connection) return Response.json({configured: true, connected: false}, {headers});
    const url = new URL(request.url), ticket = url.searchParams.get("ticket");
    if (ticket !== null) return Response.json({message: await readSalesMail(connection, ticket)}, {headers});
    return Response.json({configured: true, connected: true, accountEmail: connection.account_email,
      ...await listSalesMail(connection, url.searchParams.get("page") || "")}, {headers});
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : "";
    if (code === "GMAIL_INVALID_MESSAGE") return Response.json({error: "El acceso al mensaje venció. Actualiza la bandeja y vuelve a abrirlo."}, {status: 400, headers});
    if (code === "GMAIL_INVALID_PAGE") return Response.json({error: "Página inválida."}, {status: 400, headers});
    if (code === "GMAIL_RECONNECT") return Response.json({error: "Google no permite leer el buzón con la conexión actual. Vuelve a conectar Gmail y autoriza la lectura."}, {status: 401, headers});
    if (code === "GMAIL_MESSAGE_TOO_LARGE") return Response.json({error: "Este mensaje es demasiado grande para la vista de RAHY. Ábrelo en Gmail."}, {status: 413, headers});
    return Response.json({error: "No se pudo consultar Gmail. Reintenta o revisa la configuración del servidor."}, {status: 503, headers});
  }
}
export async function DELETE(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return Response.json({error: "Acceso exclusivo del propietario."}, {status: 403, headers});
  try {
    await deleteOwnerMailConnection();
    const response = Response.json({connected: false}, {headers});
    for (const cookie of [OWNER_GMAIL_FLOW, OWNER_GMAIL_PENDING]) response.headers.append("Set-Cookie", ownerMailCookie(cookie, "", 0));
    return response;
  } catch {return Response.json({error: "No se pudo desconectar Gmail. Inténtalo de nuevo."}, {status: 503, headers});}
}
