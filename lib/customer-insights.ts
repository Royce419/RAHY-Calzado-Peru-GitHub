/**
 * FUNCIÓN PRINCIPAL: Cálculo de indicadores de clientes y ventas para el propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {commercialPeriods,type CommercialOrder} from "./commercial-insights";

export type InsightCustomer = { id:string; full_name:string; email:string; dni?:string; phone:string; created_at:string };
export type InsightOrder = CommercialOrder & {customer_id:string|null;dni?:string;balance_cents:number};
const pendingStart = Date.parse("2026-09-01T00:00:00-05:00");

function validDni(value: unknown) {
  const dni=String(value??"").replace(/\D/g,"");
  return /^\d{8}$/.test(dni)?dni:"";
}

export function customerInsights(customers:InsightCustomer[], orders:InsightOrder[], now=new Date()) {
  const rows = customers.map(customer => ({...customer, orders:0, pairs:0, amount:0, balance:0, lastOrder:""}));
  const byId = new Map(rows.map(row => [row.id,row]));
  const dniCounts=new Map<string,number>();
  for(const row of rows){const dni=validDni(row.dni);if(dni)dniCounts.set(dni,(dniCounts.get(dni)||0)+1);}
  const byDni=new Map<string,(typeof rows)[number]>();
  for(const row of rows){const dni=validDni(row.dni);if(dni&&dniCounts.get(dni)===1)byDni.set(dni,row);}
  const periods=commercialPeriods(orders,now),historic=periods.all;
  let excluded=0, unlinked=0, pending=0, amount=0, balance=0;
  for(const order of orders) {
    if (/cancelad|anulad|devuelt/i.test(order.status+" "+order.shipping_status)) {excluded++;continue;}
    amount+=Number(order.total_cents);
    const inPendingPeriod = Date.parse(order.created_at) >= pendingStart;
    const pendingBalance = inPendingPeriod ? Math.max(0,Number(order.balance_cents)) : 0;
    balance+=pendingBalance;
    if(inPendingPeriod && !/entregado/i.test(order.shipping_status)) pending++;
    let orderPairs=0;
    try{
      const items:unknown=JSON.parse(order.items_json);
      if(!Array.isArray(items))throw new Error("invalid");
      for(const item of items){
        const quantity=Number(item?.quantity);
        if(!Number.isInteger(quantity)||quantity<=0)continue;
        orderPairs+=quantity;
      }
    }catch{}

    // Historic orders predate account linking. Exact, unique DNI matches make
    // those purchases useful in analytics without mutating production data.
    const customer=(order.customer_id?byId.get(order.customer_id):undefined)||byDni.get(validDni(order.dni));
    if(!customer){unlinked++;continue;}
    customer.orders++;
    customer.amount+=Number(order.total_cents);
    customer.balance+=pendingBalance;
    if(order.created_at>customer.lastOrder)customer.lastOrder=order.created_at;
    customer.pairs+=orderPairs;
  }
  return {rows,excluded,unlinked,pending,amount,balance,malformed:historic.malformed,
    pairs:historic.pairs,includedOrders:historic.includedOrders,topProducts:historic.topProducts,topDestinations:historic.topDestinations,commercialPeriods:periods,
    buyers:rows.filter(row=>row.orders>0).length,
    repeat:rows.filter(row=>row.orders>1).length};
}
