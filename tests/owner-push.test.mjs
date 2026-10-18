import test from 'node:test';
import assert from 'node:assert/strict';
import {tsLoader} from './helpers/load-ts.mjs';
const {validPushEndpoint,pushAuthorization,pushPublicKey}=tsLoader({db:{getDb:()=>{throw new Error('Unexpected database');}}})('lib/push-notifications.ts');
test('push rejects arbitrary hosts, credentials, ports and misleading provider suffixes',()=>{
 for(const endpoint of ['http://fcm.googleapis.com/x','https://localhost/x','https://169.254.169.254/x','https://fcm.googleapis.com.evil.test/x','https://user@fcm.googleapis.com/x','https://fcm.googleapis.com:444/x','https://evilnotify.windows.com/x','https://web.push.apple.com/x#secret'])assert.equal(validPushEndpoint(endpoint),false,endpoint);
 for(const endpoint of ['https://fcm.googleapis.com/fcm/send/test','https://updates.push.services.mozilla.com/wpush/v2/test','https://web.push.apple.com/test','https://wns.notify.windows.com/test'])assert.equal(validPushEndpoint(endpoint),true);
});
test('VAPID JWT has the correct signature, audience, expiry and public key without exposing private d',async()=>{
 const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);const jwk=await crypto.subtle.exportKey('jwk',keys.privateKey);
 const auth=await pushAuthorization('https://fcm.googleapis.com/fcm/send/test',jwk,'mailto:test@example.test',1000000);
 const token=auth.match(/vapid t=([^,]+)/)[1],parts=token.split('.');
 assert.deepEqual(JSON.parse(Buffer.from(parts[1],'base64url')),{aud:'https://fcm.googleapis.com',exp:4600,sub:'mailto:test@example.test'});
 assert.equal(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,Buffer.from(parts[2],'base64url'),new TextEncoder().encode(parts.slice(0,2).join('.'))),true);
 assert.equal(auth.includes(jwk.d),false);assert.equal(Buffer.from(auth.split('k=')[1],'base64url').length,65);
 const previous=process.env.WEB_PUSH_PRIVATE_JWK;try{process.env.WEB_PUSH_PRIVATE_JWK=JSON.stringify(jwk);assert.equal(pushPublicKey(),auth.split('k=')[1]);process.env.WEB_PUSH_PRIVATE_JWK='invalid';assert.equal(pushPublicKey(),null);}finally{if(previous===undefined)delete process.env.WEB_PUSH_PRIVATE_JWK;else process.env.WEB_PUSH_PRIVATE_JWK=previous;}
});
