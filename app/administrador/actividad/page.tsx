/**
 * FUNCIÓN PRINCIPAL: Consulta del registro de actividad y cambios administrativos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import Link from "next/link";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {ownerRequest} from "../../../lib/owner-request";
import {getDb,ensureOrdersTable} from "../../../db";
import {listPostSaleMovements} from "../../../db/business";
import {postSaleCash} from "../../../lib/order-business";
import {dailyCash,limaDay} from "../../../lib/daily-cash";
import "../dashboard.css";
export const dynamic="force-dynamic";
export const metadata={title:"Actividad y caja | RAHY",robots:{index:false,follow:false}};
const money=(cents:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(cents/100);
export default async function Activity({searchParams}:{searchParams:Promise<{day?:string}>}){
 if(!await ownerRequest(new Request("http://localhost/administrador/actividad",{headers:await headers()})))redirect("/admin-login");
 const requested=(await searchParams).day||"";
 const day=/^\d{4}-\d{2}-\d{2}$/.test(requested)&&limaDay(`${requested}T12:00:00-05:00`)===requested?requested:limaDay(new Date());
 await ensureOrdersTable();const sql=getDb();
 const [orders,events,movements]=await Promise.all([
  sql`SELECT id,full_name,status,payments FROM rahy_orders WHERE payments IS NOT NULL AND payments <> '[]'::jsonb`,
  sql`SELECT id,order_id,at,actor,action FROM rahy_order_audit WHERE at >= (${day}::date::timestamp AT TIME ZONE 'America/Lima') AND at < ((${day}::date+1)::timestamp AT TIME ZONE 'America/Lima') ORDER BY id DESC LIMIT 100`.catch(error=>{if(error.code==='42P01')return [];throw error;}),
  listPostSaleMovements()
 ]);
 const postSale=postSaleCash(movements,day);
 const cash=dailyCash(orders as {id:string;full_name:string;status:string;payments:unknown}[],day);
 return <main className="ownerPanel" style={{padding:"32px clamp(16px,5vw,64px)"}}>
 <Link href="/administrador">← Volver al administrador</Link> · <Link href="/administrador/calzados">◈ <span>Calzados</span></Link><Link href="/administrador/cotizaciones">Cotizaciones →</Link>
 <div className="ownerHeading"><div><p>CONTROL DIARIO · HORA DE PERÚ</p><h1>Actividad y caja</h1><span>Consulta los abonos registrados y los cambios del equipo.</span></div></div>
 <form className="ownerFilters"><label>Fecha<input type="date" name="day" defaultValue={day} required/></label><button className="ownerAction" type="submit">Consultar</button></form>
 <section className="ownerStats"><article><span>Abonos registrados</span><strong>{money(cash.total)}</strong><small>Importes del registro de pagos</small></article><article><span>Movimientos de pago</span><strong>{cash.entries.length}</strong><small>En la fecha seleccionada</small></article><article><span>Actividad reciente</span><strong>{events.length}</strong><small>Se muestran hasta 100 cambios del día</small></article></section>
 <section className="ownerStats"><article><span>Diferencias cobradas en postventa</span><strong>{money(postSale.extra)}</strong></article><article><span>Reembolsos de postventa</span><strong>{money(postSale.refunds)}</strong></article><article><span>Neto de movimientos</span><strong>{money(cash.total+postSale.net)}</strong></article></section><section className="ownerSection"><h2>Movimientos de postventa</h2><Link href="/administrador/postventa">Ver cambios y devoluciones →</Link><div className="ownerTable"><table><thead><tr><th>Pedido</th><th>Tipo</th><th>Cobrado</th><th>Reembolsado</th></tr></thead><tbody>{postSale.entries.map(row=><tr key={row.id}><td>{row.order_id}</td><td>{row.kind}</td><td>{money(row.extra_cents)}</td><td>{money(row.refund_cents)}</td></tr>)}</tbody></table></div></section><section className="ownerSection"><h2>Detalle de caja</h2><p>Este reporte suma abonos con monto y fecha registrados. No incluye adelantos sin movimiento de pago ni calcula ingresos a partir del saldo. No es una conciliación bancaria; el neto incorpora las diferencias y los reembolsos resueltos en postventa.</p>
 {cash.invalid>0&&<p role="status">Hay {cash.invalid} registros incompletos que no se sumaron.</p>}
 <div className="ownerTable" tabIndex={0} role="region" aria-label="Abonos del día"><table><thead><tr><th>Hora</th><th>Pedido / cliente</th><th>Importe</th><th>Revisión</th></tr></thead><tbody>{cash.entries.map((p,i)=><tr key={i}><td>{new Date(p.at).toLocaleTimeString("es-PE",{timeZone:"America/Lima"})}</td><td>{p.order}<small>{p.customer}</small></td><td>{money(p.cents)}</td><td>{p.cancelled?"Pedido anulado: revisar devolución":"Abono registrado"}</td></tr>)}</tbody></table></div>{!cash.entries.length&&<p>No hay abonos fechados para este día.</p>}</section>
 <section className="ownerSection"><h2>Actividad del equipo</h2><p>Solo se muestran cambios posteriores a la activación del historial. Los accesos compartidos no identifican a una persona.</p><div className="ownerTable" tabIndex={0} role="region" aria-label="Actividad del día"><table><thead><tr><th>Hora</th><th>Responsable</th><th>Acción</th><th>Pedido</th></tr></thead><tbody>{events.map(e=><tr key={e.id}><td>{new Date(e.at).toLocaleTimeString("es-PE",{timeZone:"America/Lima"})}</td><td>{e.actor?.name||"Origen no identificado"}</td><td>{e.action}</td><td><Link href={`/admin-pedidos/historial?id=${encodeURIComponent(e.order_id)}`}>{e.order_id} →</Link></td></tr>)}</tbody></table></div>{!events.length&&<p>No hay cambios registrados para este día.</p>}</section>
 </main>;
}
