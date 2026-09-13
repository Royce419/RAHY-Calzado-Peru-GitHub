/**
 * FUNCIÓN PRINCIPAL: Consulta administrativa del historial y de los pedidos anulados.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import Link from "next/link";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {isAdminRequest} from "../../../lib/admin-auth";
import {ensureOrderAudit} from "../../../lib/order-audit";
import {getDb} from "../../../db";
import "../../administrador/dashboard.css";
export const dynamic="force-dynamic";
export default async function AuditPage({searchParams}:{searchParams:Promise<{id?:string}>}){
 if(!await isAdminRequest(new Request("http://localhost/admin-pedidos/historial",{headers:await headers()})))redirect("/admin-login");
 await ensureOrderAudit();const sql=getDb();const id=(await searchParams).id?.trim().slice(0,80)||"";
 const events=await sql`SELECT order_id,at,actor,action,before_data,after_data FROM rahy_order_audit WHERE (${id}='' OR order_id=${id}) ORDER BY id DESC LIMIT 100`;
 const cancelled=await sql`SELECT id,full_name,cancelled_at,cancellation_reason,total_cents,balance_cents FROM rahy_orders WHERE cancelled_at IS NOT NULL AND (${id}='' OR id=${id}) ORDER BY cancelled_at DESC LIMIT 100`;
 return <main className="ownerPanel" style={{padding:"32px clamp(16px,5vw,64px)"}}><Link href="/admin-pedidos">← Volver a pedidos</Link><h1 style={{marginTop:24}}>Historial y anulaciones</h1><form className="ownerFilters"><label>Número exacto de pedido<input name="id" defaultValue={id} placeholder="Buscar pedido"/></label><button>Buscar</button></form><p>Últimos 100 eventos. Los cambios anteriores a la activación no tienen autor identificado.</p><section className="ownerSection"><h2>Pedidos anulados</h2>{!cancelled.length&&<p>No hay anulaciones para esta búsqueda.</p>}{cancelled.map(row=><article key={row.id} style={{paddingBlock:16,borderBottom:"1px solid #ddd"}}><b>{row.id} · {row.full_name}</b><p>{row.cancellation_reason}</p><small>Total registrado: S/ {(row.total_cents/100).toFixed(2)} · Saldo al anular: S/ {(row.balance_cents/100).toFixed(2)}. Los pagos conservados deben revisarse antes de cualquier reembolso.</small></article>)}</section><section className="ownerSection"><h2>Cambios registrados</h2>{!events.length&&<p>Aún no hay cambios registrados.</p>}{events.map((event,index)=>{const before=event.before_data||{},after=event.after_data||{};const changed=Object.keys(after).filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]));return <details key={index} style={{paddingBlock:14,borderBottom:"1px solid #ddd"}}><summary>{event.order_id} · {event.action} · {event.actor?.name||"Sistema"} · {new Date(event.at).toLocaleString("es-PE",{timeZone:"America/Lima"})}</summary><div className="ownerTable"><table><thead><tr><th>Campo</th><th>Antes</th><th>Después</th></tr></thead><tbody>{changed.map(key=><tr key={key}><td>{key.replaceAll("_"," ")}</td><td style={{whiteSpace:"normal",overflowWrap:"anywhere"}}>{String(before[key]??"—")}</td><td style={{whiteSpace:"normal",overflowWrap:"anywhere"}}>{String(after[key]??"—")}</td></tr>)}</tbody></table></div></details>;})}</section></main>;
}
