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
  const width=595,height=842,bottom=780,pages:string[][]=[];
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
    ops=[];pages.push(ops);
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
    text(28,811,8,"RAHY PERÚ · rahy-peru.com",false,muted);text(481,811,8,`Página ${pages.length}`,false,muted);
    y=153;
  }
  const ensure=(needed:number)=>{if(y+needed>bottom)page();};
  function customer(){
    box(28,y,539,24,blue);text(39,y+16,11,"COTIZACIÓN PARA",true,"1 1 1");y+=24;
    const fields=[['CLIENTE',quote.clientName],['DNI / RUC',quote.document||'Por coordinar'],['DESTINO',quote.agency||'Por coordinar']];
    if(quote.phone)fields.push(['TELÉFONO',quote.phone]);
    for(const [label,value] of fields){const lines=wrap(value,73),h=Math.max(24,lines.length*13+10);box(28,y,90,h,"0.96 0.97 0.99");box(118,y,449,h);text(37,y+16,9,label,true);lines.forEach((line,i)=>text(127,y+16+i*13,10,line));y+=h;}
    y+=20;
  }
  const columns=[28,83,337,386,469,567];
  function tableHeader(){
    const labels=['CÓDIGO','DESCRIPCIÓN','CANT.','P. UNIT.','SUBTOTAL'];
    labels.forEach((label,i)=>{box(columns[i],y,columns[i+1]-columns[i],26,i===0||i===4?green:blue);text(columns[i]+7,y+17,9,label,true,"1 1 1");});y+=26;
  }
  page();customer();tableHeader();
  for(const item of quote.items){
    const model=wrap(item.model,29),details=wrap(`${item.color} · Talla ${item.size}`,31),codes=wrap(item.code,8);
    const rowHeight=Math.max(80,18+(model.length+details.length)*12,codes.length*12+16);
    if(y+rowHeight>bottom){page();tableHeader();}
    for(let i=0;i<5;i++)box(columns[i],y,columns[i+1]-columns[i],rowHeight);
    codes.forEach((line,i)=>text(34,y+20+i*12,9,line,true));
    if(!photo(item.image,89,y+7,66,rowHeight-14))text(98,y+40,8,"Sin foto",false,muted);
    model.forEach((line,i)=>text(162,y+20+i*12,10,line,true));
    details.forEach((line,i)=>text(162,y+24+(model.length+i)*12,9,line,false,muted));
    text(351,y+22,10,String(item.quantity),true);
    const unit=money(Math.round(item.price*100)),subtotal=money(Math.round(item.price*100)*item.quantity);
    text(394,y+22,unit.length>9?9:10,unit);text(477,y+22,subtotal.length>10?9:10,subtotal,true);
    y+=rowHeight;
  }
  y+=12;
  const noteLines=(quote.notes||'Disponibilidad y entrega por confirmar.').split(/\r?\n/).flatMap(line=>wrap(line,57));
  // Split long observations so neither totals nor bank details are clipped at a page break.
  while(noteLines.length>10){
    ensure(166);box(28,y,539,156,"0.97 0.98 1");text(39,y+18,9,"OBSERVACIONES (continúa)",true,blue);
    noteLines.splice(0,10).forEach((line,i)=>text(39,y+36+i*11,9,line));y+=168;
  }
  const notesHeight=Math.max(84,35+noteLines.length*11);
  ensure(notesHeight+147);
  box(28,y,358,notesHeight);text(39,y+18,9,"OBSERVACIONES",true,blue);
  noteLines.forEach((line,i)=>text(39,y+36+i*11,9,line));
  const tax=quoteTaxBreakdown(quote.totalCents);
  [['SUBTOTAL',tax.subtotalCents],['IGV (18%)',tax.igvCents],['TOTAL S/',tax.totalCents]].forEach(([label,cents],i)=>{
    box(386,y+i*28,83,28,i===2?blue:"0.96 0.97 0.99");box(469,y+i*28,98,28,i===2?"0.92 0.96 1":"1 1 1");
    text(394,y+i*28+18,9,String(label),true,i===2?"1 1 1":ink);text(477,y+i*28+18,11,money(Number(cents)),true);
  });y+=notesHeight+13;
  text(28,y,8,"Precios finales con IGV incluido. El desglose no incrementa el total cotizado.",false,muted);y+=14;
  box(28,y,539,24,blue);text(39,y+16,10,"MÉTODOS DE PAGO",true,"1 1 1");text(177,y+16,9,"EFECTIVO  /  BCP  /  INTERBANK  /  YAPE  /  PLIN",false,"1 1 1");y+=24;
  for(const [bank,account,wallet] of [['BCP','57078272169050 / 00257017827216905003','YAPE'],['INTERBANK','600-3007177604 / 003-600-003007177604-48','PLIN']]){
    box(28,y,76,26,"0.94 0.97 1");box(104,y,308,26);box(412,y,51,26,"0.94 0.97 1");box(463,y,104,26);
    text(35,y+17,9,bank,true,blue);text(112,y+17,9,account);text(420,y+17,9,wallet,true,blue);text(475,y+17,10,"924 158 306",true);y+=26;
  }
  text(28,y+18,8,"Esta cotización no reserva stock; la reserva se realiza al registrar el pedido.",false,muted);
  return serializePdf(pages.map(page=>page.join("\n")),pages.map(()=>height),width,embedded,images);
}
export async function downloadQuotePdf(quote:Quote){
  const images=await loadPdfProductImages([...quote.items,{image:logo,model:"RAHY",color:"",size:"",quantity:1}]);
  downloadPdfFile(new File([buildQuotePdf(quote,images)],`${quote.number}-v${quote.version}-con-fotos.pdf`,{type:"application/pdf"}));
}
