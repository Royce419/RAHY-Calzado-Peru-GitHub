import type {OrderPushKind} from './push-order-message';
import {after} from 'next/server';
import {sendOwnerPush} from './push-notifications';
import {scheduleNewOrderAlert} from './owner-alerts';
import {logServerError} from './security-log';
export function scheduleOwnerPush(orderId:string,kind:OrderPushKind='payment'){
 // A push failure must never roll back a sale or delete its uploaded receipt.
 try{after(async()=>{try{await sendOwnerPush(orderId,kind);}catch(cause){logServerError('Owner push unavailable',cause);}});}catch(cause){logServerError('Owner push scheduling unavailable',cause);}
 // New orders (store or panel) are also emailed to the primary owner only.
 if(kind==='order')scheduleNewOrderAlert(orderId);
}
