/**
 * FUNCIÓN PRINCIPAL: Recibe el aviso de una pantalla que falló en el navegador del cliente y lo pasa al monitor.
 * No guarda mensajes ni datos del cliente: solo la sección de la tienda.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {checkMutationRequest, readJsonBody} from "../../../lib/request-security";
import {reportServerError} from "../../../lib/security-log";
import {clientErrorSection} from "../../../lib/client-error";

const headers = {"Cache-Control": "no-store"};
export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  // Solo las páginas de la tienda envían este aviso.
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({error: "Origen no permitido."}, {status: 403, headers});
  const body = await readJsonBody(request).catch(() => null) as {path?: unknown} | null;
  const route = clientErrorSection(body?.path);
  console.error("client_render_error", {route});
  reportServerError({event: "Pantalla con error en el navegador", code: "CLIENT_RENDER", route});
  return new Response(null, {status: 204, headers});
}
