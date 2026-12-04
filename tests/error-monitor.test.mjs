import assert from "node:assert/strict";
import test from "node:test";
import { clientErrorSection } from "../lib/client-error.ts";
import { logServerError, reportServerError, setServerErrorReporter } from "../lib/security-log.ts";
import { serverErrorAlert, ownerAlertEmail } from "../lib/owner-alert-message.ts";
import { ALERT_INTERVAL_MS, claimErrorAlert } from "../lib/error-alerts.ts";

test("las pantallas con error se agrupan en una lista fija de secciones", () => {
  assert.equal(clientErrorSection("/"), "/");
  assert.equal(clientErrorSection("/modelo/180-raptor?x=1"), "/modelo");
  assert.equal(clientErrorSection("/MIS-PEDIDOS#a"), "/mis-pedidos");
  for (const value of ["/cualquier-cosa", "modelo", "//evil.test", 7, null, "/" + "a".repeat(400)]) assert.equal(clientErrorSection(value), "/otra");
});

test("el log avisa al monitor sin pasarle el mensaje del error y nunca falla por él", () => {
  const reports = [];
  const original = console.error; console.error = () => {};
  try {
    setServerErrorReporter(report => reports.push(report));
    logServerError("Unable to register payment", Object.assign(new Error("postgres://user:secret@host"), { code: "57P01" }));
    logServerError("Unable to register payment", new Error("sin código"));
    assert.deepEqual(reports, [{ event: "Unable to register payment", code: "57P01" }, { event: "Unable to register payment", code: "UNKNOWN" }]);
    setServerErrorReporter(() => { throw new Error("monitor caído"); });
    assert.doesNotThrow(() => reportServerError({ event: "x", code: "Y" }));
  } finally { setServerErrorReporter(undefined); console.error = original; }
});

test("el correo de error explica qué pasó sin datos del cliente", () => {
  const alert = serverErrorAlert({ event: "order_save_failed:database", code: "08006", route: "/api/orders" }, 3, new Date("2026-12-03T15:00:00Z"));
  assert.equal(alert.subject, "Error en la tienda: Un pedido de la tienda no se pudo guardar");
  assert.deepEqual(Object.fromEntries(alert.lines).Ruta, "/api/orders");
  assert.equal(Object.fromEntries(alert.lines)["Veces registrado"], "3");
  const email = ownerAlertEmail(serverErrorAlert({ event: "<script>", code: "X" }, 1));
  assert.doesNotMatch(email.html, /<script>/);
});

test("sin base de datos avisa una sola vez cada 6 horas por tipo de error", async () => {
  const report = { event: "Prueba memoria " + Math.random(), code: "X", route: "/" };
  const now = Date.now();
  assert.equal(await claimErrorAlert(report, null, now), 1);
  assert.equal(await claimErrorAlert(report, null, now + 1000), null);
  assert.equal(await claimErrorAlert({ ...report, route: "/modelo" }, null, now + 1000), 1, "otra ruta es otro aviso");
  assert.equal(await claimErrorAlert(report, null, now + ALERT_INTERVAL_MS + 1), 1);
});

test("con base de datos cuenta cada error y reserva el aviso de forma atómica", async () => {
  const { PGlite } = await import(process.env.PGLITE_TEST_MODULE || "@electric-sql/pglite");
  const db = new PGlite();
  const sql = (parts, ...values) => db.query(parts.reduce((text, part, i) => text + (i ? "$" + i : "") + part, ""), values).then(result => result.rows);
  sql.query = (text, values = []) => db.query(text, values).then(result => result.rows);
  const report = { event: "Unable to create admin order", code: "08006" };
  const results = await Promise.all([claimErrorAlert(report, sql), claimErrorAlert(report, sql), claimErrorAlert(report, sql)]);
  assert.equal(results.filter(value => value !== null).length, 1, "solo un correo aunque fallen varias peticiones a la vez");
  const [row] = await sql`SELECT occurrences,alerted_at FROM rahy_error_events`;
  assert.equal(row.occurrences, 3);
  await sql`UPDATE rahy_error_events SET alerted_at=NOW() - interval '7 hours'`;
  assert.equal(await claimErrorAlert(report, sql), 4, "pasadas 6 horas vuelve a avisar con el total");
  await db.close();
});
