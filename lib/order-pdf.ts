export type OrderPdfItem = {
  model: string;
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
  items: OrderPdfItem[];
};

const PAGE_W = 420;
const PAGE_H = 595;
const MARGIN = 32;
const BOTTOM = 535;
const BRAND_DARK = "0.30 0.05 0.33";

const BRAND = "0.42 0.11 0.47";
const DARK = "0.16 0.16 0.16";
const GRAY = "0.52 0.52 0.52";
const SOFT = "0.95 0.92 0.96";
const ZEBRA = "0.969 0.957 0.976";
const WHITE = "1 1 1";
const CREAM = "0.92 0.86 0.95";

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

function pdfText(value: string): string {
  return latin1(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}

function approxWidth(size: number, value: string): number {
  return value.length * size * 0.52;
}

function wrap(value: string, maxChars: number): string[] {
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && (line.length + 1 + word.length > maxChars)) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export function buildOrderPdf(order: OrderPdfData): Uint8Array<ArrayBuffer> {
  const itemDate = new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeStyle: "short" }).format(new Date(order.createdAt));
  const advance = order.total - order.balance;
  const bodyFont = order.items.length > 16 ? 7.5 : 8.5;

  const pages: string[][] = [];
  let page: string[] = [];
  const emit = (value: string) => page.push(value);
  const yTop = (top: number) => PAGE_H - top;

  const text = (x: number, top: number, size: number, value: string, font = "F1", color = DARK) =>
    emit(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${yTop(top)} Tm (${pdfText(value)}) Tj ET`);
  const textRight = (right: number, top: number, size: number, value: string, font = "F1", color = DARK) =>
    text(right - approxWidth(size, value), top, size, value, font, color);
  const rule = (top: number, x1: number, x2: number, width = 0.6, color = "0.88 0.86 0.90") =>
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
    emit(`c ${x + width - radius} ${yB} ${x + width} ${yB} ${x + width} ${yB + radius}`);
    emit(`${x + width} ${yT - radius} l`);
    emit(`c ${x + width} ${yT - radius} ${x + width - radius} ${yT} ${x + width - radius} ${yT}`);
    emit(`${x + radius} ${yT} l`);
    emit(`c ${x + radius} ${yT} ${x} ${yT} ${x} ${yT - radius}`);
    emit(`${x} ${yB + radius} l`);
    emit(`c ${x} ${yB + radius} ${x + radius} ${yB} ${x + radius} ${yB}`);
    emit("f");
  };

  let y = 0;

  function masthead() {
    box(0, 64, 0, PAGE_W, BRAND);
    circle(32, 13, WHITE);
    text(48.5, 29, 12, "R", "F2", BRAND);
    text(84, 38, 14, "RAHY CALZADO PERU", "F2", WHITE);
    text(84, 60, 7, "VENTAS POR MAYOR Y MENOR · ENTREGAS POR AGENCIA SHALOM", "F1", CREAM);
    textRight(386, 36, 7, "Nº DE PEDIDO", "F2", CREAM);
    textRight(386, 52, 12, order.id, "F2", WHITE);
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
    rule(561, MARGIN, PAGE_W - MARGIN, 0.8);
    text(MARGIN, 545, 7, "RAHY CALZADO PERU · Gracias por tu compra", "F1", GRAY);
    textRight(PAGE_W - MARGIN, 545, 7, "Consulta el avance de tu pedido con tu DNI", "F1", GRAY);
  }

  function newPage(initial: boolean) {
    pages.push([]);
    page = pages[pages.length - 1];
    masthead();
    if (initial) {
      text(MARGIN + 2, 88, 13, "DETALLE DE TU PEDIDO", "F2", BRAND);
      textRight(PAGE_W - MARGIN, 92, 8, itemDate, "F1", GRAY);
      roundRect(102, 90, MARGIN, PAGE_W - MARGIN * 2, 10, SOFT);
      const client = (label: string, value: string, top: number, x: number) => {
        text(x, top, 7, label.toUpperCase(), "F2", BRAND);
        const valueTop = top + 15;
        const lines = wrap(value, Math.floor((386 - x) / (0.52 * 10)));
        lines.forEach((line, index) => text(x, valueTop + index * 11, 10, line, "F2"));
      };
      client("CLIENTE", order.fullName, 118, 44);
      client("DNI", order.dni, 162, 44);
      client("TELEFONO", order.phone, 118, 244);
      client("RECOJO EN AGENCIA", order.shalomAgency, 162, 244);
      text(MARGIN + 2, 212, 8, "PRODUCTOS DEL PEDIDO", "F2", BRAND);
      tableHeader(220);
      y = 248;
    } else {
      text(MARGIN + 2, 78, 8, "PRODUCTOS DEL PEDIDO · CONTINUACIÓN", "F2", BRAND);
      tableHeader(88);
      y = 114;
    }
  }

  function ensureSpace(needed: number) {
    if (y + needed + 8 <= BOTTOM) return;
    footer();
    newPage(false);
  }

  newPage(true);

  order.items.forEach((item, index) => {
    const model = `${item.code ? `${item.code} ` : ""}${item.model}`;
    const modelLines = wrap(model, Math.floor(146 / (0.52 * bodyFont)));
    const colorLines = wrap(item.color, Math.floor(72 / (0.52 * bodyFont)));
    const maxLines = Math.max(modelLines.length, colorLines.length);
    const rowH = maxLines === 1 ? 22 : 16 + maxLines * 10;
    ensureSpace(rowH + 2);
    if (index % 2 === 1) box(y, rowH, MARGIN, PAGE_W - MARGIN * 2, ZEBRA);
    const lineTop = y + 5;
    for (let i = 0; i < maxLines; i++) {
      const currentTop = lineTop + i * 10;
      if (modelLines[i]) text(MARGIN + 4, currentTop, bodyFont, modelLines[i]);
      if (colorLines[i]) text(186, currentTop, bodyFont, colorLines[i]);
    }
    text(260, lineTop, bodyFont, String(item.size));
    text(296, lineTop, bodyFont, String(item.quantity));
    textRight(386, lineTop, bodyFont, `S/ ${((item.price ?? 0) * item.quantity).toFixed(2)}`);
    y += rowH + 2;
  });

  ensureSpace(120);
  roundRect(y, 104, MARGIN, 186, 10, SOFT);
  text(40, y + 10, 7, "MEDIO DE PAGO Y ENTREGA", "F2", BRAND);
  const info = ["· Pago por Yape", "· Entrega: Agencia Shalom", "· WhatsApp: +51 912 512 980"];
  if (advance > 0.01) info.push(`· Adelanto de S/ ${advance.toFixed(2)} ya descontado`);
  info.forEach((line, index) => text(40, y + 28 + index * 13, 7.5, line, "F1", GRAY));

  const rightX = 232;
  roundRect(y, 104, rightX, PAGE_W - MARGIN - rightX, 10, SOFT);
  text(rightX + 8, y + 10, 7, "TOTAL DEL PEDIDO", "F2", BRAND);
  textRight(PAGE_W - MARGIN, y + 28, 13, `S/ ${order.total.toFixed(2)}`, "F2");
  rule(y + 42, rightX + 8, PAGE_W - MARGIN, 0.8, "0.88 0.86 0.90");
  roundRect(y + 48, 50, rightX + 8, PAGE_W - MARGIN - (rightX + 8) - 6, 9, BRAND);
  text(rightX + 16, y + 59, 6.5, "SALDO PENDIENTE", "F2", CREAM);
  textRight(PAGE_W - MARGIN - 6, y + 78, 14, `S/ ${order.balance.toFixed(2)}`, "F2", WHITE);
  y += 112;

  footer();

  const streams = pages.map((ops) => ops.join("\n"));
  const count = streams.length;
  const idOf = (n: number) => `${n} 0 R`;
  const kids = streams.map((_, index) => idOf(3 + index)).join(" ");
  const fontF1 = 3 + count;
  const fontF2 = 4 + count;
  const totalObjects = 4 + count * 2;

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
  putObj(1, "<</Type/Catalog/Pages 2 0 R>> endobj");
  putObj(2, `<</Type/Pages/Kids[${kids}]/Count ${count}>> endobj`);
  streams.forEach((_, index) => {
    const pageNum = 3 + index;
    const contents = 5 + count + index;
    putObj(pageNum, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PAGE_W} ${PAGE_H}]/Resources<</Font<</F1 ${idOf(fontF1)}/F2 ${idOf(fontF2)}>>>>/Contents ${idOf(contents)}>> endobj`);
  });
  putObj(fontF1, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>> endobj");
  putObj(fontF2, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>> endobj");
  streams.forEach((stream, index) => {
    const contents = 5 + count + index;
    putObj(contents, `<</Length ${stream.length}>> stream`);
    for (const streamLine of stream.split("\n")) putLine(streamLine);
    putLine("endstream endobj");
  });

  const xrefPosition = offsetBytes;
  lines.push("xref");
  lines.push(`0 ${totalObjects + 1}`);
  for (let i = 0; i <= totalObjects; i++) lines.push(`${String(i === 0 ? 0 : (objStart[i] ?? 0)).padStart(10, "0")} 00000 ${i === 0 ? "f" : "n"} `);
  lines.push(`trailer <</Size ${totalObjects}/Root 1 0 R>>`);
  lines.push("startxref");
  lines.push(String(xrefPosition));
  lines.push("%%EOF");

  const pdfString = lines.join("\n");
  const buffer = new ArrayBuffer(pdfString.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < pdfString.length; i++) bytes[i] = pdfString.charCodeAt(i) & 0xff;
  return bytes;
}

export function downloadOrderPdf(order: OrderPdfData): void {
  const bytes = buildOrderPdf(order);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const suffix = order.id.startsWith("RAHY-") ? order.id.slice(5) : order.id;
  anchor.href = url;
  anchor.download = `RAHY-${suffix}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}