/**
 * FUNCIÓN PRINCIPAL: Construcción del PDF de cotización con los datos y fotos de sus productos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { downloadPdfFile,loadPdfProductImages,pdfText,serializePdf,wrap,type PdfProductImage } from "./order-pdf";
import { quoteState,type Quote } from "./quotes";

export function buildQuotePdf(quote:Quote,images:ReadonlyMap<string,PdfProductImage|null>=new Map()):Uint8Array<ArrayBuffer> {
  const width=595,height=842,bottom=770,pages:string[][]=[];
  const embedded=[...new Set(quote.items.map(item=>item.image))].filter(src=>images.get(src));
  let ops:string[]=[],y=0;
  const text=(x:number,top:number,size:number,value:string,bold=false,color="0.09 0.2 0.25")=>ops.push(`BT /${bold?"F2":"F1"} ${size} Tf ${color} rg 1 0 0 1 ${x} ${height-top} Tm (${pdfText(value)}) Tj ET`);
  const money=(value:number)=>`S/ ${value.toFixed(2)}`;
  const date=(value:string)=>value.split("-").reverse().join("/");
  function page(){
    ops=[];pages.push(ops);
    ops.push(`q 0.09 0.2 0.25 rg 0 758 595 84 re f Q`);
    text(30,34,23,"RAHY PERÚ",true,"1 1 1");text(30,56,10,"CALZADO · MAYOR Y MENOR",false,"0.7 0.87 0.9");
    text(376,30,11,"COTIZACIÓN",true,"1 1 1");text(376,51,15,quote.number,true,"1 1 1");
    text(30,105,10,`Válida hasta ${date(quote.validUntil)} · ${quoteState(quote)} · Versión ${quote.version}`);
    text(30,815,9,"RAHY PERÚ · WhatsApp +51 912 512 980");text(502,815,9,`Página ${pages.length}`);
    y=130;
  }
  function ensure(needed:number){if(y+needed>bottom)page();}
  function tableHeader(){ops.push(`q 0.92 0.96 0.97 rg 30 ${height-y-24} 535 24 re f Q`);text(40,y+16,9,"CALZADO",true);text(353,y+16,9,"CANT.",true);text(407,y+16,9,"P. UNIT.",true);text(490,y+16,9,"SUBTOTAL",true);y+=34;}
  page();
  const fields=[['CLIENTE / EMPRESA',quote.clientName],['DOCUMENTO / TELÉFONO',`${quote.document||"Por coordinar"} / ${quote.phone||"Por coordinar"}`],['ENTREGA',quote.agency?`Agencia Shalom: ${quote.agency}`:'Agencia y costo de envío por coordinar']];
  for(const [label,value] of fields){text(30,y,9,label,true);y+=16;for(const line of wrap(value,85)){text(30,y,11,line);y+=15;}y+=12;}
  tableHeader();
  for(const item of quote.items){
    const model=wrap(`${item.code} · ${item.model}`,32),detail=wrap(`${item.color} · Talla ${item.size}`,34),rowHeight=Math.max(84,(model.length+detail.length)*13+16);
    if(y+rowHeight>bottom){page();tableHeader();}
    const photo=images.get(item.image);
    if(photo){const scale=Math.min(74/photo.width,70/photo.height),w=photo.width*scale,h=photo.height*scale;ops.push(`q ${w} 0 0 ${h} ${34+(74-w)/2} ${height-y-72+(70-h)/2} cm /Im${embedded.indexOf(item.image)} Do Q`);}
    else text(35,y+35,8,"Sin foto");
    model.forEach((line,i)=>text(120,y+14+i*13,10,line,true));
    detail.forEach((line,i)=>text(120,y+18+(model.length+i)*13,9,line));
    text(360,y+15,10,String(item.quantity));text(405,y+15,10,money(item.price));text(490,y+15,10,money(Math.round(item.price*100)*item.quantity/100));
    y+=rowHeight;ops.push(`q 0.85 G 0.4 w 30 ${height-y} m 565 ${height-y} l S Q`);y+=8;
  }
  ensure(65);text(330,y+24,12,"TOTAL COTIZADO",true);text(468,y+24,14,money(quote.totalCents/100),true);y+=56;
  if(quote.notes){ensure(35);text(30,y,10,"CONDICIONES Y OBSERVACIONES",true);y+=19;for(const line of wrap(quote.notes,92)){ensure(17);text(30,y,10,line);y+=15;}y+=12;}
  ensure(42);text(30,y,9,"Precios en soles. Disponibilidad de calzados y envío por confirmar.");text(30,y+16,9,"Esta cotización no reserva stock; la reserva se realiza al registrar el pedido.");
  return serializePdf(pages.map(page=>page.join("\n")),pages.map(()=>height),width,embedded,images);
}
export async function downloadQuotePdf(quote:Quote){
  const images=await loadPdfProductImages(quote.items);
  downloadPdfFile(new File([buildQuotePdf(quote,images)],`${quote.number}-v${quote.version}-con-fotos.pdf`,{type:"application/pdf"}));
}
