export type BusinessItem={productId:number;model:string;color:string;size:number;quantity:number;price:number;image?:string;code?:string};
export type BusinessOrder={id:string;createdAt:string;fullName:string;dni:string;agency:string;items:BusinessItem[];snapshot:string;totalCents:number;balanceCents:number;shippingStatus:string;status:string};
export type OrderFinance={order_id:string;items_snapshot:string;unit_costs:number[];shipping_cents:number;expenses_cents:number;discount_cents:number;version:number;updated_at:string};
export type PostSale={id:string;order_id:string;kind:'Cambio'|'Devolución';status:'Abierto'|'Resuelto'|'Cancelado';source_items:string;source_index:number;quantity:number;returned_item:BusinessItem;replacement:(BusinessItem & {costCents:number})|null;restock:boolean;refund_cents:number;extra_cents:number;reason:string;reference:string;tracking_number:string;created_at:string;resolved_at:string|null;version:number;resolution_note:string};
export function moneyCents(value:unknown):number {
 if(typeof value!=='string'&&typeof value!=='number')throw new Error('Ingresa un importe válido.');
 const text=String(value).trim();
 if(!/^\d+(\.\d{1,2})?$/.test(text))throw new Error('Usa importes positivos o cero, con hasta dos decimales.');
 const cents=Math.round(Number(text)*100);
 if(!Number.isSafeInteger(cents)||cents>100000000)throw new Error('El importe supera el límite.');
 return cents;
}
export function parseBusinessItems(snapshot:string):BusinessItem[]{
 try{const items:unknown=JSON.parse(snapshot);if(!Array.isArray(items))return [];
 return items.map(item=>({...item,productId:Number(item.productId),size:Number(item.size),quantity:Number(item.quantity),price:Number(item.price)}));}catch{return [];}
}
export function validBusinessItem(item:BusinessItem){return Number.isInteger(item.productId)&&item.productId>0&&typeof item.model==='string'&&typeof item.color==='string'&&Boolean(item.color)&&Number.isFinite(item.size)&&item.size>=30&&item.size<=50&&Number.isInteger(item.quantity)&&item.quantity>0&&Number.isFinite(item.price)&&item.price>0;}
export function postSaleAmounts(item:BusinessItem,quantity:number,replacement:BusinessItem|null){
 if(!validBusinessItem(item)||!Number.isInteger(quantity)||quantity<1||quantity>100||quantity>item.quantity)throw new Error('Revisa el calzado y la cantidad devuelta.');
 const original=Math.round(item.price*100)*quantity;
 const next=replacement?Math.round(replacement.price*100)*quantity:0;
 if(!Number.isSafeInteger(original)||!Number.isSafeInteger(next)||original>2147483647||next>2147483647||next<0)throw new Error('Revisa el precio y la cantidad del reemplazo.');
 return {refundCents:Math.max(0,original-next),extraCents:Math.max(0,next-original)};
}
export function orderProfit(order:BusinessOrder,finance:OrderFinance|undefined,cases:PostSale[]){
 const settled=cases.filter(row=>row.order_id===order.id&&row.status==='Resuelto');
 const refundCents=settled.reduce((sum,row)=>sum+row.refund_cents,0),extraCents=settled.reduce((sum,row)=>sum+row.extra_cents,0);
 const netSalesCents=order.totalCents+extraCents-refundCents;
 const ready=Boolean(finance&&finance.items_snapshot===order.snapshot&&order.items.length&&finance.unit_costs.length===order.items.length&&finance.unit_costs.every(value=>Number.isSafeInteger(value)&&value>=0)&&order.items.every(validBusinessItem)&&settled.every(row=>row.source_items===order.snapshot));
 if(!ready||!finance)return {ready:false,netSalesCents,refundCents,extraCents,costCents:null,profitCents:null};
 let costCents=order.items.reduce((sum,item,index)=>sum+finance.unit_costs[index]*item.quantity,0);
 for(const row of settled){if(row.restock)costCents-=finance.unit_costs[row.source_index]*row.quantity;if(row.replacement)costCents+=row.replacement.costCents*row.quantity;}
 // Discounts are already included in the agreed order total. Never subtract twice.
 const profitCents=netSalesCents-costCents-finance.shipping_cents-finance.expenses_cents;
 return {ready:true,netSalesCents,refundCents,extraCents,costCents,profitCents};
}
export type PostSaleCashEntry=Pick<PostSale,'id'|'order_id'|'kind'|'status'|'resolved_at'|'refund_cents'|'extra_cents'>;
export function postSaleCash(cases:PostSaleCashEntry[],day:string){
 const dayOf=(value:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
 const entries=cases.filter(row=>row.status==='Resuelto'&&row.resolved_at&&dayOf(row.resolved_at)===day);
 const refunds=entries.reduce((sum,row)=>sum+row.refund_cents,0),extra=entries.reduce((sum,row)=>sum+row.extra_cents,0);
 return {entries,refunds,extra,net:extra-refunds};
}
