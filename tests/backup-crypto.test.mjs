import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { encryptBackup, decryptBackup } from "../scripts/helpers/backup-crypto.mjs";

test("backup encryption restores original bytes and rejects tampering and another key", () => {
  const key = randomBytes(32), source = randomBytes(8192);
  const encrypted = encryptBackup(source, key);
  assert.deepEqual(decryptBackup(encrypted, key), source);
  assert.notDeepEqual(encryptBackup(source, key), encrypted);
  assert.throws(() => decryptBackup(encrypted, randomBytes(32)));
  for (const position of [0, 12, 26, encrypted.length - 1]) {
    const corrupted = Buffer.from(encrypted);
    corrupted[position] ^= 1;
    assert.throws(() => decryptBackup(corrupted, key));
  }
  assert.throws(() => decryptBackup(Buffer.alloc(3), key));
});
