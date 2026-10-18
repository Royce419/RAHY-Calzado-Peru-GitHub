import {orderDelay, type OrderPreparation} from './order-operations';
export type AttentionOrder = {id:string;full_name:string;created_at:string|Date;shipping_status:string;balance_status:string;balance_proof_key:string|null;preparation:OrderPreparation|null;status_history:unknown};
export function attentionOrders(orders:AttentionOrder[],now=Date.now()) {
  const groups:{review: {id:string;name:string;href:string}[];prepare:{id:string;name:string;href:string}[];delayed:{id:string;name:string;href:string}[]}={review:[],prepare:[],delayed:[]};
  for(const order of orders){
    const item={id:order.id,name:order.full_name,href:`/admin-pedidos?pedido=${encodeURIComponent(order.id)}`};
    if(order.balance_status==='En revisión'||(order.balance_proof_key&&order.balance_status!=='Confirmado'))groups.review.push(item);
    if(order.shipping_status==='Empacado'&&!order.preparation?.separated)groups.prepare.push(item);
    const history=Array.isArray(order.status_history)?order.status_history.filter((event):event is {status:string;at:string}=>Boolean(event&&typeof event.status==='string'&&typeof event.at==='string')):[];
    if(orderDelay({createdAt:String(order.created_at instanceof Date?order.created_at.toISOString():order.created_at),shippingStatus:order.shipping_status,preparation:order.preparation||{},statusHistory:history},now)?.overdue)groups.delayed.push(item);
  }
  return Object.entries(groups).map(([kind,items])=>({kind,count:items.length,items:items.slice(0,20)}));
}
