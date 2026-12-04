// Provider errors can contain credentials or connection URLs. Log a stable event
// and a bounded code, never the raw error, its message, the request or its body.
export type ServerErrorReport = {event: string; code: string; route?: string};
type Reporter = (report: ServerErrorReport) => void;
const key = Symbol.for("rahy.serverErrorReporter");
const registry = globalThis as typeof globalThis & {[key]?: Reporter};

/** Lo instala instrumentation.ts al arrancar el servidor (lib/error-monitor.ts). Sin él, solo se escribe en el log. */
export function setServerErrorReporter(reporter: Reporter | undefined) { registry[key] = reporter; }

export function errorCode(error: unknown) {
  const candidate = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  return /^[A-Z0-9_]{2,40}$/.test(candidate) ? candidate : "UNKNOWN";
}

/** Avisa al monitor de un fallo ya registrado en el log. Nunca lanza. */
export function reportServerError(report: ServerErrorReport) {
  try { registry[key]?.(report); } catch { /* El monitor no debe romper la respuesta. */ }
}

export function logServerError(event: string, error: unknown) {
  const code = errorCode(error);
  console.error(event, { code });
  reportServerError({event, code});
}
