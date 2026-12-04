/**
 * FUNCIÓN PRINCIPAL: Arranque del servidor: activa el monitor de errores con aviso al propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type {Instrumentation} from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const {installErrorMonitor} = await import("./lib/error-monitor");
  installErrorMonitor();
}

/** Errores que ninguna ruta atrapó. Solo se guarda la ruta del archivo y un código, nunca el mensaje. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  const {errorCode, reportServerError} = await import("./lib/security-log");
  console.error("unhandled_request_error", {route: context.routePath, type: context.routeType, code: errorCode(error)});
  reportServerError({event: `Error no controlado (${context.routeType})`, code: errorCode(error), route: context.routePath});
};
