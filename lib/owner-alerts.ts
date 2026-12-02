/**
 * FUNCIÓN PRINCIPAL: Envío, después de responder, de los avisos por correo al propietario principal.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {after} from "next/server";
import {getDb} from "../db";
import {recoveryEmailConfigured, sendRecoveryEmail} from "./customer-email";
import {customerAccessAlert, newOrderAlert, ownerAlertEmail, type OwnerAlert} from "./owner-alert-message";
import {logServerError} from "./security-log";

/** Sends after the response; a mail failure never blocks a login, a sign-up or a sale. */
export function scheduleOwnerAlert(build: () => Promise<OwnerAlert | null>) {
  try {
    after(async () => {
      try {
        if (!recoveryEmailConfigured()) return;
        const alert = await build();
        if (alert) await sendRecoveryEmail(ownerAlertEmail(alert));
      } catch (cause) { logServerError("Owner alert email unavailable", cause); }
    });
  } catch (cause) { logServerError("Owner alert scheduling unavailable", cause); }
}

/** New account or login of a store customer, looked up after the response. */
export function scheduleCustomerAccessAlert(customerId: string, device: string) {
  scheduleOwnerAlert(async () => {
    const rows = await getDb()`SELECT full_name,email,created_at FROM rahy_customers WHERE id=${customerId} LIMIT 1` as {full_name: string; email: string; created_at: string}[];
    return rows[0] ? customerAccessAlert(rows[0], device) : null;
  });
}

/** A newly registered order, from the store or from the panel. */
export function scheduleNewOrderAlert(orderId: string) {
  scheduleOwnerAlert(async () => {
    const rows = await getDb()`SELECT id,full_name,total_cents,items_json FROM rahy_orders WHERE id=${orderId} LIMIT 1` as {id: string; full_name: string; total_cents: number; items_json: unknown}[];
    return rows[0] ? newOrderAlert(rows[0]) : null;
  });
}
