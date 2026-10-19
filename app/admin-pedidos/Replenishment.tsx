/**
 * FUNCIÓN PRINCIPAL: Consulta sugerencias de reposición a partir de ventas, stock y cobertura elegida.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect,useState } from "react";
import type { replenishmentReport } from "../../lib/replenishment";
type Report=ReturnType<typeof replenishmentReport>;

export default function Replenishment({refreshToken}:{refreshToken:number}) {
  const [open,setOpen]=useState(false),[days,setDays]=useState(30),[coverage,setCoverage]=useState(14);
  const [retry,setRetry]=useState(0);
  const requestKey=JSON.stringify([days,coverage,retry,refreshToken]);
  const [result,setResult]=useState<{key:string;report:Report|null;error:string}|null>(null);
  const loading=open&&result?.key!==requestKey;
  const report=result?.key===requestKey?result.report:null;
  const error=result?.key===requestKey?result.error:"";
  useEffect(()=>{
    if (!open) return;
    const controller=new AbortController();
    void (async()=>{
      try {
        const response=await fetch(`/api/admin/inventory/replenishment?days=${days}&coverage=${coverage}`,{cache:"no-store",signal:controller.signal});
        const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo cargar la reposición.");
        if(!controller.signal.aborted)setResult({key:requestKey,report:data,error:""});
      }catch(cause){if(!controller.signal.aborted)setResult({key:requestKey,report:null,error:cause instanceof Error?cause.message:"No se pudo cargar la reposición."});}
    })();return()=>controller.abort();
  },[open,days,coverage,requestKey]);
  return <section className="dailyCashPanel replenishmentPanel"><div className="dailyCashHeading"><div><h2>Lista de reposición</h2><p>Compara los pares vendidos con el stock registrado por modelo, color y talla.</p></div><button type="button" aria-expanded={open} onClick={()=>{setOpen(value=>!value);setRetry(value=>value+1);}}>{open?"Ocultar reposición":"Ver qué reponer"}</button></div>
    {open&&<><div className="saleDateControls"><label>Ventas de los últimos<select value={days} onChange={event=>setDays(Number(event.target.value))}>{[7,30,60,90].map(value=><option key={value} value={value}>{value} días</option>)}</select></label><label>Días de stock a cubrir<input type="number" min={1} max={90} value={coverage} onChange={event=>setCoverage(Math.max(1,Math.min(90,Math.round(Number(event.target.value))||1)))}/></label><button type="button" disabled={loading} onClick={()=>setRetry(value=>value+1)}>Actualizar reposición</button></div>
      <p>La sugerencia usa el promedio de ventas del periodo y descuenta el stock disponible. No incluye pedidos anulados ni retornados. Si falta registrar stock, se indica sin suponer que sea cero.</p>
      {loading&&<p role="status">Calculando reposición…</p>}{error&&<p role="alert">{error}</p>}
      {report&&<><p><b>{report.rows.reduce((sum,row)=>sum+(row.suggested||0),0)} pares sugeridos</b> · Ventas del {report.since.split("-").reverse().join("/")} al {report.through.split("-").reverse().join("/")}</p>
        {report.rows.length?<div className="warehouseTableWrap"><table><thead><tr><th>Modelo</th><th>Color</th><th>Talla</th><th>Vendidos</th><th>Stock</th><th>Reponer</th></tr></thead><tbody>{report.rows.map(row=><tr key={`${row.productId}-${row.color}-${row.size}`}><td><b>{row.code} · {row.model}</b><small>{row.gender}</small></td><td>{row.color}</td><td>{row.size}</td><td>{row.sold}</td><td>{row.stock===null?"Sin registrar":row.stock}</td><td><b>{row.suggested===null?"Registrar stock":`${row.suggested} pares`}</b></td></tr>)}</tbody></table></div>:<p>No hay ventas de calzados identificados en este periodo.</p>}
        {report.incomplete>0&&<p>Hay {report.incomplete} registros históricos incompletos que no se pueden comparar con el inventario.</p>}
      </>}
    </>}
  </section>;
}
