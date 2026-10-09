import { del, get, put } from "@vercel/blob";
import { downloadReceipt, trustedReceiptUrl } from "./receipt-download";

export function receiptToken() {
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN?.trim();
  if (!token) throw new Error("Private receipt storage is unavailable");
  return token;
}

export function putReceipt(key: string, body: File | Blob) {
  return put(key, body, { access: "private", addRandomSuffix: false, token: receiptToken(), abortSignal: AbortSignal.timeout(20000) });
}

export function deleteReceipt(key: string, storedUrl?: string) {
  const legacy = storedUrl && /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(storedUrl);
  const token = legacy ? process.env.BLOB_PUBLIC_READ_WRITE_TOKEN : receiptToken();
  return del(key, { token, abortSignal: AbortSignal.timeout(5000) });
}

export async function readReceipt(key: string, storedUrl: string) {
  if (/^https:\/\/[a-z0-9-]+\.private\.blob\.vercel-storage\.com\//i.test(storedUrl)) {
    const object = await get(key, { access: "private", token: receiptToken(), useCache: false, abortSignal: AbortSignal.timeout(10000) });
    return object?.stream ? new Response(object.stream, { headers: { "Content-Type": object.headers.get("content-type") || "application/octet-stream" } }) : null;
  }
  const legacy = trustedReceiptUrl(storedUrl);
  if (legacy) {
    // Cancelled orders are immutable. Their historical URL identifies the copy
    // without changing the order or weakening the cancellation audit guard.
    const migratedKey = `receipts-migrated/${legacy.hostname.split(".")[0]}/${decodeURIComponent(legacy.pathname.slice(1))}`;
    const object = await get(migratedKey, { access: "private", token: receiptToken(), useCache: false, abortSignal: AbortSignal.timeout(10000) }).catch(() => null);
    if (object?.stream) return new Response(object.stream, { headers: { "Content-Type": object.headers.get("content-type") || "application/octet-stream" } });
  }
  // Only historical public receipts use this path during migration.
  return downloadReceipt(storedUrl);
}
