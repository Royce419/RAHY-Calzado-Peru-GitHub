const MAX_BYTES = 5 * 1024 * 1024;

// MIME supplied by the browser is untrusted: inspect the uploaded bytes too.
export async function validReceiptImage(file: File) {
  if (!file.size || file.size > MAX_BYTES) return false;
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes.length < 12) return false;
  if (file.type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (file.type === "image/png") return [137,80,78,71,13,10,26,10].every((value, index) => bytes[index] === value);
  if (file.type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}
