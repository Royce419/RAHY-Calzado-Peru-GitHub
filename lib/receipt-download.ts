export function trustedReceiptUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || !/^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i.test(url.hostname)) return null;
    return url;
  } catch { return null; }
}

// Stored URLs are still untrusted. Never follow redirects to an internal server.
export async function downloadReceipt(value: string) {
  const url = trustedReceiptUrl(value);
  if (!url) return null;
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000) });
  if (!response.ok || !["image/jpeg","image/png","image/webp"].includes((response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase())) return null;
  if (Number(response.headers.get("content-length")) > 5 * 1024 * 1024) { void response.body?.cancel(); return null; }
  return response;
}
export async function receiptBytes(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > 5 * 1024 * 1024) { void reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  } finally { reader.releaseLock(); }
}
