/**
 * FUNCIÓN PRINCIPAL: Consulta y operaciones del perfil del cliente autenticado.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { isOwnerCustomer } from "../../../../lib/owner-access";
import { NextResponse } from "next/server";
import { ensureCustomersTable, getDb } from "../../../../db";
import { CUSTOMER_COOKIE, customerCookieOptions, customerIdFromRequest } from "../../../../lib/customer-auth";
async function handleGet(request:Request){const id=customerIdFromRequest(request);if(!id)return Response.json({customer:null},{headers:{"Cache-Control":"no-store"}});await ensureCustomersTable();const sql=getDb();const rows=await sql`SELECT id,full_name,email FROM rahy_customers WHERE id=${id} LIMIT 1` as Array<{id:string;full_name:string;email:string}>;return Response.json({customer:rows[0]?{name:rows[0].full_name,email:rows[0].email,isOwner:isOwnerCustomer(rows[0])}:null},{headers:{"Cache-Control":"no-store"}});}
export async function DELETE(){const response=NextResponse.json({ok:true});response.cookies.set(CUSTOMER_COOKIE,"",{...customerCookieOptions,maxAge:0});return response;}

export async function GET(request: Request) {
 try { return await handleGet(request); } catch {
 return Response.json({error: "No pudimos consultar tu cuenta o tus pedidos. Inténtalo nuevamente en unos minutos."}, {status: 503, headers: {"Cache-Control": "private, no-store"}});
 }
}
