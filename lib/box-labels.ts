/**
 * FUNCIÓN PRINCIPAL: Generación y descarga de etiquetas de cajas con códigos QR hacia el pedido.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import QRCode from "qrcode";
import { adminOrderLink, orderReference } from "./order-operations";
import { downloadPdfFile, pdfText, serializePdf, wrap, type OrderPdfItem } from "./order-pdf";

export type BoxLabelOrder = {id:string;shalomAgency:string;items:OrderPdfItem[]};

/** A4, six labels per sheet, one label for each physical pair. */
export function buildBoxLabelsPdf(orders:BoxLabelOrder[],origin:string):Uint8Array<ArrayBuffer> {
  const site=new URL(origin);
  if (!["https:","http:"].includes(site.protocol)) throw new Error("La dirección del panel no es válida.");
  const labels:{order:BoxLabelOrder;item:OrderPdfItem;pair:number;total:number}[]=[];
  for(const order of orders) {
    if (!orderReference(order.id) || !order.items.length || order.items.some(item=>!Number.isInteger(item.quantity)||item.quantity<1))
      throw new Error(`Revisa los calzados y cantidades del pedido ${order.id} antes de imprimir.`);
    const total=order.items.reduce((sum,item)=>sum+item.quantity,0);
    if(labels.length+total>600) throw new Error("Selecciona un lote de hasta 600 pares para imprimir sus etiquetas.");
    let pair=0;
    for(const item of order.items) for(let i=0;i<item.quantity;i++) labels.push({order,item,pair:++pair,total});
  }
  if(!labels.length) throw new Error("Selecciona pedidos con calzados para imprimir etiquetas.");
  const pages:string[][]=[];
  const codes=new Map<string,ReturnType<typeof QRCode.create>>();
  labels.forEach(({order,item,pair,total},index)=>{
    if(index%6===0) pages.push([]);
    const ops=pages[pages.length-1],x=24+(index%2)*281.5,y=24+Math.floor(index%6/2)*265;
    const text=(left:number,top:number,size:number,value:string,bold=false)=>ops.push(`BT /${bold?"F2":"F1"} ${size} Tf 0 0 0 rg 1 0 0 1 ${x+left} ${842-y-top} Tm (${pdfText(value)}) Tj ET`);
    const lines=(value:string,max:number,count:number)=>{const result=wrap(value,max);return result.length>count?[...result.slice(0,count-1),result[count-1].slice(0,-3)+"..."]:result;};
    ops.push(`q 0.5 w 0.65 G ${x} ${842-y-249} 265.5 249 re S Q`);
    text(12,23,13,"RAHY PERÚ",true);text(174,23,10,`Par ${pair} de ${total}`);
    lines(`Pedido ${order.id}`,36,2).forEach((line,i)=>text(12,44+i*14,12,line,true));
    lines(`${item.code?item.code+" · ":""}${item.model}`,35,2).forEach((line,i)=>text(12,81+i*15,12,line,true));
    lines(`Color: ${item.color||"Por completar"}`,42,2).forEach((line,i)=>text(12,114+i*13,10,line));
    text(12,152,17,`Talla ${item.size||"—"}`,true);
    text(12,173,9,"AGENCIA DE ENVÍO",true);
    lines(order.shalomAgency||"Por completar",22,3).forEach((line,i)=>text(12,188+i*12,10,line));
    let qr=codes.get(order.id);
    if(!qr){qr=QRCode.create(new URL(adminOrderLink(order.id),site.origin).toString(),{errorCorrectionLevel:"M"});codes.set(order.id,qr);}
    const size=qr.modules.size,unit=96/(size+8),left=x+155,top=y+138;
    ops.push("q 0 0 0 rg");
    for(let row=0;row<size;row++) for(let col=0;col<size;col++) if(qr.modules.data[row*size+col])
      ops.push(`${(left+(col+4)*unit).toFixed(4)} ${(842-top-(row+5)*unit).toFixed(4)} ${unit.toFixed(4)} ${unit.toFixed(4)} re f`);
    ops.push("Q");text(161,240,7,"Abrir pedido · Acceso del equipo");
  });
  return serializePdf(pages.map(page=>page.join("\n")),pages.map(()=>842),595,[],new Map());
}

export function downloadBoxLabels(orders:BoxLabelOrder[],origin:string) {
  downloadPdfFile(new File([buildBoxLabelsPdf(orders,origin)],"RAHY-etiquetas-cajas.pdf",{type:"application/pdf"}));
}
