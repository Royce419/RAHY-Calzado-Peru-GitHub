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

const BRAND = "0.42 0.11 0.47";
const DARK = "0.16 0.16 0.16";
const GRAY = "0.52 0.52 0.52";
const SOFT = "0.95 0.92 0.96";
const LINE = "0.90 0.90 0.90";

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
  const ops: string[] = [];
  const emit = (value: string) => ops.push(value);
  const y = (top: number) => PAGE_H - top;

  const text = (x: number, top: number, size: number, value: string, font = "F1", color = DARK) =>
    emit(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${y(top)} Tm (${pdfText(value)}) Tj ET`);
  const textRight = (right: number, top: number, size: number, value: string, font = "F1", color = DARK) =>
    text(right - approxWidth(size, value), top, size, value, font, color);
  const rule = (top: number, x1: number, x2: number, width = 0.6, color = LINE) =>
    emit(`q ${width} w ${color} RG ${x1} ${y(top)} m ${x2} ${y(top)} l S Q`);
  const box = (top: number, height: number, x = MARGIN, width = PAGE_W - MARGIN * 2, color = SOFT) =>
    emit(`${color} rg ${x} ${y(top + height)} ${width} ${height} re f`);

  const itemDate = new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeStyle: "short" }).format(new Date(order.createdAt));
  const fontSize = order.items.length > 16 ? 7 : 8.5;
  const rowH = order.items.length > 16 ? 12 : 18;

  box(24, 66, 0, PAGE_W, BRAND);
  text(MARGIN, 40, 15, "RAHY CALZADO PERU", "F2", "1 1 1");
  text(MARGIN, 60, 8, "VENTAS POR MAYOR Y MENOR · PAGOS Y CONFIRMACIONES POR YAPE", "F1", "1 1 1");
  textRight(PAGE_W - MARGIN, 51, 11, `Nº ${order.id}`, "F2", "1 1 1");

  text(MARGIN, 112, 13, "DETALLE DE TU PEDIDO", "F2");
  textRight(PAGE_W - MARGIN, 116, 8, itemDate, "F1", GRAY);

  box(132, 76);
  const clientRow = (label: string, value: string, top: number, x = MARGIN) => {
    text(x, top, 7, label.toUpperCase(), "F2", BRAND);
    text(x, top + 11, 10, value, "F2");
  };
  clientRow("CLIENTE", order.fullName, 142);
  clientRow("DNI", order.dni, 168);
  clientRow("TELEFONO", order.phone, 194);
  clientRow("RECOJO EN AGENCIA", order.shalomAgency, 142, 220);

  const headY = 224;
  box(headY, 18, 0, PAGE_W, BRAND);
  const headCell = (x: number, value: string) => emit(`BT /F2 8 Tf 1 1 1 rg 1 0 0 1 ${x} ${y(headY + 12.5)} Tm (${pdfText(value)}) Tj ET`);
  headCell(MARGIN + 4, "CALZADO");
  headCell(190, "COLOR");
  headCell(272, "TALLA");
  headCell(316, "CANT.");
  headCell(338, "SUBTOTAL");

  let rowTop = headY + 24;
  const modelCol = MARGIN + 4;
  const colorCol = 190;
  const sizeCol = 272;
  const qtyCol = 316;
  const totalCol = 338;

  order.items.forEach((item, index) => {
    const model = `${item.code ? `${item.code} ` : ""}${item.model}`;
    const modelLines = wrap(model, Math.floor(142 / (0.52 * fontSize)));
    const colorLines = wrap(item.color, Math.floor(80 / (0.52 * fontSize)));
    const maxLines = Math.max(modelLines.length, colorLines.length);
    for (let i = 0; i < maxLines; i++) {
      const currentTop = rowTop + i * (fontSize + 3);
      if (modelLines[i]) text(modelCol, currentTop, fontSize, modelLines[i]);
      if (colorLines[i]) text(colorCol, currentTop, fontSize, colorLines[i]);
    }
    text(sizeCol, rowTop, fontSize, String(item.size));
    text(qtyCol, rowTop, fontSize, String(item.quantity));
    textRight(totalCol + 40, rowTop, fontSize, `S/ ${((item.price ?? 0) * item.quantity).toFixed(2)}`);
    if (index < order.items.length - 1) rule(rowTop + fontSize + 7, modelCol, PAGE_W - MARGIN);
    rowTop += maxLines * (fontSize + 3) + rowH * 0.28 + 4;
  });

  rowTop += 6;
  box(rowTop, 54, 0, PAGE_W, SOFT);
  text(MARGIN, rowTop + 12, 9, "TOTAL DEL PEDIDO", "F2", BRAND);
  textRight(PAGE_W - MARGIN, rowTop + 12, 11, `S/ ${order.total.toFixed(2)}`, "F2");
  text(MARGIN, rowTop + 32, 9, "SALDO PENDIENTE", "F2", BRAND);
  textRight(PAGE_W - MARGIN, rowTop + 32, 11, `S/ ${order.balance.toFixed(2)}`, "F2");
  const advance = order.total - order.balance;
  if (advance > 0.01) text(MARGIN, rowTop + 47, 7, `Ya se descontó el adelanto de S/ ${advance.toFixed(2)} del total.`, "F1", GRAY);
  rowTop += 60;

  if (rowTop < PAGE_H - 40) {
    text(MARGIN, PAGE_H - 26, 7, "Gracias por tu compra. Presenta tu DNI al momento de recoger.", "F1", GRAY);
    textRight(PAGE_W - MARGIN, PAGE_H - 26, 7, "Consulta el avance con tu DNI en la página de seguimiento", "F1", GRAY);
  }

  const stream = ops.join("\n");
  const lines: string[] = [];
  const starts: number[] = [];
  let offsetBytes = 0;
  const put = (line: string) => {
    starts.push(offsetBytes);
    const encoded = latin1(line);
    lines.push(encoded);
    offsetBytes += encoded.length + 1;
  };

  put("%PDF-1.4");
  put("1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj");
  put("2 0 obj <</Type/Pages/Kids[3 0 R]/Count 1>> endobj");
  put("3 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 420 595]/Resources<</Font<</F1 4 0 R/F2 5 0 R>>>>/Contents 6 0 R>> endobj");
  put("4 0 obj <</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>> endobj");
  put("5 0 obj <</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>> endobj");
  put(`6 0 obj <</Length ${stream.length}>> stream`);
  for (const line of stream.split("\n")) lines.push(latin1(line));
  offsetBytes = lines.reduce((sum, line) => sum + line.length + 1, 0);
  put("endstream endobj");

  const xrefPosition = offsetBytes;
  lines.push("xref");
  lines.push("0 7");
  for (let i = 0; i < 7; i++) lines.push(`${String(i === 0 ? 0 : starts[i]).padStart(10, "0")} 00000 ${i === 0 ? "f" : "n"} `);
  lines.push("trailer <</Size 7/Root 1 0 R>>");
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