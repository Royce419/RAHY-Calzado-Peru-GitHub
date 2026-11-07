/** Resize local catalog photos before downloading them for previews or PDF canvases. */
export function orderImageUrl(src: string, width: 128 | 384 = 128): string {
  // External uploads and non-catalog assets retain their original URL.
  if (!src.startsWith("/catalog/")) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;
}
