/** Preparación fiscal de ventas. Los borradores no son comprobantes SUNAT. */
export type TaxTreatment = 'gravado' | 'exonerado' | 'inafecto';
export type BillingSource = {id:string; full_name:string; dni:string; items_json:string; total_cents:number; status:string; cancelled_at?:Date|string|null};
export type BillingLine = {description:string; quantity:number; unitPriceCents:number; totalCents:number; baseCents:number; igvCents:number};
export type BillingDraft = {documentType:'01'|'03'; buyerDocument:string; buyerName:string; buyerAddress:string; taxTreatment:TaxTreatment; currency:'PEN'; lines:BillingLine[]; totalCents:number; baseCents:number; igvCents:number};
export class BillingValidationError extends Error {}
function fail(message:string):never {throw new BillingValidationError(message);}
function text(value:unknown,max:number,label:string){
 if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail(`Revisa ${label}.`);
 return value.trim();
}
export function validRuc(value:string){
 if(!/^\d{11}$/.test(value)||!['10','15','16','17','20'].includes(value.slice(0,2)))return false;
 const sum=[5,4,3,2,7,6,5,4,3,2].reduce((total,weight,index)=>total+Number(value[index])*weight,0);
 return Number(value[10])===(11-sum%11)%10;
}
export function billingLines(order:BillingSource,tax:TaxTreatment){
 if(order.status==='Anulado'||order.cancelled_at)fail('El pedido está anulado.');
 if(!['gravado','exonerado','inafecto'].includes(tax))fail('Selecciona la afectación del IGV.');
 let items:unknown;try{items=JSON.parse(order.items_json);}catch{fail('Los productos del pedido no se pueden leer.');}
 if(!Array.isArray(items)||!items.length||items.length>200)fail('Revisa los productos del pedido.');
 const lines:BillingLine[]=items.map((item)=>{
  if(!item||typeof item!=='object')fail('Hay un producto incompleto.');
  const {quantity,price,model,color,size}=item;
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10000||typeof price!=='number'||!Number.isFinite(price)||price<=0)fail('Cada producto necesita una cantidad entera y un precio válido.');
  const unitPriceCents=Math.round(price*100);
  if(Math.abs(price*100-unitPriceCents)>0.000001)fail('Los precios deben tener como máximo dos decimales.');
  const totalCents=unitPriceCents*quantity;
  if(!Number.isSafeInteger(totalCents)||totalCents>2147483647)fail('El importe del producto es demasiado alto.');
  const baseCents=tax==='gravado'?Math.round(totalCents*100/118):totalCents;
  const description=[text(model,200,'el modelo'),typeof color==='string'?color.slice(0,80):'',size!=null?`Talla ${String(size).slice(0,12)}`:''].filter(Boolean).join(' · ');
  return {description,quantity,unitPriceCents,totalCents,baseCents,igvCents:totalCents-baseCents};
 });
 const totalCents=lines.reduce((sum,line)=>sum+line.totalCents,0);
 if(!Number.isSafeInteger(order.total_cents)||totalCents!==order.total_cents||totalCents>2147483647)fail('Los precios de los productos no coinciden con el total del pedido. Corrige la venta antes de facturar.');
 return lines;
}
export function prepareBillingDraft(order:BillingSource,input:unknown):BillingDraft{
 if(!input||typeof input!=='object')fail('Revisa los datos del borrador.');
 const data=input as Record<string,unknown>;
 if(data.documentType!=='01'&&data.documentType!=='03')fail('Selecciona boleta o factura.');
 const buyerDocument=text(data.buyerDocument,11,'el documento del cliente');
 if(data.documentType==='01'?!validRuc(buyerDocument):!/^\d{8}$/.test(buyerDocument))fail(data.documentType==='01'?'Ingresa un RUC válido de 11 dígitos.':'Ingresa el DNI de 8 dígitos del cliente.');
 const buyerName=text(data.buyerName,200,'el nombre o razón social');
 const buyerAddress=text(data.buyerAddress,300,'la dirección del cliente');
 const taxTreatment=data.taxTreatment as TaxTreatment;
 const lines=billingLines(order,taxTreatment);
 return {documentType:data.documentType,buyerDocument,buyerName,buyerAddress,taxTreatment,currency:'PEN',lines,totalCents:order.total_cents,baseCents:lines.reduce((sum,line)=>sum+line.baseCents,0),igvCents:lines.reduce((sum,line)=>sum+line.igvCents,0)};
}
