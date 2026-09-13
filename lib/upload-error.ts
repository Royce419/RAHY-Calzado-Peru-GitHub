/**
 * FUNCIÓN PRINCIPAL: Clasificación de errores al subir archivos y mensajes que se muestran al usuario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
// Match known SDK messages without recording credentials, URLs or request data.
export function uploadErrorCode(cause: unknown): string {
  const message = cause instanceof Error ? cause.message : "";
  if (/access denied|valid token|unauthorized|token.*(?:invalid|malformed)|invalid.*token/i.test(message)) return "BLOB_TOKEN_REJECTED";
  if (/store does not exist/i.test(message)) return "BLOB_STORE_MISSING";
  if (/store has been suspended/i.test(message)) return "BLOB_STORE_SUSPENDED";
  if (/aborted|timeout|timed out/i.test(message)) return "BLOB_TIMEOUT";
  if (/ALPNProtocols/i.test(message)) return "BLOB_TLS_INCOMPATIBLE";
  if (/fetch failed|network|connection/i.test(message)) return "BLOB_CONNECTION_FAILED";
  if (/service is currently not available/i.test(message)) return "BLOB_UNAVAILABLE";
  if (/public.*private|private.*public/i.test(message)) return "BLOB_ACCESS_MISMATCH";
  return "BLOB_UNCLASSIFIED";
}
