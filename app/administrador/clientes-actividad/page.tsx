/**
 * FUNCIÓN PRINCIPAL: Qué clientes registrados ingresan a la tienda y qué modelos consultan.
 * Solo para el propietario principal. Los visitantes sin cuenta se miden aparte, de forma anónima, en Google Analytics.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import Link from "next/link";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {ownerRequest} from "../../../lib/owner-request";
import {customerIdFromRequest} from "../../../lib/customer-auth";
import {PRIMARY_OWNER_EMAIL} from "../../../lib/owner-access";
import {manualOrderCatalog} from "../../../lib/manual-order-catalog";
import {getDb} from "../../../db";
import {customerActivity} from "../../../db/customer-views";
import "../dashboard.css";
export const dynamic = "force-dynamic";
export const metadata = {title: "Clientes y visitas | RAHY", robots: {index: false, follow: false}};

const models = new Map(manualOrderCatalog.map(product => [product.id, `${product.model} · ${product.code}`]));
const modelName = (id: number) => models.get(id) || `Modelo #${id}`;
const when = (at: string) => new Date(at).toLocaleString("es-PE", {timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short"});

export default async function CustomerActivity() {
  const request = new Request("http://localhost/administrador/clientes-actividad", {headers: await headers()});
  if (!await ownerRequest(request)) redirect("/admin-login");
  const accountId = await customerIdFromRequest(request);
  const rows = accountId ? await getDb()`SELECT email FROM rahy_customers WHERE id=${accountId} LIMIT 1` as {email: string}[] : [];
  const primary = rows[0]?.email.trim().toLowerCase() === PRIMARY_OWNER_EMAIL;
  if (!primary) return <main className="ownerPanel" style={{padding: "32px clamp(16px,5vw,64px)"}}>
    <Link href="/administrador">← Volver al administrador</Link>
    <div className="ownerHeading"><div><h1>Clientes y visitas</h1><span>Esta sección está reservada para la cuenta del propietario principal.</span></div></div>
  </main>;
  const {logins, views, top} = await customerActivity();
  return <main className="ownerPanel" style={{padding: "32px clamp(16px,5vw,64px)"}}>
    <Link href="/administrador">← Volver al administrador</Link>
    <div className="ownerHeading"><div><p>SOLO PROPIETARIO · HORA DE PERÚ</p><h1>Clientes y visitas</h1>
      <span>Clientes con cuenta que ingresaron y los modelos que consultaron. Las visitas sin cuenta se ven de forma anónima en Google Analytics.</span></div></div>
    <section className="ownerStats">
      <article><span>Ingresos recientes</span><strong>{logins.length}</strong><small>Sesiones de clientes registradas</small></article>
      <article><span>Clientes distintos que ingresaron</span><strong>{new Set(logins.map(row => row.email)).size}</strong><small>En los ingresos listados</small></article>
      <article><span>Modelos consultados (30 días)</span><strong>{top.length}</strong><small>Por clientes con sesión iniciada</small></article>
    </section>
    <section className="ownerSection"><h2>Modelos más vistos por clientes (últimos 30 días)</h2>
      {top.length ? <div className="ownerTable" tabIndex={0} role="region" aria-label="Modelos más vistos"><table><thead><tr><th>Modelo</th><th>Veces que lo abrieron</th><th>Clientes distintos</th></tr></thead>
        <tbody>{top.map(row => <tr key={row.product_id}><td>{modelName(row.product_id)}</td><td>{row.views}</td><td>{row.customers}</td></tr>)}</tbody></table></div>
        : <p>Todavía no hay modelos consultados por clientes con sesión iniciada.</p>}
    </section>
    <section className="ownerSection"><h2>Quién vio qué modelo</h2>
      {views.length ? <div className="ownerTable" tabIndex={0} role="region" aria-label="Modelos vistos por cliente"><table><thead><tr><th>Última vez</th><th>Cliente</th><th>Modelo</th><th>Veces ese día</th></tr></thead>
        <tbody>{views.map((row, index) => <tr key={index}><td>{when(row.last_at)}</td><td>{row.name}<br/><small>{row.email}</small></td><td>{modelName(row.product_id)}</td><td>{row.views}</td></tr>)}</tbody></table></div>
        : <p>Todavía no hay registros. Aparecen cuando un cliente con sesión iniciada abre un modelo.</p>}
    </section>
    <section className="ownerSection"><h2>Ingresos de clientes a su cuenta</h2>
      {logins.length ? <div className="ownerTable" tabIndex={0} role="region" aria-label="Ingresos de clientes"><table><thead><tr><th>Fecha</th><th>Cliente</th><th>Dispositivo</th></tr></thead>
        <tbody>{logins.map((row, index) => <tr key={index}><td>{when(row.at)}</td><td>{row.name}<br/><small>{row.email}</small></td><td>{row.device}</td></tr>)}</tbody></table></div>
        : <p>No hay ingresos de clientes registrados.</p>}
    </section>
  </main>;
}
