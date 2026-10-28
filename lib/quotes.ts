/**
 * FUNCIÓN PRINCIPAL: Tipos, estados, vigencia, importes y validaciones de las cotizaciones.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { ManualCatalogProduct } from "./manual-order-catalog";

export type QuoteItem = {kind?:"custom";unit?:string;productId:number;code:string;model:string;gender:string;category:string;color:string;colorHex:string;image:string;size:number;quantity:number;price:number};
export type QuoteState = "Borrador"|"Enviada"|"Aceptada"|"Rechazada"|"Convertida";
export type Quote = {id:string;number:string;createdAt:string;updatedAt:string;clientName:string;document:string;phone:string;agency:string;validUntil:string;notes:string;items:QuoteItem[];totalCents:number;status:QuoteState;version:number;orderId:string|null};
export type QuoteDraft = Pick<Quote,"clientName"|"document"|"phone"|"agency"|"validUntil"|"notes"|"items"|"totalCents">;
export const quoteStates:QuoteState[]=["Borrador","Enviada","Aceptada","Rechazada","Convertida"];
export function quoteDay(value:string|Date=new Date()) {
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Lima",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
}
export function validQuoteDate(value:unknown):value is string {
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+"T12:00:00Z");
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function quoteId(value:unknown):string {return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)?value:"";}
export function quoteState(quote:Pick<Quote,"status"|"validUntil">,today=quoteDay()):QuoteState|"Vencida" {
  return !["Convertida","Rechazada"].includes(quote.status)&&quote.validUntil<today?"Vencida":quote.status;
}
export function quoteMoney(cents:number){return new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(cents/100);}
function text(value:unknown,max:number){return typeof value==="string"?value.trim().slice(0,max):"";}
export function parseQuote(input:unknown,catalog:ManualCatalogProduct[],today=quoteDay()):QuoteDraft {
  if(!input||typeof input!=="object")throw new Error("Completa los datos de la cotización.");
  const body=input as Record<string,unknown>;
  const clientName=text(body.clientName,120),document=text(body.document,20),phone=text(body.phone,20),agency=text(body.agency,160),notes=text(body.notes,1000);
  if(clientName.length<3)throw new Error("Ingresa el nombre del cliente o empresa.");
  if(document&&!/^\d{8}$|^\d{11}$/.test(document))throw new Error("El documento debe tener 8 dígitos (DNI) u 11 (RUC).");
  if(phone&&!/^\+?\d[\d\s-]{7,14}$/.test(phone))throw new Error("Revisa el teléfono del cliente.");
  if(!validQuoteDate(body.validUntil)||body.validUntil<today)throw new Error("La vigencia debe ser hoy o una fecha posterior.");
  if(!Array.isArray(body.items)||body.items.length<1||body.items.length>30)throw new Error("Agrega entre 1 y 30 productos o servicios.");
  const items=body.items.map((item:Record<string,unknown>)=>{
    if(!item||typeof item!=="object")throw new Error("Revisa cada producto o servicio.");
    if(item.kind==="custom"){
      const model=text(item.model,200),unit=text(item.unit,30),quantity=Number(item.quantity),raw=String(item.price??"");
      if(!model||!unit||!Number.isInteger(quantity)||quantity<1||quantity>100)throw new Error("Completa la descripción, unidad y cantidad (1 a 100).");
      if(!/^\d{1,5}(\.\d{1,2})?$/.test(raw)||Number(raw)<=0)throw new Error("Cada precio debe ser mayor que cero y tener como máximo dos decimales.");
      return {kind:"custom" as const,unit,productId:0,code:text(item.code,30),model,gender:"",category:"",color:"",colorHex:"",image:"",size:0,quantity,price:Math.round(Number(raw)*100)/100};
    }
    const product=catalog.find(product=>product.id===Number(item?.productId));
    const variant=product?.colors.find(color=>color.name===item?.color);
    const size=Number(item?.size),quantity=Number(item?.quantity),raw=String(item?.price??"");
    if(!product||!variant||!Number.isInteger(size*2)||size<30||size>50||!Number.isInteger(quantity)||quantity<1||quantity>100)throw new Error("Revisa modelo, color, talla y cantidad de cada calzado.");
    if(!/^\d{1,5}(\.\d{1,2})?$/.test(raw)||Number(raw)<=0)throw new Error("Cada precio debe ser mayor que cero y tener como máximo dos decimales.");
    return {productId:product.id,code:product.code,model:product.model,gender:product.gender,category:product.category,color:variant.name,colorHex:variant.hex,image:variant.image||product.image,size,quantity,price:Math.round(Number(raw)*100)/100};
  });
  const totalCents=items.reduce((sum,item)=>sum+Math.round(item.price*100)*item.quantity,0);
  if(totalCents>100_000_000)throw new Error("El total de la cotización supera el límite permitido.");
  return {clientName,document,phone,agency,notes,validUntil:body.validUntil,items,totalCents};
}
