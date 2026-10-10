import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { get, put } from '@vercel/blob';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export async function uploadVerifiedBackup(path, manifest, token, client = {get, put, fetch}) {
  if (!token?.trim()) throw new Error('Falta el token del almacén privado.');
  const bytes = await readFile(path);
  if (!bytes.subarray(0, 11).equals(Buffer.from('RAHYBACKUP1')) || bytes.length !== manifest.bytes || digest(bytes) !== manifest.sha256)
    throw new Error('El archivo no coincide con el respaldo cifrado.');
  const key = `security-backups/database/${basename(path)}`;
  const options = {access:'private',token,addRandomSuffix:false,contentType:'application/octet-stream',abortSignal:AbortSignal.timeout(120000)};
  const blob = await client.put(key, bytes, options);
  const url = new URL(blob.url);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/.test(url.hostname)) throw new Error('Destino de respaldo inválido.');
  const remote = await client.get(key, {access:'private',token,useCache:false,abortSignal:AbortSignal.timeout(120000)});
  if (!remote?.stream) throw new Error('No se pudo verificar la copia remota.');
  const reader = remote.stream.getReader();
  const hash = createHash('sha256');let length=0;
  try {
    while (true) {const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>bytes.length)throw new Error('Copia remota demasiado extensa.');hash.update(value);}
  } finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
  if (length !== bytes.length || hash.digest('hex') !== manifest.sha256) throw new Error('La copia remota no coincide.');
  const anonymous = await client.fetch(url, {redirect:'error',signal:AbortSignal.timeout(20000)});
  await anonymous.body?.cancel();
  if (anonymous.status !== 403 && anonymous.status !== 401) throw new Error('No se confirmó el bloqueo del acceso público.');
  const result = {provider:'vercel-private',key,url:blob.url,sha256:manifest.sha256,bytes:length,verifiedAt:new Date().toISOString(),anonymousStatus:anonymous.status};
  await client.put(key+'.json',JSON.stringify({...manifest,remote:result},null,2)+'\n',{...options,contentType:'application/json',abortSignal:AbortSignal.timeout(20000)});
  return result;
}
