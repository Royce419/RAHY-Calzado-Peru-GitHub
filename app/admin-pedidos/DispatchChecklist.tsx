/**
 * FUNCIÓN PRINCIPAL: Revisión de las cantidades de cada calzado antes de autorizar el despacho.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useState } from "react";
import type { AdminOrder } from "./AdminOrders";
import { dispatchReady, validReviewQuantities } from "../../lib/order-operations";

export default function DispatchChecklist({order,busy,onSave}:{order:AdminOrder;busy:boolean;onSave:(counts:number[])=>Promise<void>}) {
  const [counts,setCounts]=useState<number[]>(()=>validReviewQuantities(order.products,order.preparation?.checked)?[...order.preparation!.checked!]:order.products.map(()=>0));
  const total=order.products.reduce((sum,item)=>sum+item.quantity,0),checked=counts.reduce((sum,count)=>sum+(Number.isFinite(count)?count:0),0);
  const valid=validReviewQuantities(order.products,counts);
  return <div className="orderManageField orderManageWide dispatchChecklist"><h4>Revisión de calzados antes de despachar</h4>
    <p>Comprueba el modelo, color y talla de cada par. Indica cuántos revisaste y guarda la revisión.</p>
    {!order.preparation?.separated&&<p>Primero marca el pedido como separado en almacén.</p>}
    {order.products.map((item,index)=><label key={index} className="dispatchItem">{item.image&&<img src={item.image} alt="" width={64} height={64}/>}<span><b>{item.code} · {item.model}</b><small>{item.color} · Talla {item.size} · {item.quantity} pares</small></span><span>Pares revisados<input type="number" min={0} max={item.quantity} step={1} disabled={busy||!order.preparation?.separated} value={Number.isNaN(counts[index])?"":counts[index]} aria-label={`Pares revisados de ${item.model}, ${item.color}, talla ${item.size}`} onChange={event=>setCounts(current=>current.map((count,i)=>i===index?event.target.valueAsNumber:count))}/></span></label>)}
    <p role="status">{checked} de {total} pares revisados en este formulario. {dispatchReady(order.products,order.preparation)?"Revisión completa guardada; puedes despachar.":"Falta guardar la revisión completa para habilitar el envío."}</p>
    <button type="button" disabled={busy||!valid||!order.preparation?.separated} onClick={()=>void onSave(counts)}>Guardar revisión de pares</button>
    {order.preparation?.checkedAt&&<small>Última revisión: {order.preparation.checkedBy} · {new Intl.DateTimeFormat("es-PE",{dateStyle:"short",timeStyle:"short",timeZone:"America/Lima"}).format(new Date(order.preparation.checkedAt))}</small>}
  </div>;
}
