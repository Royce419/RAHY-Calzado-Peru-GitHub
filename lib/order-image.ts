import type { OrderPdfData, PdfProductImage } from "./order-pdf";
import { EXCHANGE_POLICY_SUMMARY, SHIPPING_POLICY_SUMMARY } from "./store-policies";

type PhotoMap = ReadonlyMap<string, PdfProductImage | null>;

/** Copy a customer-facing image, never internal notes or pickup credentials. */
export async function copyOrderImage(order: OrderPdfData, photos: () => Promise<PhotoMap>): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined" ||
      (ClipboardItem.supports && !ClipboardItem.supports("image/png"))) {
    throw new Error("Este navegador no permite copiar imágenes. Usa Descargar PDF con fotos.");
  }
  // Pass the promise immediately to preserve the click activation in Safari.
  const image = photos().then((images) => renderOrderImage(order, images));
  // A denied clipboard write can finish before image preparation does.
  void image.catch(() => {});
  await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
}

export async function renderOrderImage(order: OrderPdfData, photos: PhotoMap): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la imagen del pedido.");
  const width = 1000, margin = 48, lineHeight = 32;
  ctx.font = "24px Arial";
  const wrap = (text: string, maxWidth: number): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const word of text.replace(/\s+/g, " ").trim().split(" ")) {
      if (line && ctx.measureText(`${line} ${word}`).width > maxWidth) { lines.push(line); line = ""; }
      for (const char of (line ? " " : "") + word) {
        if (line && ctx.measureText(line + char).width > maxWidth) { lines.push(line); line = ""; }
        line += char;
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  const customer = [order.fullName, `DNI: ${order.dni} · Teléfono: ${order.phone}`, `Agencia de envío: ${order.shalomAgency}`]
    .flatMap((value) => wrap(value, width - margin * 2));
  const rows = order.items.map((item) => {
    const lines = [
      `${item.code || ""} · ${item.model}`,
      `Color: ${item.color}`,
      `Talla: ${item.size} · Cantidad: ${item.quantity}`,
      `Subtotal: S/ ${((item.price || 0) * item.quantity).toFixed(2)}`,
    ].flatMap((value) => wrap(value, 620));
    return { item, lines, height: Math.max(190, lines.length * lineHeight + 40) };
  });
  const headerHeight = 190 + customer.length * lineHeight + 150;
  const policyFontSize = 14, policyLineHeight = 17;
  ctx.font = `${policyFontSize}px Arial`;
  const policies = [
    ["POLÍTICA DE CAMBIOS", EXCHANGE_POLICY_SUMMARY],
    ["POLÍTICA DE ENVÍOS", SHIPPING_POLICY_SUMMARY],
  ].map(([title, policy]) => ({ title, lines: wrap(policy, width - margin * 2) }));
  const policyHeight = policies.reduce((sum, policy) => sum + 24 + policy.lines.length * policyLineHeight, 0);
  const height = headerHeight + rows.reduce((sum, row) => sum + row.height, 0) + policyHeight + 70;
  if (height > 16000) throw new Error("Este pedido es demasiado largo para copiarlo en una imagen. Usa Descargar PDF con fotos.");
  canvas.width = width; canvas.height = height;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, width, height);
  const text = (value: string, x: number, y: number, size = 24, color = "#142b46", bold = false) => {
    ctx.fillStyle = color; ctx.font = `${bold ? "bold " : ""}${size}px Arial`; ctx.fillText(value, x, y);
  };
  ctx.fillStyle = "#0064cc"; ctx.fillRect(0, 0, width, 110);
  text("RAHY PERÚ", margin, 50, 34, "#fff", true);
  text(`Pedido ${order.id}`, margin, 87, 24, "#fff");
  text(new Intl.DateTimeFormat("es-PE", { dateStyle: "long", timeZone: "America/Lima" }).format(new Date(order.createdAt)), margin, 153);
  let y = 195;
  customer.forEach((line) => { text(line, margin, y); y += lineHeight; });
  y += 20;
  ctx.fillStyle = "#e6f2ff"; ctx.fillRect(margin, y, width - margin * 2, 100);
  [ ["TOTAL", order.total], ["RECIBIDO", order.total - order.balance], ["SALDO", order.balance] ].forEach(([label, value], index) => {
    const x = margin + 20 + index * 295;
    text(String(label), x, y + 32, 20);
    text(`S/ ${Number(value).toFixed(2)}`, x, y + 75, 30, "#0064cc", true);
  });
  y = headerHeight;
  for (const [index, row] of rows.entries()) {
    const photo = row.item.image ? photos.get(row.item.image) : null;
    if (!photo) throw new Error("No se pudieron cargar todas las fotos. Vuelve a intentarlo.");
    const bytes = new Uint8Array(photo.hex.match(/.{2}/g)!.map((hex) => parseInt(hex, 16)));
    const url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    try {
      const image = new Image(); image.src = url; await image.decode();
      ctx.fillStyle = index % 2 ? "#f4f8ff" : "#fff"; ctx.fillRect(0, y, width, row.height);
      const scale = Math.min(200 / image.naturalWidth, 160 / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.drawImage(image, margin + (200 - w) / 2, y + (row.height - h) / 2, w, h);
      row.lines.forEach((line, i) => text(line, 300, y + 38 + i * lineHeight));
    } finally { URL.revokeObjectURL(url); }
    y += row.height;
  }
  for (const policy of policies) {
    text(policy.title, margin, y + 16, policyFontSize + 2, "#000000", true);
    policy.lines.forEach((line, index) => text(line, margin, y + 33 + index * policyLineHeight, policyFontSize));
    y += 24 + policy.lines.length * policyLineHeight;
  }
  text("Gracias por tu compra · RAHY PERÚ", margin, y + 40, 24, "#0064cc");
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No se pudo crear la imagen.")), "image/png"));
}
