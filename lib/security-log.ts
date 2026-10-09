// Provider errors can contain credentials or connection URLs. Log a stable event
// and a bounded code, never the raw error, its message, the request or its body.
export function logServerError(event: string, error: unknown) {
  const candidate = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  console.error(event, { code: /^[A-Z0-9_]{2,40}$/.test(candidate) ? candidate : "UNKNOWN" });
}
