/**
 * FUNCIÓN PRINCIPAL: Validación del PNG preparado por el formulario y de sus píxeles en el servidor.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { unzlibSync } from "fflate";
import { checkWhitePhoto } from "./catalog-photo";

// Decode the bounded, non-interlaced PNG produced by the catalog form. Never accept
// client-supplied quality flags as a substitute for inspecting the uploaded pixels.
export async function validateCatalogPhoto(file: File) {
  if (!file.size || file.size > 4 * 1024 * 1024) throw new Error("La foto preparada debe pesar hasta 4 MB.");
  const data = new Uint8Array(await file.arrayBuffer()), view = new DataView(data.buffer);
  const invalid = () => new Error("Vuelve a seleccionar la foto en el formulario para prepararla.");
  if (data.length < 45 || ![137,80,78,71,13,10,26,10].every((n,i) => data[i] === n)) throw invalid();
  let offset = 8, width = 0, height = 0, channels = 0, end = false;
  const chunks: Uint8Array[] = [];
  while (offset + 12 <= data.length) {
    const length = view.getUint32(offset), type = String.fromCharCode(...data.slice(offset + 4, offset + 8));
    if (offset + length + 12 > data.length) throw invalid();
    const start = offset + 8;
    if (type === "IHDR") {
      if (offset !== 8 || length !== 13) throw invalid();
      width = view.getUint32(start); height = view.getUint32(start + 4);
      channels = data[start + 9] === 6 ? 4 : data[start + 9] === 2 ? 3 : 0;
      if (width !== 900 || height !== 900 || data[start + 8] !== 8 || !channels || data[start + 10] || data[start + 11] || data[start + 12]) throw invalid();
    } else if (type === "IDAT") chunks.push(data.slice(start, start + length));
    else if (type === "IEND") {end = true; break;}
    offset += length + 12;
  }
  if (!width || !end || !chunks.length) throw invalid();
  const compressed = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let position = 0; for (const chunk of chunks) {compressed.set(chunk, position); position += chunk.length;}
  const stride = width * channels, raw = unzlibSync(compressed, new Uint8Array((stride + 1) * height));
  if (raw.length !== (stride + 1) * height) throw invalid();
  const reconstructed = new Uint8Array(stride * height), rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]; if (filter > 4) throw invalid();
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x, a = x >= channels ? reconstructed[index - channels] : 0, b = y ? reconstructed[index - stride] : 0, c = y && x >= channels ? reconstructed[index - stride - channels] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const predictor = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? Math.floor((a + b) / 2) : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      reconstructed[index] = raw[y * (stride + 1) + 1 + x] + predictor;
    }
  }
  for (let i = 0; i < width * height; i++) {rgba[i * 4] = reconstructed[i * channels]; rgba[i * 4 + 1] = reconstructed[i * channels + 1]; rgba[i * 4 + 2] = reconstructed[i * channels + 2]; rgba[i * 4 + 3] = channels === 4 ? reconstructed[i * channels + 3] : 255;}
  checkWhitePhoto(rgba, width, height);
}
