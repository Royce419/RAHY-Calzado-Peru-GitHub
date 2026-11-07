/**
 * FUNCIÓN PRINCIPAL: Preparación de fotos, creación de PDF de pedido y almacén, descarga y opciones para compartir.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { guestOrderLink } from "./guest-order-link";
import { orderImageUrl } from "./order-image-url";
import { EXCHANGE_POLICY_SUMMARY, SHIPPING_POLICY_SUMMARY } from "./store-policies";

export type OrderPdfItem = {
  model: string;
  image?: string;
  code?: string;
  color: string;
  size: number | string;
  quantity: number;
  price?: number;
};

export type OrderPdfData = {
  id: string;
  createdAt: string;
  fullName: string;
  dni: string;
  phone: string;
  shalomAgency: string;
  total: number;
  balance: number;
  paymentPending?: boolean;
  orderStatus?: string;
  guestAccessCode?: string;
  items: OrderPdfItem[];
};

export type PdfProductImage = { hex: string; width: number; height: number };
export const ORDER_PDF_LOGO = "/rahy-navbar-logo.png";
const imageCache = new Map<string, PdfProductImage | null>();
const pendingImages = new Map<string, Promise<void>>();

export function orderPdfMissingImages(order: OrderPdfData): boolean {
  return order.items.some((item) => !item.image || !imageCache.get(item.image));
}

export function orderPdfImagesReady(order: OrderPdfData): boolean {
  return order.items.every((item) => !item.image || imageCache.has(item.image));
}

// FOTOS: carga las imágenes antes de habilitar la generación del documento.
export async function prepareOrderPdfImages(order: Pick<OrderPdfData, "items">): Promise<void> {
  await Promise.all([...order.items,{image:ORDER_PDF_LOGO}].map((item) => {
    const src = item.image;
    if (!src || imageCache.has(src)) return;
    const pending = pendingImages.get(src);
    if (pending) return pending;
    const task = new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const previewSrc = orderImageUrl(src, 384);
      let usingOriginal = previewSrc === src;
      const finish = (value: PdfProductImage | null) => {
        clearTimeout(timer); img.onload = null; img.onerror = null;
        imageCache.set(src, value); pendingImages.delete(src); resolve();
      };
      const timer = setTimeout(() => finish(null), 10000);
      img.onerror = () => {
        if (!usingOriginal) { usingOriginal = true; img.src = src; }
        else finish(null);
      };
      img.onload = () => {
        try {
          const scale = Math.min(1, 360 / Math.max(img.naturalWidth, img.naturalHeight));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) { finish(null); return; }
          ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const binary = atob(canvas.toDataURL("image/jpeg", 0.82).split(",")[1]);
          const hex = Array.from(binary, (char) => char.charCodeAt(0).toString(16).padStart(2, "0")).join("");
          finish({ hex, width: canvas.width, height: canvas.height });
        } catch { finish(null); }
      };
      img.src = previewSrc;
    });
    pendingImages.set(src, task);
    return task;
  }));
}

const PAGE_W = 420;
const PAGE_H = 595;
const MARGIN = 32;
// Match the blue palette of Administración → Pedidos (#0064cc).
const BRAND_DARK = "0 0.329 0.702";
const BRAND = "0 0.392 0.800";
const DARK = "0.078 0.169 0.275";
const GRAY = "0.314 0.404 0.514";
const SOFT = "0.902 0.949 1";
const ZEBRA = "0.957 0.973 1";
const WHITE = "1 1 1";
const ACCENT = "0.902 0.949 1";
const LINE = "0.749 0.863 1";

function latin1(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0xff) out += String.fromCharCode(code);
    else if (code === 0x2013 || code === 0x2014 || code === 0x2212) out += "-";
    else if (code === 0x2018 || code === 0x2019) out += "'";
    else if (code === 0x201c || code === 0x201d) out += '"';
    else if (code === 0x2022) out += "·";
    else if (code === 0x00d7) out += "x";
    else out += " ";
  }
  return out;
}

export function pdfText(value: string): string {
  return latin1(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}

function approxWidth(size: number, value: string): number {
  return value.length * size * 0.52;
}

export function wrap(value: string, maxChars: number): string[] {
  const words = value.split(/\s+/).flatMap((word) => word.match(new RegExp(`.{1,${maxChars}}`, "g")) ?? []);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && (line.length + 1 + word.length > maxChars)) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

// Reconcile older and manually corrected totals without changing catalog prices.
// Split a quantity only when a one-cent remainder needs a different unit price.
export function orderPdfPricedItems(order: Pick<OrderPdfData,"total"|"items">): OrderPdfItem[] {
  const target=Math.round(order.total*100);
  if(!Number.isSafeInteger(target)||target<0||!order.items.length)return order.items;
  if(order.items.some(item=>!Number.isSafeInteger(item.quantity)||item.quantity<1))return order.items;
  const original=order.items.map(item=>Math.max(0,Math.round((Number.isFinite(item.price)?item.price!:0)*100))*item.quantity);
  const originalTotal=original.reduce((sum,cents)=>sum+cents,0);
  if(originalTotal===target)return order.items;
  const weights=originalTotal>0?original:order.items.map(item=>item.quantity);
  const weightTotal=weights.reduce((sum,weight)=>sum+weight,0);
  const shares=weights.map(weight=>target*weight/weightTotal);
  const cents=shares.map(Math.floor);
  let remaining=target-cents.reduce((sum,value)=>sum+value,0);
  const ranking=shares.map((value,index)=>({index,fraction:value-cents[index]})).sort((a,b)=>b.fraction-a.fraction||a.index-b.index);
  for(const row of ranking){if(remaining<=0)break;cents[row.index]++;remaining--;}
  return order.items.flatMap((item,index)=>{
    const unit=Math.floor(cents[index]/item.quantity),extra=cents[index]%item.quantity;
    const rows:OrderPdfItem[]=[];
    if(item.quantity>extra)rows.push({...item,quantity:item.quantity-extra,price:unit/100});
    if(extra)rows.push({...item,quantity:extra,price:(unit+1)/100});
    return rows;
  });
}

// PDF DEL CLIENTE: ajusta encabezado, calzados, importes y políticas a una sola hoja.
export function buildOrderPdf(order: OrderPdfData, images: ReadonlyMap<string, PdfProductImage | null> = imageCache): Uint8Array<ArrayBuffer> {
  order={...order,items:orderPdfPricedItems(order)};
  const itemDate = new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(order.createdAt));
  const advance = order.total - order.balance;
  const pairs=order.items.reduce((sum,item)=>sum+item.quantity,0);
  const compact=pairs>=3;
  const bodyFont = compact?8:9;

  const embedded = [...new Set([...order.items.map((item) => item.image),ORDER_PDF_LOGO].filter((src): src is string => Boolean(src)))].filter((src) => images.get(src));
  const page: string[] = [];
  const emit = (value: string) => page.push(value);
  const yTop = (top: number) => PAGE_H - top;

  const text = (x: number, top: number, size: number, value: string, font = "F1", color = DARK) =>
    emit(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${yTop(top)} Tm (${pdfText(value)}) Tj ET`);
  const textRight = (right: number, top: number, size: number, value: string, font = "F1", color = DARK) =>
    text(right - approxWidth(size, value), top, size, value, font, color);
  const rule = (top: number, x1: number, x2: number, width = 0.6, color = LINE) =>
    emit(`q ${width} w ${color} RG ${x1} ${yTop(top)} m ${x2} ${yTop(top)} l S Q`);
  const box = (top: number, height: number, x: number, width: number, color = SOFT) =>
    emit(`${color} rg ${x} ${yTop(top + height)} ${width} ${height} re f`);
  const circle = (topCenter: number, radius: number, color: string) => {
    const cx = 52;
    const cy = yTop(topCenter);
    const k = 0.5522847498 * radius;
    emit(`${color} rg`);
    emit(`${cx + radius} ${cy} m`);
    emit(`${cx + radius} ${cy + k} ${cx + k} ${cy + radius} ${cx} ${cy + radius} c`);
    emit(`${cx - k} ${cy + radius} ${cx - radius} ${cy + k} ${cx - radius} ${cy} c`);
    emit(`${cx - radius} ${cy - k} ${cx - k} ${cy - radius} ${cx} ${cy - radius} c`);
    emit(`${cx + k} ${cy - radius} ${cx + radius} ${cy - k} ${cx + radius} ${cy} c`);
    emit("f");
  };
  const roundRect = (top: number, height: number, x: number, width: number, radius: number, color: string) => {
    const yB = yTop(top + height);
    const yT = yTop(top);
    emit(`${color} rg`);
    emit(`${x + radius} ${yB} m`);
    emit(`${x + width - radius} ${yB} l`);
    emit(`${x + width - radius} ${yB} ${x + width} ${yB} ${x + width} ${yB + radius} c`);
    emit(`${x + width} ${yT - radius} l`);
    emit(`${x + width} ${yT} ${x + width} ${yT} ${x + width - radius} ${yT} c`);
    emit(`${x + radius} ${yT} l`);
    emit(`${x + radius} ${yT} ${x} ${yT} ${x} ${yT - radius} c`);
    emit(`${x} ${yB + radius} l`);
    emit(`${x} ${yB} ${x} ${yB} ${x + radius} ${yB} c`);
    emit("f");
  };

  let y = 0;

  function masthead() {
    box(0, 64, 0, PAGE_W, BRAND);
    const logo=images.get(ORDER_PDF_LOGO);
    if(logo){
      roundRect(10,35,MARGIN,94,5,WHITE);
      const scale=Math.min(86/logo.width,29/logo.height),w=logo.width*scale,h=logo.height*scale;
      emit(`q ${w} 0 0 ${h} ${MARGIN+4+(86-w)/2} ${yTop(13+(29+h)/2)} cm /Im${embedded.indexOf(ORDER_PDF_LOGO)} Do Q`);
    }else{
      circle(30,13,ACCENT);text(47.5,34,12,"R","F2",BRAND);
    }
    text(logo?136:76, 27, 17, "RAHY PERÚ", "F2", WHITE);
    text(logo?136:76, 42, 6.5, "CALZADO · MAYOR Y MENOR", "F1", ACCENT);
    textRight(388, 23, 7, "N.º DE PEDIDO", "F2", ACCENT);
    textRight(388, 39, 10, order.id, "F2", WHITE);
    text(32, 59, 7, "Hecho para acompañar tus pasos", "F1", ACCENT);
    rule(66, 0, PAGE_W, 3, BRAND_DARK);
  }

  function tableHeader(top: number) {
    box(top, 20, 0, PAGE_W, BRAND);
    const cell = (x: number, value: string, right = 0) => {
      const px = right ? right - approxWidth(8, value) : x;
      emit(`BT /F2 8 Tf 1 1 1 rg 1 0 0 1 ${px} ${yTop(top + 13)} Tm (${pdfText(value)}) Tj ET`);
    };
    cell(38, "CALZADO");
    cell(186, "COLOR");
    cell(260, "TALLA");
    cell(296, "CANT.");
    cell(0, "SUBTOTAL", 386);
  }

  function footer() {
    rule(y + 8, MARGIN, PAGE_W - MARGIN, 0.8);
    text(MARGIN, y + 25, 9, "Gracias por tu compra", "F2", BRAND);
    text(MARGIN, y + 39, 8, "Atención por WhatsApp: +51 912 512 980", "F1", GRAY);
    textRight(PAGE_W - MARGIN, y + 39, 7, "Página 1", "F1", GRAY);
    if(order.guestAccessCode){
      text(MARGIN,y+51,9,"VER MI PEDIDO", "F2", BRAND);
      text(MARGIN,y+64,6,"Haz clic arriba e ingresa tu DNI. Guarda este PDF y no compartas tu enlace.","F1",GRAY);
    }
  }

  function header() {
    masthead();
    text(MARGIN + 2, 88, 13, order.orderStatus === "Anulado" ? "PEDIDO ANULADO" : order.paymentPending ? "PEDIDO - PAGO POR VERIFICAR" : "DETALLE DE TU PEDIDO", "F2", BRAND);
    text(MARGIN + 2, 105, 8, itemDate, "F1", GRAY);
    const fields = [
      ["CLIENTE", order.fullName],
      ["DNI / TELÉFONO", `${order.dni} / ${order.phone}`],
      ["AGENCIA DE ENVÍO", order.shalomAgency],
    ];
    const rows = fields.map(([label, value]) => ({ label, lines: wrap(value, 58) }));
    const fieldGap=compact?12:28,lineGap=compact?10:12;
    const panelHeight = rows.reduce((height, row) => height + fieldGap + row.lines.length * lineGap, compact?8:12);
    roundRect(117, panelHeight, MARGIN, PAGE_W - MARGIN * 2, 10, SOFT);
    let fieldY = 134;
    rows.forEach(({ label, lines }) => {
      text(44, fieldY, 7, label, "F2", BRAND);
      lines.forEach((line, index) => text(44, fieldY + (compact?11:15) + index * lineGap, compact?9:10, line, "F2"));
      fieldY += fieldGap + lines.length * lineGap;
    });
    // Payment summary precedes the products in the single-page document.
    const summaryTop=117+panelHeight+12;
    const gap=8,cardWidth=(PAGE_W-MARGIN*2-gap*2)/3;
    const amounts=[
      {label:"TOTAL DEL PEDIDO",value:order.total},
      {label:order.paymentPending ? "ADELANTO POR VERIFICAR" : "MONTO RECIBIDO",value:advance},
      {label:order.paymentPending ? "SALDO PREVISTO" : "SALDO PENDIENTE",value:order.balance},
    ];
    amounts.forEach((amount,index)=>{
      const x=MARGIN+index*(cardWidth+gap),isBalance=index===2;
      roundRect(summaryTop,50,x,cardWidth,8,isBalance?BRAND:SOFT);
      text(x+8,summaryTop+15,6.5,amount.label,"F2",isBalance?WHITE:BRAND);
      text(x+8,summaryTop+36,13,`S/ ${amount.value.toFixed(2)}`,"F2",isBalance?WHITE:DARK);
    });
    text(MARGIN+2,summaryTop+64,7,"Pago por Yape · Entrega: Agencia de envío","F1",GRAY);
    text(MARGIN + 2, summaryTop+80, 8, `PRODUCTOS DEL PEDIDO · ${pairs} ${pairs===1?"PAR":"PARES"}`, "F2", BRAND);
    tableHeader(summaryTop+88);
    y = summaryTop+114;
  }

  header();

  order.items.forEach((item, index) => {
    const model = `${item.code ? `${item.code} ` : ""}${item.model}`;
    const modelX=compact?84:MARGIN+4;
    const modelWidth=compact?96:138;
    const modelLines = wrap(model, Math.floor(modelWidth / (0.52 * bodyFont)));
    const colorLines = wrap(item.color, Math.floor(65 / (0.52 * bodyFont)));
    const maxLines = Math.max(modelLines.length, colorLines.length);
    const photo = item.image ? images.get(item.image) : null;
    const photoHeight = !compact&&item.image ? 76 : 0;
    const rowH = compact?Math.max(44,26+maxLines*10):Math.max(32,16+maxLines*10+photoHeight);
    if (index % 2 === 1) box(y, rowH, MARGIN, PAGE_W - MARGIN * 2, ZEBRA);
    if (photo && item.image) {
      const photoW=compact?42:130,photoH=compact?40:70;
      const scale = Math.min(photoW / photo.width, photoH / photo.height);
      const w = photo.width * scale, h = photo.height * scale;
      const imageIndex = embedded.indexOf(item.image);
      emit(`q ${w} 0 0 ${h} ${MARGIN + 4 + (photoW - w) / 2} ${yTop(y + 4+(photoH+h)/2)} cm /Im${imageIndex} Do Q`);
    } else if (item.image) {
      if(compact){text(MARGIN+5,y+20,6,"Sin foto","F1",GRAY);}
      else text(MARGIN + 20, y + 36, 8, "Foto no disponible", "F1", GRAY);
    }
    const lineTop = y + 12;
    for (let i = 0; i < maxLines; i++) {
      const currentTop = lineTop + i * 10;
      if (modelLines[i]) text(modelX, currentTop + photoHeight, bodyFont, modelLines[i]);
      if (colorLines[i]) text(186, currentTop, bodyFont, colorLines[i]);
    }
    text(modelX,lineTop+modelLines.length*10+photoHeight,7,`S/ ${(item.price??0).toFixed(2)} por par`,"F1",GRAY);
    text(260, lineTop, bodyFont, String(item.size));
    text(296, lineTop, bodyFont, String(item.quantity));
    textRight(386, lineTop, bodyFont, `S/ ${((item.price ?? 0) * item.quantity).toFixed(2)}`);
    y += rowH + 2;
  });

  // Include both policies and the footer before calculating the final scale.
  for (const [title, policy] of [
    ["POLÍTICA DE CAMBIOS", EXCHANGE_POLICY_SUMMARY],
    ["POLÍTICA DE ENVÍOS", SHIPPING_POLICY_SUMMARY],
  ]) {
    const policyLines = wrap(policy, 112);
    text(MARGIN, y + 9, 7, title, "F2", "0 0 0");
    policyLines.forEach((line, index) => text(MARGIN, y + 17 + index * 7, 6, line, "F1", DARK));
    y += 15 + policyLines.length * 7;
  }
  footer();

  // Fit the complete drawing on one sheet, preserving image proportions.
  // Short orders keep their content-sized page; longer orders shrink to A5.
  const contentHeight = y + (order.guestAccessCode ? 76 : 54);
  const height = Math.min(PAGE_H, contentHeight);
  const scale = Math.min(1, height / contentHeight);
  const offsetX = (PAGE_W - PAGE_W * scale) / 2;
  const offsetY = height - PAGE_H * scale;
  const stream = `q ${scale} 0 0 ${scale} ${offsetX} ${offsetY} cm\n${page.join("\n")}\nQ`;
  const rect=[MARGIN*scale+offsetX,(PAGE_H-y-55)*scale+offsetY,(MARGIN+125)*scale+offsetX,(PAGE_H-y-39)*scale+offsetY];
  const annotation=order.guestAccessCode ? `<</Type/Annot/Subtype/Link/Rect[${rect.join(" ")}]/Border[0 0 0]/A<</S/URI/URI(${pdfText("https://rahy-peru.com"+guestOrderLink(order.id,order.guestAccessCode))})>>>>` : '';
  return serializePdf([stream], [height], PAGE_W, embedded, images, [annotation]);
}

export function serializePdf(streams: string[], heights: number[], pageWidth: number, embedded: string[], images: ReadonlyMap<string, PdfProductImage | null>, annotations: string[] = []): Uint8Array<ArrayBuffer> {
  const count = streams.length;
  const idOf = (n: number) => `${n} 0 R`;
  const kids = streams.map((_, index) => idOf(3 + index)).join(" ");
  const fontF1 = 3 + count;
  const fontF2 = 4 + count;
  const firstImageObject = 5 + count * 2;
  const totalObjects = 4 + count * 2 + embedded.length;
  const imageResources = embedded.map((_, index) => `/Im${index} ${firstImageObject + index} 0 R`).join(" ");

  const lines: string[] = [];
  let offsetBytes = 0;
  const putLine = (raw: string) => {
    const encoded = latin1(raw);
    const start = offsetBytes;
    lines.push(encoded);
    offsetBytes += encoded.length + 1;
    return start;
  };
  const objStart: Record<number, number> = {};
  const putObj = (objNum: number, content: string) => { objStart[objNum] = putLine(`${objNum} 0 obj ${content}`); };

  putLine("%PDF-1.4");
  putObj(1, "<</Type/Catalog/Pages 2 0 R/OpenAction[3 0 R /FitH null]>> endobj");
  putObj(2, `<</Type/Pages/Kids[${kids}]/Count ${count}>> endobj`);
  streams.forEach((_, index) => {
    const pageNum = 3 + index;
    const contents = 5 + count + index;
    putObj(pageNum, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pageWidth} ${heights[index]}]/Resources<</Font<</F1 ${idOf(fontF1)}/F2 ${idOf(fontF2)}>>/XObject<<${imageResources}>>>>/Contents ${idOf(contents)}${annotations[index] ? `/Annots[${annotations[index]}]` : ""}>> endobj`);
  });
  putObj(fontF1, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>> endobj");
  putObj(fontF2, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>> endobj");
  streams.forEach((stream, index) => {
    const contents = 5 + count + index;
    putObj(contents, `<</Length ${stream.length + 1}>> stream`);
    for (const streamLine of stream.split("\n")) putLine(streamLine);
    putLine("endstream endobj");
  });

  embedded.forEach((src, index) => {
    const photo = images.get(src)!;
    const data = photo.hex + ">";
    putObj(firstImageObject + index, `<</Type/XObject/Subtype/Image/Width ${photo.width}/Height ${photo.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter[/ASCIIHexDecode /DCTDecode]/Length ${data.length + 1}>> stream`);
    putLine(data);
    putLine("endstream endobj");
  });
  const xrefPosition = offsetBytes;
  lines.push("xref");
  lines.push(`0 ${totalObjects + 1}`);
  for (let i = 0; i <= totalObjects; i++) lines.push(`${String(i === 0 ? 0 : (objStart[i] ?? 0)).padStart(10, "0")} 00000 ${i === 0 ? "f" : "n"} `);
  lines.push(`trailer <</Size ${totalObjects + 1}/Root 1 0 R>>`);
  lines.push("startxref");
  lines.push(String(xrefPosition));
  lines.push("%%EOF");

  const pdfString = lines.join("\n");
  const buffer = new ArrayBuffer(pdfString.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < pdfString.length; i++) bytes[i] = pdfString.charCodeAt(i) & 0xff;
  return bytes;
}

export function createOrderPdfFile(order: OrderPdfData): File {
  const suffix = order.id.startsWith("RAHY-") ? order.id.slice(5) : order.id;
  return new File([buildOrderPdf(order)], `RAHY-${suffix.replace(/[^a-zA-Z0-9_-]/g, "-")}${order.items.some((item) => item.image && imageCache.get(item.image)) ? "-con-fotos" : ""}.pdf`, { type: "application/pdf" });
}

export type WarehousePdfOrder = { id: string; items: OrderPdfItem[]; separated?: boolean };

// PDF DE ALMACÉN: presenta los calzados que deben separarse según el listado seleccionado.
export function buildWarehousePdf(orders: WarehousePdfOrder[], label: string, filter: string, images: ReadonlyMap<string, PdfProductImage | null> = imageCache): Uint8Array<ArrayBuffer> {
  const width = 595, height = 842, bottom = 786;
  const embedded = [...new Set(orders.flatMap(order=>order.items.map(item=>item.image)).filter((src):src is string=>Boolean(src)))].filter(src=>images.get(src));
  const pages: string[][] = [];
  let ops: string[] = [], y = 0;
  const text = (x:number,top:number,size:number,value:string,bold=false) => ops.push(`BT /${bold?"F2":"F1"} ${size} Tf ${DARK} rg 1 0 0 1 ${x} ${height-top} Tm (${pdfText(value)}) Tj ET`);
  const line = (top:number) => ops.push(`q 0.8 w 0.82 0.87 0.9 RG 30 ${height-top} m 565 ${height-top} l S Q`);
  function newPage() {
    ops = []; pages.push(ops);
    text(30,36,18,"RAHY PERÚ · HOJA DE ALMACÉN",true);
    text(30,56,10,`Ventas: ${label} · ${filter}`);
    const pairs = orders.reduce((sum,order)=>sum+order.items.reduce((n,item)=>n+item.quantity,0),0);
    text(30,73,10,`${orders.length} pedidos · ${pairs} pares · Marca la casilla al completar cada pedido`);
    line(84);
    text(30,820,9,`Página ${pages.length} · Uso interno de almacén`);
    y = 103;
  }
  function orderHeader(order: WarehousePdfOrder, continuation=false) {
    ops.push(`q ${SOFT} rg 30 ${height-y-26} 535 26 re f Q`);
    text(40,y+17,11,`Pedido ${order.id}${continuation?" · continuación":""}`,true);
    ops.push(`q 0.8 w ${DARK} RG 445 ${height-y-20} 12 12 re S Q`);
    if (order.separated) {
      ops.push(`q 1 w ${DARK} RG 447 ${height-y-18} m 455 ${height-y-10} l 447 ${height-y-10} m 455 ${height-y-18} l S Q`);
    }
    text(463,y+17,9,"Separado");
    y+=43;
    text(40,y,9,"FOTO",true); text(135,y,9,"MODELO",true); text(310,y,9,"COLOR",true); text(435,y,9,"TALLA",true); text(502,y,9,"PARES",true);
    y+=12;
  }
  newPage();
  const itemHeight = (item: OrderPdfItem) => Math.max(86,Math.max(wrap(`${item.code?item.code+" · ":""}${item.model}`,29).length,wrap(item.color,20).length)*12+20);
  for (const order of orders) {
    // Keep ordinary orders together so a worker can check all their shoes at once.
    const orderHeight = 55 + (order.items.length ? order.items.reduce((sum,item)=>sum+itemHeight(item)+6,0) : 40) + 12;
    if (y > 103 && y+orderHeight > bottom) newPage();
    orderHeader(order);
    if (!order.items.length) { text(40,y+18,10,"Sin calzados detallados: revisar pedido antes de separar."); y+=40; }
    for (const item of order.items) {
      const model = wrap(`${item.code?item.code+" · ":""}${item.model}`,29);
      const colors = wrap(item.color,20);
      const rowHeight = itemHeight(item);
      if (y+rowHeight > bottom) { text(40,y+10,9,"Este pedido continúa en la siguiente página.",true); newPage(); orderHeader(order,true); }
      const photo = item.image ? images.get(item.image) : null;
      if (photo && item.image) {
        const scale = Math.min(85/photo.width,74/photo.height), w=photo.width*scale, h=photo.height*scale;
        ops.push(`q ${w} 0 0 ${h} ${38+(85-w)/2} ${height-y-h-4} cm /Im${embedded.indexOf(item.image)} Do Q`);
      } else text(40,y+35,8,"Sin foto");
      model.forEach((value,i)=>text(135,y+18+i*12,10,value,true));
      colors.forEach((value,i)=>text(310,y+18+i*12,10,value));
      text(435,y+18,11,String(item.size),true);
      text(510,y+18,12,String(item.quantity),true);
      y+=rowHeight; line(y); y+=6;
    }
    y+=12;
  }
  return serializePdf(pages.map(page=>page.join("\n")),pages.map(()=>height),width,embedded,images);
}

export async function downloadWarehousePdf(orders: WarehousePdfOrder[], day: string, filter: string): Promise<void> {
  const items = orders.flatMap(order=>order.items);
  // Retry failed photos without leaving other PDF buttons waiting on an empty cache.
  for (const item of items) if (item.image && imageCache.has(item.image) && !imageCache.get(item.image)) imageCache.delete(item.image);
  await prepareOrderPdfImages({items});
  if (items.some(item=>!item.image || !imageCache.get(item.image))) {
    throw new Error("Faltan fotos de algunos calzados. Revisa los modelos o vuelve a intentar la descarga.");
  }
  const label = day ? day.split("-").reverse().join("/") : "Todas las fechas";
  downloadPdfFile(new File([buildWarehousePdf(orders,label,filter)],`RAHY-almacen-${day||"todos"}.pdf`,{type:"application/pdf"}));
}

export function downloadPdfFile(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadOrderPdf(order: OrderPdfData): Promise<void> {
  await prepareOrderPdfImages(order);
  downloadPdfFile(createOrderPdfFile(order));
}

export function orderPdfWhatsAppUrl(order: OrderPdfData): string {
  const digits = order.phone.replace(/\D/g, "");
  const phone = digits.length === 9 ? `51${digits}` : digits;
  const firstName = order.fullName.trim().split(/\s+/)[0] || "cliente";
  const message = `Hola ${firstName}, te compartimos el detalle de tu pedido ${order.id} en PDF. Gracias por comprar en RAHY PERÚ.\n\nPolítica de cambios:\n${EXCHANGE_POLICY_SUMMARY}\n\nPolítica de envíos:\n${SHIPPING_POLICY_SUMMARY}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

// Call directly from the click handler: sharing and opening windows need user activation.
// COMPARTIR: usa las capacidades del navegador y ofrece descarga cuando no puede adjuntar archivos.
export async function shareOrderPdf(order: OrderPdfData): Promise<"shared" | "cancelled" | "manual" | "popup-blocked"> {
  const file = createOrderPdfFile(order);
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      // Files only: some sharing targets do not accept a PDF and text together.
      await navigator.share({ files: [file] });
      return "shared";
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return "cancelled";
      // Do not open a window after awaiting share: the click activation has expired.
      throw cause;
    }
  }

  // Click-to-chat cannot attach local files. Keep a usable desktop fallback.
  const chat = window.open("about:blank", "_blank");
  if (chat) {
    chat.opener = null;
    chat.location.replace(orderPdfWhatsAppUrl(order));
  }
  downloadPdfFile(file);
  return chat ? "manual" : "popup-blocked";
}

/** Prepare a reusable, complete photo set for documents such as quotations. */
export async function loadPdfProductImages(items:OrderPdfItem[]):Promise<ReadonlyMap<string,PdfProductImage|null>> {
  for(const item of items)if(item.image&&imageCache.has(item.image)&&!imageCache.get(item.image))imageCache.delete(item.image);
  await prepareOrderPdfImages({items});
  if(items.some(item=>!item.image||!imageCache.get(item.image)))throw new Error("No se pudieron cargar todas las fotos. Vuelve a intentar la descarga.");
  return new Map(items.map(item=>[item.image!,imageCache.get(item.image!)!]));
}
