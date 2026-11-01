import { createHash, timingSafeEqual } from 'node:crypto';

// The quick-order request key contains a hashed random UUID, not a guessable order number.
// Domain separation keeps the tracking credential distinct from the idempotency key.
export function guestOrderAccessCode(orderId: string, requestKey: string): string | null {
  if (!/^q-[a-f0-9]{64}$/.test(requestKey)) return null;
  return createHash('sha256').update(`rahy-guest-tracking-v1:${orderId}:${requestKey}`).digest('hex').slice(0,32).toUpperCase();
}
export function validGuestOrderAccess(orderId: string, requestKey: string, input: string): boolean {
  const expected=guestOrderAccessCode(orderId,requestKey);
  const code=input.replace(/[\s-]/g,'').toUpperCase();
  return Boolean(expected && /^[A-F0-9]{32}$/.test(code) && timingSafeEqual(Buffer.from(expected),Buffer.from(code)));
}
