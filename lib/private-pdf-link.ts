import { createHmac, timingSafeEqual } from "node:crypto";

const LIFETIME = 24 * 60 * 60;
const validKey = (key: string) => /^order-pdf\/\d{4}-\d{2}-\d{2}\/[A-Za-z0-9-]{1,130}\.pdf$/.test(key);
function signature(key: string, expires: number, secret: string) {
  return createHmac("sha256", secret).update(`rahy-order-pdf\n${key}\n${expires}`).digest("hex");
}
export function createPdfLink(key: string, secret: string, now = Date.now()) {
  if (!validKey(key) || !secret) throw new Error("Invalid PDF link configuration");
  const expires = Math.floor(now / 1000) + LIFETIME;
  return new URLSearchParams({ key, expires: String(expires), signature: signature(key, expires, secret) });
}
export function validPdfLink(params: URLSearchParams, secret: string, now = Date.now()) {
  const key = params.get("key") || "", expires = Number(params.get("expires")), signed = params.get("signature") || "";
  const current = Math.floor(now / 1000);
  if (!secret || !validKey(key) || !Number.isSafeInteger(expires) || expires <= current || expires > current + LIFETIME || !/^[a-f0-9]{64}$/.test(signed)) return false;
  return timingSafeEqual(Buffer.from(signed, "hex"), Buffer.from(signature(key, expires, secret), "hex"));
}
