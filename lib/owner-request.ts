/**
 * FUNCIÓN PRINCIPAL: Comprobación de que una petición pertenece al propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {customerIdFromRequest} from "./customer-auth";
import {isOwnerCustomer} from "./owner-access";
import {getDb,ensureCustomersTable} from "../db";
async function readOwner(request:Request){
 const id=customerIdFromRequest(request);if(!id||id!==process.env.OWNER_CUSTOMER_ID?.trim())return false;
 const sql=getDb();
 const read=()=>sql`SELECT id,email FROM rahy_customers WHERE id=${id} LIMIT 1`;
 const rows=await read().catch(async(error:{code?:string})=>{
 if(!["42P01","42703"].includes(error.code||""))throw error;
 await ensureCustomersTable();return read();
 });
 return Boolean(rows[0]&&isOwnerCustomer(rows[0] as {id:string;email:string}));
}

const requestOwners=new WeakMap<Request,Promise<boolean>>();
export function ownerRequest(request:Request){
 let result=requestOwners.get(request);
 if(!result){result=readOwner(request);requestOwners.set(request,result);}
 return result;
}
