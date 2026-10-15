/** Pixel tools for the catalog editor. Background cleanup only affects connected border pixels. */
export function cleanCatalogBackground(data: Uint8ClampedArray, width: number, height: number, tolerance: number) {
  const output = new Uint8ClampedArray(data);
  const samples = [0, width - 1, (height - 1) * width, width * height - 1];
  const color = [0, 1, 2].map(c => samples.map(p => data[p * 4 + c]).sort((a, b) => a - b)[1]);
  const seen = new Uint8Array(width * height), queue = new Int32Array(width * height);
  let head = 0, tail = 0;
  function visit(p: number) {
    if (seen[p]) return;
    seen[p] = 1;
    const i = p * 4;
    if (data[i + 3] > 10 && Math.max(...color.map((v, c) => Math.abs(v - data[i + c]))) > tolerance) return;
    queue[tail++] = p;
  }
  for (let x = 0; x < width; x++) {visit(x); visit((height - 1) * width + x);}
  for (let y = 0; y < height; y++) {visit(y * width); visit(y * width + width - 1);}
  while (head < tail) {
    const p = queue[head++], x = p % width, y = Math.floor(p / width);
    output[p * 4 + 3] = 0;
    if (x) visit(p - 1); if (x + 1 < width) visit(p + 1);
    if (y) visit(p - width); if (y + 1 < height) visit(p + width);
  }
  return output;
}
export function catalogSubjectBounds(data: Uint8ClampedArray, width: number, height: number) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 20 || Math.min(data[i], data[i + 1], data[i + 2]) >= 245) continue;
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (right < left) throw new Error("No se distingue el calzado. Reduce la limpieza o selecciona otra foto.");
  // Preserve a margin for pale soles and highlights around the detected subject.
  const margin = Math.ceil(Math.max(width, height) * .035);
  return {left: Math.max(0, left - margin), top: Math.max(0, top - margin), right: Math.min(width - 1, right + margin), bottom: Math.min(height - 1, bottom + margin)};
}
