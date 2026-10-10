import test from 'node:test';
import assert from 'node:assert/strict';
import {startNeonBackupTunnel} from '../scripts/helpers/neon-backup-tunnel.mjs';

test('backup tunnel binds only loopback and releases its port when closed',async()=>{
 const tunnel=await startNeonBackupTunnel('ep-test.region.aws.neon.tech');
 assert.equal(tunnel.host,'127.0.0.1');assert.ok(Number(tunnel.port)>0);
 await tunnel.close();
 const {createServer}=await import('node:net');
 const server=createServer();
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(Number(tunnel.port),'127.0.0.1',resolve);});
 await new Promise(resolve=>server.close(resolve));
});
