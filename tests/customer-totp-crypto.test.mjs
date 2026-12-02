// Regresión del hallazgo SAST gcm-no-tag-length (OWASP A02, CWE-310): el secreto TOTP cifrado con AES-256-GCM
// solo se descifra con la etiqueta de autenticación completa de 16 bytes.
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.CUSTOMER_SESSION_SECRET ||= 'secreto-de-prueba-totp';
const {encryptTotp, decryptTotp, totpSecret} = await import('../lib/customer-totp.ts');

test('el secreto TOTP cifrado se recupera intacto', () => {
  const secret = totpSecret();
  assert.equal(decryptTotp(encryptTotp(secret)), secret);
});

test('una etiqueta GCM truncada o alterada se rechaza', () => {
  const [iv, tag, data] = encryptTotp(totpSecret()).split('.');
  const short = Buffer.from(tag, 'base64url').subarray(0, 8).toString('base64url');
  assert.throws(() => decryptTotp([iv, short, data].join('.')));
  const altered = Buffer.from(tag, 'base64url'); altered[0] ^= 1;
  assert.throws(() => decryptTotp([iv, altered.toString('base64url'), data].join('.')));
});
