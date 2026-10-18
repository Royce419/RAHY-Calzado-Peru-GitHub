export type OrderPushKind='order'|'payment'|'receipt';
export type OrderPushMessage={version:1;title:string;body:string;orderId:string;kind:OrderPushKind};
function clean(value:unknown,max:number){return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';}
export function orderPushMessage(order:{id:string;full_name:string;items_json:unknown},kind:OrderPushKind):OrderPushMessage{
 if(!/^[A-Za-z0-9-]{1,80}$/.test(order.id))throw new Error('Pedido inválido para notificación');
 let items=order.items_json;if(typeof items==='string'){try{items=JSON.parse(items);}catch{items=[];}}
 const rows=Array.isArray(items)?items:[];
 const products=rows.slice(0,4).map(item=>{
  if(!item||typeof item!=='object')return '';
  const quantity=Number.isSafeInteger(item.quantity)&&item.quantity>0?item.quantity:1;
  return `${quantity}× ${clean(item.model,55)||'Calzado'}${item.color?` · ${clean(item.color,30)}`:''}${item.size?` · talla ${clean(String(item.size),8)}`:''}`;
 }).filter(Boolean);
 const heading=kind==='order'?'Nueva compra':kind==='receipt'?'Comprobante recibido':'Pago actualizado';
 const name=clean(order.full_name,70)||'Cliente';
 const summary=products.join('; ')+(rows.length>4?`; y ${rows.length-4} productos más`:'');
 const details=summary?`${kind==='order'?'Compró':'Productos'}: ${summary}`:'Abre el pedido para revisar los productos.';
 return {version:1,title:`${name} · ${heading}`,body:`Cliente: ${name}. ${details}`.slice(0,650),orderId:order.id,kind};
}
