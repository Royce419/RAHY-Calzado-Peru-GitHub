export type CallFeedback = {kind: "info" | "error"; message: string};

// Jitsi reports authentication and password prompts through errorOccurred too.
// Only a fatal error means the conference itself could not continue.
export function callErrorFeedback(event: unknown, isHost = false): CallFeedback | null {
  if (!event || typeof event !== "object") return null;
  const error = event as Record<string, unknown>;
  if (error.name === "conference.authenticationRequired") {
    return {kind: "info", message: isHost
      ? "Eres el anfitrión. Pulsa «Iniciar sala» e inicia sesión en Jitsi para comenzar. Mantén esa pestaña abierta durante la reunión."
      : "Esperando al propietario, que es el anfitrión de la reunión. Él debe iniciar la sala antes de que el equipo pueda entrar."};
  }
  if (error.name === "conference.passwordRequired") {
    return {kind: "info", message: "Esta sala requiere una contraseña. Pídesela al anfitrión e introdúcela en la ventana de Jitsi."};
  }
  if (error.isFatal === true) {
    return {kind: "error", message: "No se pudo conectar con la reunión. Revisa el aviso de Jitsi; puedes salir y reintentar o abrir esta sala en otra pestaña."};
  }
  return null;
}
