/**
 * FUNCIÓN PRINCIPAL: Reglas de separación, revisión, demora, siguiente acción y enlaces internos del pedido.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export type OrderPreparation = { separated?: boolean; at?: string; by?: string; version?: number; checked?: number[]; checkedAt?: string; checkedBy?: string };

export function validReviewQuantities(products: {quantity:number}[], counts: unknown): counts is number[] {
  return products.length > 0 && Array.isArray(counts) && counts.length === products.length && counts.every((count,index)=>
    Number.isInteger(count) && count >= 0 && Number.isInteger(Number(products[index]?.quantity)) && Number(products[index]?.quantity)>0 && count <= Number(products[index]?.quantity));
}

export function dispatchReady(products: {quantity:number}[], preparation?: OrderPreparation) {
  return Boolean(preparation?.separated && validReviewQuantities(products,preparation.checked) && preparation.checked.every((count,index)=>count===Number(products[index]?.quantity)));
}

export function nextOrderAction(order:{balance:number; balanceStatus:string; balanceProofReceived:boolean; shippingStatus:string; products:{quantity:number}[]; preparation?:OrderPreparation}) {
  if (order.balanceStatus === "En revisión" || (order.balanceProofReceived && order.balanceStatus !== "Confirmado")) return {kind:"review",label:"Revisar pago",tab:1};
  if (order.shippingStatus === "Empacado") {
    if (!order.preparation?.separated) return {kind:"separate",label:"Marcar separado",tab:2};
    if (!dispatchReady(order.products,order.preparation)) return {kind:"check",label:"Revisar pares",tab:2};
    return {kind:"ship",label:"Registrar envío",tab:2};
  }
  if (order.shippingStatus === "En destino") return order.balance > 0 ? {kind:"payment",label:"Registrar pago",tab:1} : {kind:"deliver",label:"Confirmar entrega",tab:2};
  if (order.shippingStatus === "Enviado") return {kind:"track",label:"Actualizar envío",tab:2};
  if (order.shippingStatus === "Retornado") return {kind:"return",label:"Revisar retorno",tab:2};
  return order.balance > 0 ? {kind:"payment",label:"Registrar pago",tab:1} : {kind:"detail",label:"Ver pedido",tab:0};
}

const dayFormat = new Intl.DateTimeFormat("en-CA",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"});
export function orderDelay(order:{createdAt:string;shippingStatus:string;preparation?:OrderPreparation;statusHistory:{status:string;at:string}[]},now:number,warehouseDays=2,transitDays=5) {
  if (!["Empacado","Enviado"].includes(order.shippingStatus)) return null;
  const transit = order.shippingStatus === "Enviado";
  const stage = transit ? "En tránsito" : order.preparation?.separated ? "Espera de despacho" : "Por separar";
  const event = order.statusHistory.filter(event=>event.status === "Envío: Enviado" && Number.isFinite(Date.parse(event.at)) && Date.parse(event.at)<=now).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];
  const since = transit ? event?.at : order.preparation?.at || order.createdAt;
  if (!since || !Number.isFinite(Date.parse(since))) return {stage,days:null,overdue:false};
  const days = Math.max(0,Math.round((Date.parse(dayFormat.format(new Date(now)))-Date.parse(dayFormat.format(new Date(since))))/86400000));
  return {stage,days,overdue:days >= (transit?transitDays:warehouseDays)};
}

export function orderReference(value: unknown): string {
  return typeof value === "string" && /^[A-Za-z0-9-]{1,80}$/.test(value) ? value : "";
}

export function adminOrderLink(id: string): string {
  const reference = orderReference(id);
  return reference ? `/admin-pedidos?pedido=${encodeURIComponent(reference)}` : "/admin-pedidos";
}
