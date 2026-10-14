import { ownerRequest } from "../../../../lib/owner-request";
import { checkMutationRequest, readJsonBody } from "../../../../lib/request-security";
import { DocumentLookupError, lookupDocument } from "../../../../lib/document-lookup";
const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return Response.json({ error: "Acceso exclusivo del propietario." }, { status: 403, headers });
  const body = await readJsonBody(request).catch(() => null);
  try {
    const result = await lookupDocument(typeof body?.document === "string" ? body.document : "", process.env.DECOLECTA_API_TOKEN);
    return Response.json(result, { headers });
  } catch (error) {
    return Response.json({ error: error instanceof DocumentLookupError ? error.message : "No se pudo consultar el documento." }, { status: error instanceof DocumentLookupError ? error.status : 500, headers });
  }
}
