import {ownerRequest} from './owner-request';
import {staffFromRequest} from './staff-auth';
import {customerIdFromRequest} from './customer-auth';
import {deviceSessionFromRequest} from './device-sessions';
export type PushRecipient={kind:'owner'|'staff';id:string;sessionId:string};
export async function pushRecipient(request:Request,ownerOnly=false):Promise<PushRecipient|null>{
 if(await ownerRequest(request)){
  const id=await customerIdFromRequest(request),session=await deviceSessionFromRequest(request,'customer');
  return id&&session?.subject===id?{kind:'owner',id,sessionId:session.id}:null;
 }
 if(ownerOnly)return null;
 const staff=await staffFromRequest(request);
 if(!staff||!['operator','manager'].includes(staff.role))return null;
 const session=await deviceSessionFromRequest(request,'staff');
 return session?.subject===staff.id?{kind:'staff',id:staff.id,sessionId:session.id}:null;
}
