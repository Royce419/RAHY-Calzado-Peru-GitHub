import test from 'node:test';
import assert from 'node:assert/strict';
import {guestOrderAccessCode,validGuestOrderAccess} from '../lib/guest-order-access.ts';
const key='q-'+'b'.repeat(64);
test('private credential is stable for retries and bound to one random guest key and order',()=>{
 const code=guestOrderAccessCode('701533',key);
 assert.match(code,/^[A-F0-9]{32}$/);
 assert.equal(guestOrderAccessCode('701533',key),code);
 assert.notEqual(guestOrderAccessCode('701534',key),code);
 assert.notEqual(guestOrderAccessCode('701533','q-'+'a'.repeat(64)),code);
 assert.ok(validGuestOrderAccess('701533',key,code.toLowerCase().match(/.{8}/g).join('-')));
 assert.equal(validGuestOrderAccess('701534',key,code),false);
 for(const invalid of ['', '12345678', '0'.repeat(32),'x'.repeat(32)])assert.equal(validGuestOrderAccess('701533',key,invalid),false);
 for(const invalid of ['', 'manual-key','q-123'])assert.equal(guestOrderAccessCode('701533',invalid),null);
});
