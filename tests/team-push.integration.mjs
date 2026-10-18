import test from 'node:test';
import assert from 'node:assert/strict';
import {createECDH,createHash,randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import ece from 'http_ece';
import {tsLoader} from './helpers/load-ts.mjs';

const uid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('encrypted order details reach only live owner and active staff sessions; logout removes device',async t=>{
 const db=new PGlite();let actor=null;const requests=[];
 const previousKey=process.env.WEB_PUSH_PRIVATE_JWK,originalFetch=globalThis.fetch;
 const vapid=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);process.env.WEB_PUSH_PRIVATE_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',vapid.privateKey));
 const password='test-password-hash',fingerprint=createHash('sha256').update(password).digest('hex');
 function q(text,values=[]){return {text,values,then(resolve,reject){return db.query(text,values).then(result=>result.rows).then(resolve,reject);}};}
 function sql(parts,...values){return q(parts.reduce((text,part,i)=>text+(i?'$'+i:'')+part,''),values);}
 sql.query=q;sql.transaction=async queries=>{await db.exec('BEGIN');try{const result=[];for(const query of queries)result.push((await db.query(query.text,query.values)).rows);await db.exec('COMMIT');return result;}catch(error){await db.exec('ROLLBACK');throw error;}};
 const load=tsLoader({db:{getDb:()=>sql},'./device-sessions':{ensureDeviceSessions:async()=>{}},'./owner-access':{isOwnerCustomer:row=>row.email==='owner@example.test'}});
 const push=load('lib/push-notifications.ts'),{pushHandlers}=load('lib/team-push-api.ts'),api=pushHandlers(async()=>actor);
 const browserKeys=new Map();let responseStatus=201;
 globalThis.fetch=async(endpoint,options)=>{requests.push({endpoint,options});return new Response(null,{status:responseStatus});};
 try{
  await db.exec(`CREATE TABLE rahy_customers(id uuid PRIMARY KEY,email text,password_hash text);CREATE TABLE rahy_staff(id uuid PRIMARY KEY,active boolean,role text,password_hash text);CREATE TABLE rahy_device_sessions(id uuid PRIMARY KEY,kind text,subject text,credential_hash text,expires_at timestamptz);CREATE TABLE rahy_orders(id text PRIMARY KEY,full_name text,items_json text,status text);`);
  await push.ensureOwnerPush();
  await db.query('INSERT INTO rahy_customers VALUES($1,$2,$3)',[uid(1),'owner@example.test',password]);
  for(const [n,role,active] of [[2,'operator',true],[3,'manager',true],[4,'operator',false],[5,'operator',true],[6,'operator',true]])await db.query('INSERT INTO rahy_staff VALUES($1,$2,$3,$4)',[uid(n),active,role,password]);
  for(let n=1;n<=6;n++){
   const sessionId=uid(n+10),kind=n===1?'owner':'staff';actor={kind,id:uid(n),sessionId};
   await db.query('INSERT INTO rahy_device_sessions VALUES($1,$2,$3,$4,$5)',[sessionId,n===1?'customer':'staff',uid(n),n===6?'old-password':fingerprint,n===5?'2020-01-01':'2099-01-01']);
   const key=createECDH('prime256v1');key.generateKeys();const auth=randomBytes(16),endpoint=`https://fcm.googleapis.com/fcm/send/test-${n}`;browserKeys.set(endpoint,{key,auth});
   const subscription={endpoint,keys:{p256dh:key.getPublicKey().toString('base64url'),auth:auth.toString('base64url')}};
   const response=await api.POST(new Request('https://example.test/api/admin/push',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:JSON.stringify(subscription)}));
   assert.equal(response.status,200,await response.text());
  }
  await db.query('INSERT INTO rahy_orders VALUES($1,$2,$3,$4)',['701500','Ana Pérez',JSON.stringify([{model:'Tundra',color:'Negro',size:38,quantity:2}]),'Debe']);
  await push.sendOwnerPush('701500','order');
  assert.equal(requests.length,3,'owner, active operator and active manager only');
  for(const {endpoint,options} of requests){
   const {key,auth}=browserKeys.get(endpoint),encrypted=Buffer.from(options.body);
   assert.equal(encrypted.includes(Buffer.from('Ana Pérez')),false);assert.equal(options.headers['Content-Encoding'],'aes128gcm');
   const message=JSON.parse(ece.decrypt(encrypted,{version:'aes128gcm',privateKey:key,authSecret:auth}).toString());
   assert.equal(message.title,'Ana Pérez · Nueva compra');assert.equal(message.body,'Cliente: Ana Pérez. Compró: 2× Tundra · Negro · talla 38');assert.equal(message.orderId,'701500');assert.equal('dni' in message,false);
   const wrong=createECDH('prime256v1');wrong.generateKeys();assert.throws(()=>ece.decrypt(encrypted,{version:'aes128gcm',privateKey:wrong,authSecret:auth}));
  }
  await db.query('DELETE FROM rahy_device_sessions WHERE id=$1',[uid(12)]);
  assert.equal((await db.query('SELECT * FROM rahy_team_push WHERE subject_id=$1',[uid(2)])).rows.length,0,'logout cascades to the device subscription');
  requests.length=0;responseStatus=410;await push.sendOwnerPush('701500','order');assert.equal(requests.length,2);assert.equal((await db.query("SELECT * FROM rahy_team_push WHERE subject_id IN ($1,$2)",[uid(1),uid(3)])).rows.length,0,'expired providers removed');
  requests.length=0;await push.sendOwnerPush('missing','order');assert.equal(requests.length,0);
  await db.query("UPDATE rahy_orders SET status='Anulado'");await push.sendOwnerPush('701500','order');assert.equal(requests.length,0);
 }finally{globalThis.fetch=originalFetch;if(previousKey===undefined)delete process.env.WEB_PUSH_PRIVATE_JWK;else process.env.WEB_PUSH_PRIVATE_JWK=previousKey;await db.close();}
});
