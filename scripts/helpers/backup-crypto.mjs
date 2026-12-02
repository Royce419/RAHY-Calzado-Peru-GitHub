import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const magic = Buffer.from("RAHYBACKUP1");
export function encryptBackup(bytes, key) {
  if (key.length !== 32) throw new Error("La clave de respaldo debe tener 32 bytes.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(magic);
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([magic, iv, cipher.getAuthTag(), encrypted]);
}

export function decryptBackup(bytes, key) {
  if (key.length !== 32 || bytes.length < magic.length + 28 || !bytes.subarray(0, magic.length).equals(magic)) {
    throw new Error("Respaldo o clave inválidos.");
  }
  const offset = magic.length;
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(offset, offset + 12), {authTagLength: 16});
  decipher.setAAD(magic);
  decipher.setAuthTag(bytes.subarray(offset + 12, offset + 28));
  return Buffer.concat([decipher.update(bytes.subarray(offset + 28)), decipher.final()]);
}
