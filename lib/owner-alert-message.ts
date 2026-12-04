/**
 * FUNCIÓN PRINCIPAL: Contenido de los avisos por correo para el propietario principal (sin envío).
 * Solo se dirigen a PRIMARY_OWNER_EMAIL: nunca a otros propietarios, al personal ni a clientes.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {isReservedOwnerEmail, PRIMARY_OWNER_EMAIL} from "./owner-access";
import {orderPushMessage} from "./push-order-message";

export {PRIMARY_OWNER_EMAIL};
/** A customer whose account was created this recently is reported as new, not as a login. */
export const NEW_CUSTOMER_WINDOW_MS = 10 * 60 * 1000;

export type OwnerAlert = {subject: string; lines: [label: string, value: string][]; href: string};

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[character]!);
}
function limaTime(at: Date) {
  return new Intl.DateTimeFormat("es-PE", {timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short"}).format(at);
}
const money = (cents: number) => new Intl.NumberFormat("es-PE", {style: "currency", currency: "PEN"}).format(cents / 100);

/** New account or login of a store customer. Owner accounts are never reported. */
export function customerAccessAlert(customer: {full_name: string; email: string; created_at: string | Date}, device: string, now = new Date()): OwnerAlert | null {
  if (isReservedOwnerEmail(customer.email)) return null;
  const created = new Date(customer.created_at).getTime();
  const isNew = Number.isFinite(created) && now.getTime() - created >= 0 && now.getTime() - created < NEW_CUSTOMER_WINDOW_MS;
  const name = clean(customer.full_name, 80) || "Cliente";
  return {
    subject: `${isNew ? "Cliente nuevo" : "Inicio de sesión"}: ${name}`,
    lines: [["Cliente", name], ["Correo", clean(customer.email, 120)], ["Dispositivo", clean(device, 80) || "No identificado"], [isNew ? "Registrado" : "Ingresó", limaTime(now)]],
    href: "https://rahy-peru.com/administrador/clientes-actividad",
  };
}

/** A newly registered order, from the store or from the panel. */
export function newOrderAlert(order: {id: string; full_name: string; total_cents: number; items_json: unknown}, now = new Date()): OwnerAlert {
  const message = orderPushMessage(order, "order");
  const name = clean(order.full_name, 80) || "Cliente";
  const lines: OwnerAlert["lines"] = [["Pedido", order.id], ["Cliente", name], ["Detalle", message.body.replace(/^Cliente: [^.]*\. /, "")]];
  if (Number.isSafeInteger(order.total_cents) && order.total_cents >= 0) lines.push(["Total", money(order.total_cents)]);
  lines.push(["Registrado", limaTime(now)]);
  return {subject: `Pedido nuevo ${order.id}: ${name}`, lines, href: `https://rahy-peru.com/admin-pedidos?pedido=${encodeURIComponent(order.id)}`};
}

/** Nombres legibles de los fallos que más importan; los demás se muestran con su nombre técnico. */
const errorLabels: Record<string, string> = {
  "order_save_failed:database": "Un pedido de la tienda no se pudo guardar",
  "order_save_failed:receipt": "No se pudo subir el comprobante de un pedido",
  "customer_auth_failed": "Un cliente no pudo crear su cuenta o iniciar sesión",
  "Unable to create admin order": "No se pudo registrar un pedido desde el panel",
  "Unable to register payment": "No se pudo registrar un pago",
  "Owner alert email unavailable": "No se pudo enviar un aviso por correo",
};

/** A server failure, with only the event name, a short code and the route: never messages or customer data. */
export function serverErrorAlert(report: {event: string; code: string; route?: string}, occurrences: number, now = new Date()): OwnerAlert {
  const event = clean(report.event, 120) || "Error";
  const what = errorLabels[event] || (event.startsWith("Error no controlado") ? "Una página o función del servidor falló" : event);
  const lines: OwnerAlert["lines"] = [["Qué pasó", what], ["Evento", event], ["Código", clean(report.code, 40) || "UNKNOWN"]];
  if (report.route) lines.push(["Ruta", clean(report.route, 160)]);
  lines.push(["Veces registrado", String(Math.max(1, Math.floor(occurrences)))], ["Último", limaTime(now)]);
  return {subject: `Error en la tienda: ${what}`, lines, href: "https://rahy-peru.com/administrador"};
}

export function ownerAlertEmail(alert: OwnerAlert) {
  const text = [...alert.lines.map(([label, value]) => `${label}: ${value}`), "", `Ver en el panel: ${alert.href}`].join("\n");
  const rows = alert.lines.map(([label, value]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${escapeHtml(label)}</td><td style="padding:4px 0"><b>${escapeHtml(value)}</b></td></tr>`).join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111"><h2 style="font-size:18px">${escapeHtml(alert.subject)}</h2><table>${rows}</table><p><a href="${escapeHtml(alert.href)}">Ver en el panel de RAHY</a></p><p style="color:#888;font-size:12px">Aviso automático solo para el propietario de RAHY Perú.</p></div>`;
  return {to: PRIMARY_OWNER_EMAIL, subject: `RAHY · ${alert.subject}`, text, html};
}
