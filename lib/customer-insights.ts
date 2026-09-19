/**
 * FUNCIÓN PRINCIPAL: Cálculo de indicadores de clientes y ventas para el propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export type InsightCustomer = { id:string; full_name:string; email:string; phone:string; created_at:string };
export type InsightOrder = { customer_id:string|null; total_cents:number; balance_cents:number; status:string; shipping_status:string; items_json:string; created_at:string };
const pendingStart = Date.parse("2026-09-01T00:00:00-05:00");
export function customerInsights(customers:InsightCustomer[], orders:InsightOrder[]) {
  const rows = customers.map(customer => ({...customer, orders:0, pairs:0, amount:0, balance:0, lastOrder:""}));
  const byId = new Map(rows.map(row => [row.id,row]));
  let excluded=0, unlinked=0, malformed=0, pending=0, amount=0, balance=0;
  for(const order of orders) {
    if (/cancelad|anulad|devuelt/i.test(order.status+" "+order.shipping_status)) {excluded++;continue;}
    amount+=Number(order.total_cents);
    const inPendingPeriod = Date.parse(order.created_at) >= pendingStart;
    const pendingBalance = inPendingPeriod ? Math.max(0,Number(order.balance_cents)) : 0;
    balance+=pendingBalance;
    if(inPendingPeriod && !/entregado/i.test(order.shipping_status)) pending++;
    const customer=order.customer_id?byId.get(order.customer_id):undefined;
    if(!customer){unlinked++;continue;}
    customer.orders++;
    customer.amount+=Number(order.total_cents);
    customer.balance+=pendingBalance;
    if(order.created_at>customer.lastOrder)customer.lastOrder=order.created_at;
    try{
      const items:unknown=JSON.parse(order.items_json);
      if(!Array.isArray(items))throw new Error("invalid");
      for(const item of items){
        const quantity=Number(item?.quantity);
        if(Number.isInteger(quantity)&&quantity>0)customer.pairs+=quantity;
        else malformed++;
      }
    }catch{malformed++;}
  }
  return {rows, excluded,unlinked,malformed,pending,amount,balance,
    buyers:rows.filter(row=>row.orders>0).length,
    repeat:rows.filter(row=>row.orders>1).length};
}
