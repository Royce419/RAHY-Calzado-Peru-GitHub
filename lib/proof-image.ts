/**
 * FUNCIÓN PRINCIPAL: Lectura y preparación de comprobantes pegados, arrastrados o elegidos como archivo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
const MAX_PROOF_SIZE = 5 * 1024 * 1024;

// Read the transfer synchronously: browsers clear its contents after the event.
export function proofTransferSource(data: DataTransfer): File | string | undefined {
  const files = [...Array.from(data.files), ...Array.from(data.items || []).flatMap((item) => {
    const file = item.kind === "file" ? item.getAsFile() : null;
    return file ? [file] : [];
  })];
  const file = files.find((item) => item.type.startsWith("image/")) || files[0];
  if (file) return file;
  const html = data.getData("text/html");
  const src = html ? new DOMParser().parseFromString(html, "text/html").querySelector("img")?.getAttribute("src") : undefined;
  const uri = data.getData("text/uri-list").split(/\r?\n/).find((line) => line.trim() && !line.startsWith("#"));
  const candidate = src || uri || data.getData("text/plain").trim();
  return /^(https?:\/\/|blob:|data:image\/)/i.test(candidate || "") ? candidate : undefined;
}

export async function validateProofImage(file: File): Promise<File> {
  if (!file.size) throw new Error("La imagen está vacía. Copia o descarga la foto completa e inténtalo otra vez.");
  if (file.size > MAX_PROOF_SIZE) throw new Error("La foto debe pesar como máximo 5 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const type = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "image/jpeg"
    : [137,80,78,71,13,10,26,10].every((value, index) => bytes[index] === value) ? "image/png"
    : String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP" ? "image/webp" : "";
  if (!type) throw new Error("Adjunta una imagen JPG, PNG o WEBP. También puedes pegar una captura de pantalla.");
  const extension = type === "image/jpeg" ? "jpg" : type.split("/")[1];
  return new File([file], /\.(jpe?g|png|webp)$/i.test(file.name) ? file.name : `comprobante.${extension}`, { type });
}

export async function readProofImage(source: File | string): Promise<File> {
  if (typeof source !== "string") return validateProofImage(source);
  if (!/^(https?:\/\/|blob:|data:image\/)/i.test(source)) throw new Error("El enlace no corresponde a una imagen.");
  let response: Response;
  try {
    response = await fetch(source, { credentials: "omit", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("download");
  } catch {
    throw new Error("No se pudo acceder a esa foto. En WhatsApp, abre la imagen y elige Copiar imagen para pegarla aquí, o descárgala y selecciónala.");
  }
  const blob = await response.blob();
  return validateProofImage(new File([blob], "comprobante", { type: blob.type }));
}


export function proofTransferSources(data: DataTransfer): Array<File | string> {
  const files = Array.from(data.files);
  if (files.length) return files;
  const items = Array.from(data.items || []).flatMap(item => {
    const file = item.kind === "file" ? item.getAsFile() : null;
    return file ? [file] : [];
  });
  if (items.length) return items;
  const source = proofTransferSource(data);
  return source ? [source] : [];
}
