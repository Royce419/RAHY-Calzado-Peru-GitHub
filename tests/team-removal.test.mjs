import test from 'node:test';
import assert from 'node:assert/strict';
import {tsLoader} from './helpers/load-ts.mjs';

for (const action of ['disable','delete']) {
 test(`${action} removes authorization even when session cleanup fails`, async()=>{
  let active=true;
  const queries=[];
  const sql=async(parts,...values)=>{
   const query=parts.join('?');queries.push(query);
   if(query.startsWith('UPDATE rahy_staff')){active=values[0];return [{id:values[1]}];}
   throw new Error('Unexpected query');
  };
  const load=tsLoader({
   db:{getDb:()=>sql},
   '../../../../lib/request-security':{checkMutationRequest:()=>null,readJsonBody:r=>r.json()},
   '../../../../lib/owner-request':{ownerRequest:async()=>true},
   '../../../../lib/staff-auth':{ensureStaff:async()=>{},revokeStaffSessions:async()=>{
    assert.equal(active,false);throw new Error('Session cleanup unavailable');
   }},
   '../../../../lib/customer-auth':{},
  });
  const {POST}=load('app/api/owner/team/route.ts');
  await assert.rejects(POST(new Request('https://example.test/api/owner/team',{
   method:'POST',body:JSON.stringify({action,id:'00000000-0000-4000-8000-000000000001'}),
  })),/Session cleanup unavailable/);
  assert.equal(active,false);
  assert.equal(queries.length,1);
 });
}
