/**
 * FUNCIÓN PRINCIPAL: Monitor de errores del servidor: los registra después de responder y avisa por correo al
 * propietario. Nunca guarda mensajes, datos del cliente ni credenciales.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {after} from "next/server";
import {getDb} from "../db";
import {recoveryEmailConfigured, sendRecoveryEmail} from "./customer-email";
import {ownerAlertEmail, serverErrorAlert} from "./owner-alert-message";
import {setServerErrorReporter, type ServerErrorReport} from "./security-log";
import {claimErrorAlert} from "./error-alerts";

async function recordServerError(report: ServerErrorReport) {
  let sql: Parameters<typeof claimErrorAlert>[1] = null;
  try { sql = getDb() as unknown as NonNullable<typeof sql>; } catch { /* Sin base configurada. */ }
  const occurrences = await claimErrorAlert(report, sql);
  if (occurrences === null) return;
  if (!recoveryEmailConfigured()) { console.warn("owner_error_alert_skipped", {event: report.event, reason: "email_not_configured"}); return; }
  await sendRecoveryEmail(ownerAlertEmail(serverErrorAlert(report, occurrences)));
  // Constancia en los registros de Cloudflare de que el servicio de correo aceptó el aviso.
  console.info("owner_error_alert_sent", {event: report.event, route: report.route || "", occurrences});
}

function schedule(report: ServerErrorReport) {
  // Nunca debe provocar otro error ni demorar la respuesta al cliente.
  const task = () => recordServerError(report).catch(cause => console.error("error_monitor_unavailable", {code: cause && typeof cause === "object" && "code" in cause ? String(cause.code).slice(0, 40) : "UNKNOWN"}));
  try { after(task); } catch { void task(); }
}

export function installErrorMonitor() { setServerErrorReporter(schedule); }
