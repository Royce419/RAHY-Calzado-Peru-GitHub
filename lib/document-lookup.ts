/** Consultas de nombres públicos mediante Decolecta; credenciales solo en servidor. */
export class DocumentLookupError extends Error {
  readonly status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
export async function lookupDocument(document: string, token: string | undefined, fetcher: typeof fetch = fetch) {
  if (!/^(\d{8}|\d{11})$/.test(document))
    throw new DocumentLookupError("Ingresa un DNI de 8 dígitos o un RUC de 11 dígitos.", 400);
  if (!token) throw new DocumentLookupError("La consulta DNI/RUC aún no está activada. Puedes completar el cliente manualmente.", 503);
  const ruc = document.length === 11;
  let response: Response;
  try {
    response = await fetcher(`https://api.decolecta.com/v1/${ruc ? "sunat/ruc" : "reniec/dni"}?numero=${document}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10000),
    });
  } catch { throw new DocumentLookupError("El servicio de consultas no respondió. Inténtalo nuevamente o completa el cliente manualmente.", 502); }
  if (response.status === 404) throw new DocumentLookupError("No se encontraron datos para ese documento.", 404);
  if (response.status === 429) throw new DocumentLookupError("Se alcanzó el límite de consultas. Inténtalo más tarde.", 429);
  if (!response.ok) throw new DocumentLookupError("El servicio de consultas no está disponible. Puedes completar el cliente manualmente.", 502);
  const result = await response.json().catch(() => null);
  const name = ruc ? result?.razon_social : result?.full_name;
  const returnedDocument = ruc ? result?.numero_documento : result?.document_number;
  if (typeof name !== "string" || name.trim().length < 3 || name.trim().length > 120 || String(returnedDocument) !== document)
    throw new DocumentLookupError("El servicio no devolvió datos válidos para ese documento. Completa el cliente manualmente.", 502);
  const address = ruc && typeof result?.direccion === "string" ? result.direccion.trim().slice(0, 160) : "";
  return { document, clientName: name.trim(), address, source: ruc ? "SUNAT" : "RENIEC" };
}
