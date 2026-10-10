import test from 'node:test';
import assert from 'node:assert/strict';
import {startNeonBackupTunnel} from '../scripts/helpers/neon-backup-tunnel.mjs';

test('backup tunnel rejects destinations outside Neon before opening a listener',async()=>{
 for(const host of ['localhost','127.0.0.1','example.com','ep-test.region.aws.neon.tech.evil.com','ep-test.region.aws.neon.tech/redirect','user@ep-test.region.aws.neon.tech'])await assert.rejects(startNeonBackupTunnel(host),/Servidor Neon no válido/);
});
