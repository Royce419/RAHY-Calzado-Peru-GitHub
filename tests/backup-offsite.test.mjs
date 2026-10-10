import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash,randomBytes} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {encryptBackup} from '../scripts/helpers/backup-crypto.mjs';
import {uploadVerifiedBackup} from '../scripts/helpers/backup-offsite.mjs';

test('offsite backups upload only ciphertext and require matching bytes and denied anonymous access',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'rahy-offsite-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const bytes=encryptBackup(Buffer.from('private database'),randomBytes(32)),path=join(dir,'test.dump.aes');await writeFile(path,bytes);
 const manifest={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 for(const mode of ['valid','corrupt','oversized','public']){
  const uploads=[];
  const client={put:async(key,body,options)=>{assert.equal(options.access,'private');uploads.push({key,body});return {url:'https://test.private.blob.vercel-storage.com/backup'};},get:async()=>({stream:new Response(mode==='oversized'?Buffer.concat([bytes,bytes]):mode==='corrupt'?Buffer.alloc(bytes.length):bytes).body}),fetch:async()=>new Response(null,{status:mode==='public'?200:403})};
  if(mode==='valid'){const result=await uploadVerifiedBackup(path,manifest,'test-token',client);assert.equal(result.anonymousStatus,403);assert.equal(uploads.length,2);assert.deepEqual(uploads[0].body,bytes);assert.match(uploads[0].key,/^security-backups\/database\//);}
  else {await assert.rejects(uploadVerifiedBackup(path,manifest,'test-token',client));assert.equal(uploads.length,1);}
 }
 await writeFile(path,'plaintext');await assert.rejects(uploadVerifiedBackup(path,manifest,'test-token'));
});
