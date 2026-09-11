"use client";
import Link from "next/link";
import { useState } from "react";
import type { customerInsights } from "../../lib/customer-insights";
const money=(cents:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(cents/100);
const date=(value:string)=>value?new Intl.DateTimeFormat("es-PE",{timeZone:"America/Lima"}).format(new Date(value)):"—";
export default function Dashboard({data}:{data:ReturnType<typeof customerInsights>}){
 const [search,setSearch]=useState(""),[filter,setFilter]=useState("all"),[page,setPage]=useState(1);
 const rows=data.rows.filter(row=>(row.full_name+" "+row.email+" "+row.phone).toLowerCase().includes(search.toLowerCase())&&(filter==="all"||filter==="buyers"&&row.orders>0||filter==="repeat"&&row.orders>1||filter==="none"&&row.orders===0));
 const ranked=[...data.rows].filter(row=>row.pairs>0).sort((a,b)=>b.pairs-a.pairs||b.amount-a.amount).slice(0,10);
 const pages=Math.max(1,Math.ceil(rows.length/20));
 return <main className="ownerPanel">
  <header><div><Link href="/">← Volver a la tienda</Link><p>RAHY PERÚ · ADMINISTRACIÓN</p><h1>Tu negocio, de un vistazo.</h1><span>Clientes y pedidos · Historial completo</span></div><a className="ownerAction" href="/admin-pedidos">Gestionar pedidos →</a></header>
  <section className="ownerStats">{[
   ["Clientes registrados",data.rows.length],["Clientes con pedidos",data.buyers],["Compradores recurrentes",data.repeat],
   ["Valor de pedidos",money(data.amount)],["Saldo pendiente",money(data.balance)],["Pedidos sin entregar",data.pending],
  ].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</section>
  <p className="ownerNote">El valor corresponde a pedidos registrados, no a cobros confirmados. Se excluyen cancelados, anulados y devueltos ({data.excluded}). Los pedidos sin cliente vinculado ({data.unlinked}) cuentan en los totales, pero no en el ranking.</p>
  {data.malformed>0&&<p role="status">Hay cantidades incompletas en algunos pedidos; el ranking puede mostrar menos pares.</p>}
  <section className="ownerSection"><h2>Clientes que más pares piden</h2><p>Ranking por cantidad acumulada, sin clasificarlos automáticamente como mayoristas.</p>
  <div className="ownerTable"><table><thead><tr><th>Cliente</th><th>Pares</th><th>Pedidos</th><th>Valor de pedidos</th></tr></thead><tbody>{ranked.map((row,i)=><tr key={row.id}><td><b>{i+1}. {row.full_name}</b><small>{row.email}</small></td><td>{row.pairs}</td><td>{row.orders}</td><td>{money(row.amount)}</td></tr>)}</tbody></table></div>{!ranked.length&&<p>Aún no hay pedidos con cantidades para mostrar.</p>}</section>
  <section className="ownerSection"><h2>Clientes registrados</h2><div className="ownerFilters"><label>Buscar cliente<input placeholder="Nombre, correo o teléfono" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label><label>Mostrar<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="all">Todos</option><option value="buyers">Con pedidos</option><option value="repeat">Con más de un pedido</option><option value="none">Sin pedidos</option></select></label></div>
  <p>{rows.length} clientes encontrados</p><div className="ownerTable"><table><thead><tr><th>Cliente</th><th>Teléfono</th><th>Registro</th><th>Pedidos / pares</th><th>Valor</th><th>Saldo</th><th>Último pedido</th></tr></thead><tbody>{rows.slice((page-1)*20,page*20).map(row=><tr key={row.id}><td><b>{row.full_name}</b><small>{row.email}</small></td><td>{row.phone}</td><td>{date(row.created_at)}</td><td>{row.orders} / {row.pairs}</td><td>{money(row.amount)}</td><td>{money(row.balance)}</td><td>{date(row.lastOrder)}</td></tr>)}</tbody></table></div>{!rows.length&&<p>No hay clientes que coincidan con la búsqueda.</p>}
  <nav aria-label="Páginas de clientes"><button disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</button><span>{page} de {pages}</span><button disabled={page>=pages} onClick={()=>setPage(page+1)}>Siguiente</button></nav></section>
 </main>;
}
