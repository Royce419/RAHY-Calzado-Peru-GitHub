import {customerIdFromRequest} from "./customer-auth";
import {isOwnerCustomer} from "./owner-access";
import {getDb,ensureCustomersTable} from "../db";
export async function ownerRequest(request:Request){
 const id=customerIdFromRequest(request);if(!id)return false;
 await ensureCustomersTable();const sql=getDb();
 const rows=await sql`SELECT id,email FROM rahy_customers WHERE id=${id} LIMIT 1`;
 return Boolean(rows[0]&&isOwnerCustomer(rows[0] as {id:string;email:string}));
}
