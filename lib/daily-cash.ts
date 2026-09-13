/**
 * FUNCIÓN PRINCIPAL: Cálculo de cobros por fecha de pago y resumen de ventas y saldos por vendedor.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export function limaDay(value: string | Date) {
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return "";
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
export function dailyCash(orders: {id:string;full_name:string;status:string;payments:unknown;seller?:string}[],day:string){
 const entries:{order:string;customer:string;at:string;cents:number;cancelled:boolean;kind:string;seller:string}[]=[];
 let invalid=0;
 for(const order of orders){
  let payments=order.payments;
  if(typeof payments==="string"){try{payments=JSON.parse(payments);}catch{invalid++;continue;}}
  if(payments==null)continue;
  if(!Array.isArray(payments)){invalid++;continue;}
  for(const p of payments){
   if(!p||typeof p.at!=="string"||!limaDay(p.at)||typeof p.amount!=="number"||!Number.isFinite(p.amount)||p.amount<=0){invalid++;continue;}
   if(limaDay(p.at)!==day)continue;
   entries.push({order:order.id,customer:order.full_name,at:p.at,cents:Math.round(p.amount*100),cancelled:/anulad|cancelad/i.test(order.status),kind:p.kind === "Adelanto" ? "Adelanto" : "Abono",seller:order.seller?.trim() || "Sin vendedor"});
  }
 }
 entries.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 return {entries,total:entries.reduce((sum,p)=>sum+p.cents,0),invalid};
}

export function dailySalesSummary(orders:{created_at:string|Date;status:string;total_cents:number;balance_cents?:number;shipping_status?:string;seller?:string;cancelled_at?:string|Date|null}[],day:string,entries:ReturnType<typeof dailyCash>["entries"]) {
 const sales=orders.filter(order=>!order.cancelled_at&&!/anulad|cancelad/i.test(order.status)&&limaDay(order.created_at)===day);
 const sellers=new Map<string,{seller:string;salesCount:number;salesCents:number;collectedCents:number;balanceCents:number;pendingShipping:number}>();
 function row(name:string){if(!sellers.has(name))sellers.set(name,{seller:name,salesCount:0,salesCents:0,collectedCents:0,balanceCents:0,pendingShipping:0});return sellers.get(name)!;}
 for(const order of sales){const summary=row(order.seller?.trim()||"Sin vendedor");summary.salesCount++;summary.salesCents+=order.total_cents;summary.balanceCents+=Math.max(0,order.balance_cents||0);if(order.shipping_status==="Empacado")summary.pendingShipping++;}
 for(const entry of entries)row(entry.seller).collectedCents+=entry.cents;
 const rows=[...sellers.values()].sort((a,b)=>a.seller.localeCompare(b.seller,"es"));
 return {salesCount:sales.length,salesCents:sales.reduce((sum,order)=>sum+order.total_cents,0),balanceCents:rows.reduce((sum,row)=>sum+row.balanceCents,0),pendingShipping:rows.reduce((sum,row)=>sum+row.pendingShipping,0),sellers:rows};
}
