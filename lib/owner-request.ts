import {customerIdFromRequest} from "./customer-auth";
import {isOwnerCustomer} from "./owner-access";
import {getDb,ensureCustomersTable} from "../db";
async function readOwner(request:Request){
 const id=customerIdFromRequest(request);if(!id||id!==process.env.OWNER_CUSTOMER_ID?.trim())return false;
 await ensureCustomersTable();const sql=getDb();
 const rows=await sql`SELECT id,email FROM rahy_customers WHERE id=${id} LIMIT 1`;
 return Boolean(rows[0]&&isOwnerCustomer(rows[0] as {id:string;email:string}));
}

const requestOwners=new WeakMap<Request,Promise<boolean>>();
export function ownerRequest(request:Request){
 let result=requestOwners.get(request);
 if(!result){result=readOwner(request);requestOwners.set(request,result);}
 return result;
}
