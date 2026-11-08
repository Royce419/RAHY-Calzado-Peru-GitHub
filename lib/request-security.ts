const MB = 1024 * 1024;

export function requestBodyLimit(request: Request) {
  const path = new URL(request.url).pathname;
  if (path === "/api/admin/team-files") return 21 * MB;
  if (path === "/api/owner/catalog") return 85 * MB;
  if (path === "/api/admin/orders" || path === "/api/admin/orders/payment") return 51 * MB;
  if (path === "/api/orders" || path === "/api/orders/quick" || path === "/api/seguimiento/comprobante" || path === "/api/admin/orders/detail-pdf") return 6 * MB;
  return 256 * 1024;
}

// Check before authenticating or parsing a body. Do not trust forwarded host headers.
export function checkMutationRequest(request: Request) {
  const origin = request.headers.get("origin"), site = request.headers.get("sec-fetch-site");
  const expected = new URL(request.url).origin;
  if (site === "cross-site" || (origin !== null && origin !== expected))
    return Response.json({ error: "Origen no permitido." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  if (!origin && request.headers.has("cookie")) {
    const referer = request.headers.get("referer");
    let sameOrigin = false;
    try { sameOrigin = Boolean(referer && new URL(referer).origin === expected); } catch { /* deny malformed URLs */ }
    if (!sameOrigin) return Response.json({ error: "Recarga la página para realizar esta operación." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > requestBodyLimit(request)))
    return Response.json({ error: "La solicitud es demasiado grande." }, { status: 413, headers: { "Cache-Control": "no-store" } });
  return null;
}

export class RequestBodyError extends Error {
  readonly status = 413;
  constructor() { super("La solicitud es demasiado grande o tardó demasiado."); }
}
async function boundedBody(request: Request) {
  const limit = requestBodyLimit(request), reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new RequestBodyError()), 30000); });
  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new RequestBodyError();
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  } catch (error) { void reader.cancel().catch(() => {}); throw error; }
  finally { clearTimeout(timer); reader.releaseLock(); }
}
export async function readBytesBody(request: Request) { return boundedBody(request); }
export async function readJsonBody(request: Request) { return JSON.parse(await readTextBody(request)); }
export async function readTextBody(request: Request) { return new TextDecoder().decode(await boundedBody(request)); }
export async function readFormBody(request: Request) {
  const bytes = await boundedBody(request);
  return new Response(bytes, { headers: { "Content-Type": request.headers.get("content-type") || "" } }).formData();
}
