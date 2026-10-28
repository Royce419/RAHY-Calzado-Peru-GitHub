/** PDF de cotización A4, basado en el formato comercial de RAHY. */
import { downloadPdfFile,loadPdfProductImages,pdfText,serializePdf,wrap,type PdfProductImage } from "./order-pdf";
import { quoteDay,type Quote } from "./quotes";

const logo="/rahy-navbar-logo.png";
const blue="0.04 0.22 0.58",green="0.04 0.43 0.29",ink="0.12 0.16 0.22",muted="0.38 0.43 0.49";
export function quoteTaxBreakdown(totalCents:number){
  const subtotalCents=Math.round(totalCents/1.18);
  return {subtotalCents,igvCents:totalCents-subtotalCents,totalCents};
}
export function buildQuotePdf(quote:Quote,images:ReadonlyMap<string,PdfProductImage|null>=new Map()):Uint8Array<ArrayBuffer> {
  const width=595,height=842;
  // Lay out one continuous sheet, then fit only if unusually long content needs it.
  const dense=quote.items.length>8,compact=quote.items.length>4;
  const rowFont=dense?7:compact?8:9,leading=dense?8:compact?10:11;
  const embedded=[...new Set([logo,...quote.items.map(item=>item.image)])].filter(src=>images.get(src));
  let ops:string[]=[],y=0;
  const money=(cents:number)=>(cents/100).toFixed(2);
  const date=(value:string)=>value.split("-").reverse().join("/");
  const text=(x:number,top:number,size:number,value:string,bold=false,color=ink)=>ops.push(`BT /${bold?"F2":"F1"} ${size} Tf ${color} rg 1 0 0 1 ${x} ${height-top} Tm (${pdfText(value)}) Tj ET`);
  const box=(x:number,top:number,w:number,h:number,fill="1 1 1")=>ops.push(`q ${fill} rg 0.72 0.77 0.83 RG 0.5 w ${x} ${height-top-h} ${w} ${h} re B Q`);
  const photo=(src:string,x:number,top:number,w:number,h:number)=>{
    const img=images.get(src);if(!img)return false;
    const scale=Math.min(w/img.width,h/img.height),iw=img.width*scale,ih=img.height*scale;
    ops.push(`q ${iw} 0 0 ${ih} ${x+(w-iw)/2} ${height-top-h+(h-ih)/2} cm /Im${embedded.indexOf(src)} Do Q`);return true;
  };
  function page(){
    ops=[];
    if(!photo(logo,28,33,90,54))text(31,64,20,"RAHY",true,blue);
    text(207,37,17,"COTIZACIÓN",true,blue);
    text(135,59,10,"COMPRAS PERUVIAN GROUP INC SAC",true);
    text(218,76,10,"RUC: 20609435527",true);
    text(143,94,9,"JR. GRAU 631 - CENTRO HISTÓRICO");
    text(174,109,9,"E-mail: RahyStyle.pe@gmail.com",false,blue);
    text(147,124,9,"Tel.: +51 912 512 980 / +51 924 158 306");
    box(429,27,138,69,"0.94 0.97 1");text(439,45,8,"N.º DE COTIZACIÓN",true,blue);
    text(439,64,12,quote.number,true,blue);text(439,83,9,`Fecha: ${date(quoteDay(quote.createdAt))}`);
    text(429,112,8,`Válida hasta: ${date(quote.validUntil)}`);
    text(429,126,8,`Moneda: soles · Versión ${quote.version}`);
    ops.push(`q ${blue} RG 1.3 w 28 701 m 567 701 l S Q`);

    y=143;
  }

  function customer(){
    box(28,y,539,20,blue);text(39,y+14,10,"COTIZACIÓN PARA",true,"1 1 1");y+=20;
    const fields=[['CLIENTE',quote.clientName],['DNI / RUC',`${quote.document||'Por coordinar'}${quote.phone?`    Tel.: ${quote.phone}`:''}`],['DESTINO',quote.agency||'Por coordinar']];

    for(const [label,value] of fields){const lines=wrap(value,73),h=Math.max(20,lines.length*11+7);box(28,y,90,h,"0.96 0.97 0.99");box(118,y,449,h);text(37,y+13,8,label,true);lines.forEach((line,i)=>text(127,y+13+i*11,9,line));y+=h;}
    y+=10;
  }
  const columns=[28,83,337,386,469,567];
  function tableHeader(){
    const labels=['CÓDIGO','DESCRIPCIÓN','CANT.','P. UNIT.','SUBTOTAL'];
    labels.forEach((label,i)=>{box(columns[i],y,columns[i+1]-columns[i],21,i===0||i===4?green:blue);text(columns[i]+7,y+14,8,label,true,"1 1 1");});y+=21;
  }
  page();customer();tableHeader();
  for(const item of quote.items){
    const imageWidth=dense?22:compact?34:48;
    const descriptionX=91+imageWidth;
    const availableWidth=337-descriptionX-7;
    const chars=Math.floor(availableWidth/(rowFont*0.57));
    const model=wrap(item.model,chars),details=wrap(item.kind==="custom"?`Unidad: ${item.unit}`:`${item.color} · Talla ${item.size}`,chars),codes=wrap(item.code,9);
    const rowHeight=Math.max(dense?22:compact?34:52,9+(model.length+details.length)*leading,codes.length*leading+9);
    for(let i=0;i<5;i++)box(columns[i],y,columns[i+1]-columns[i],rowHeight);
    codes.forEach((line,i)=>text(34,y+leading+4+i*leading,rowFont,line,true));
    if(!photo(item.image,87,y+3,imageWidth,rowHeight-6))text(89,y+leading+4,6,"Sin foto",false,muted);
    model.forEach((line,i)=>text(descriptionX,y+leading+3+i*leading,rowFont,line,true));
    details.forEach((line,i)=>text(descriptionX,y+leading+4+(model.length+i)*leading,rowFont,line,false,muted));
    text(351,y+leading+4,rowFont,String(item.quantity),true);
    const unit=money(Math.round(item.price*100)),subtotal=money(Math.round(item.price*100)*item.quantity);
    text(394,y+leading+4,rowFont,unit);text(477,y+leading+4,rowFont,subtotal,true);
    y+=rowHeight;
  }
  y+=7;
  const noteLines=(quote.notes||'Disponibilidad y entrega por confirmar.').split(/\r?\n/).flatMap(line=>wrap(line,72));
  const notesHeight=Math.max(63,25+noteLines.length*9);
  box(28,y,358,notesHeight);text(39,y+13,8,"OBSERVACIONES",true,blue);
  noteLines.forEach((line,i)=>text(39,y+26+i*9,8,line));
  const tax=quoteTaxBreakdown(quote.totalCents);
  [['SUBTOTAL',tax.subtotalCents],['IGV (18%)',tax.igvCents],['TOTAL S/',tax.totalCents]].forEach(([label,cents],i)=>{
    box(386,y+i*21,83,21,i===2?blue:"0.96 0.97 0.99");box(469,y+i*21,98,21,i===2?"0.92 0.96 1":"1 1 1");
    text(394,y+i*21+14,9,String(label),true,i===2?"1 1 1":ink);text(477,y+i*21+14,11,money(Number(cents)),true);
  });y+=notesHeight+10;
  text(28,y,8,"Precios en soles. IGV incluido.",false,muted);y+=10;
  box(28,y,539,20,blue);text(39,y+14,9,"MÉTODOS DE PAGO",true,"1 1 1");text(177,y+14,8,"EFECTIVO  /  BCP  /  INTERBANK  /  YAPE  /  PLIN",false,"1 1 1");y+=20;
  for(const [bank,account,wallet] of [['BCP','57078272169050 / 00257017827216905003','YAPE'],['INTERBANK','600-3007177604 / 003-600-003007177604-48','PLIN']]){
    box(28,y,76,21,"0.94 0.97 1");box(104,y,308,21);box(412,y,51,21,"0.94 0.97 1");box(463,y,104,21);
    text(35,y+14,8,bank,true,blue);text(112,y+14,8,account);text(420,y+14,8,wallet,true,blue);text(475,y+14,9,"924 158 306",true);y+=21;
  }
  text(28,y+14,7,"Esta cotización no reserva stock; la reserva se realiza al registrar el pedido.",false,muted);
  const contentBottom=y+18;
  const scale=Math.min(1,(height-54)/(contentBottom-20));
  const offsetX=width*(1-scale)/2,offsetY=height-22-scale*(height-20);
  const content=`q ${scale} 0 0 ${scale} ${offsetX} ${offsetY} cm\n${ops.join("\n")}\nQ`;
  ops=[];text(28,818,8,"RAHY PERÚ · rahy-peru.com",false,muted);text(481,818,8,"Página 1 de 1",false,muted);
  return serializePdf([content+"\n"+ops.join("\n")],[height],width,embedded,images);
}
export async function downloadQuotePdf(quote:Quote){
  const images=await loadPdfProductImages([...quote.items.filter(item=>item.image),{image:logo,model:"RAHY",color:"",size:"",quantity:1}]);
  downloadPdfFile(new File([buildQuotePdf(quote,images)],`${quote.number}-v${quote.version}-con-fotos.pdf`,{type:"application/pdf"}));
}
