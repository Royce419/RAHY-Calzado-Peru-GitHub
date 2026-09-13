/**
 * FUNCIÓN PRINCIPAL: Revisa fondo blanco y tamaño visible del calzado y prepara la foto en el navegador.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export function checkWhitePhoto(pixels: Uint8ClampedArray | Uint8Array, width: number, height: number) {
  let edges = 0, white = 0, foreground = 0;
  let left = width, top = height, right = 0, bottom = 0;
  const band = Math.max(1, Math.round(Math.min(width, height) * .015));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const alpha = pixels[i + 3] / 255;
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]].map(channel => channel * alpha + 255 * (1 - alpha));
    if (x < band || y < band || x >= width - band || y >= height - band) {
      edges++; if (Math.min(...rgb) >= 238 && Math.max(...rgb) - Math.min(...rgb) < 16) white++;
    }
    if (Math.min(...rgb) < 225) { foreground++; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  }
  if (white / edges < .94) throw new Error("La foto necesita fondo blanco y margen alrededor del calzado. Sube otra foto ya preparada.");
  if (foreground / (width * height) < .008 || Math.max((right - left) / width, (bottom - top) / height) < .45) throw new Error("El calzado se ve demasiado pequeño o no se distingue. Usa una foto más cercana y nítida.");
  return {left, top, right, bottom};
}

export async function prepareCatalogPhoto(file: File): Promise<File> {
  if (!file.size || file.size > 10 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Sube fotos JPG, PNG o WEBP de hasta 10 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    if (Math.min(bitmap.width, bitmap.height) < 350 || bitmap.width * bitmap.height > 40_000_000) throw new Error("Usa una foto de al menos 350 píxeles por lado y hasta 40 megapíxeles.");
    const probe = document.createElement("canvas");
    const scale = Math.min(1, 700 / Math.max(bitmap.width, bitmap.height));
    probe.width = Math.round(bitmap.width * scale); probe.height = Math.round(bitmap.height * scale);
    const context = probe.getContext("2d", {willReadFrequently: true})!;
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, probe.width, probe.height); context.drawImage(bitmap, 0, 0, probe.width, probe.height);
    checkWhitePhoto(context.getImageData(0, 0, probe.width, probe.height).data, probe.width, probe.height);
    // Keep the entire original frame so pale shoe details are never cropped away.
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 900;
    const output = canvas.getContext("2d")!; output.fillStyle = "#ffffff"; output.fillRect(0, 0, 900, 900);
    const fit = 850 / Math.max(bitmap.width, bitmap.height), w = bitmap.width * fit, h = bitmap.height * fit;
    output.drawImage(bitmap, (900 - w) / 2, (900 - h) / 2, w, h);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("No se pudo preparar la foto.")), "image/png"));
    return new File([blob], "calzado.png", {type: "image/png"});
  } finally { bitmap.close(); }
}
