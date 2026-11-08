import { checkMutationRequest, readFormBody } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Valida el acceso administrativo y establece la sesión correspondiente.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { isOwnerCustomer } from "../../../../lib/owner-access";
import { ADMIN_SESSION_MAX_AGE } from "../../../../lib/admin-session";
import { ensureStaff, newStaffSession, STAFF_COOKIE } from "../../../../lib/staff-auth";
import { ensureCustomersTable, getDb } from "../../../../db";
import { CUSTOMER_COOKIE, customerCookieOptions, customerSessionValue, validCustomerPassword } from "../../../../lib/customer-auth";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieValue, validAdminPassword } from "../../../../lib/admin-auth";
import { clearLoginFailures, reserveLoginAttempt } from "../../../../lib/login-rate-limit";
import { revokeRequestSessions } from "../../../../lib/device-sessions";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const candidate=new URL(request.url).searchParams.get("pedido")||"";
  const params = new URL(request.url).searchParams;
  const mobile = params.get("vista") === "movil";
  const calls = params.get("vista") === "llamadas";
  const callRoom = ["equipo", "ventas", "reunion"].includes(params.get("sala") || "") ? params.get("sala")! : "equipo";
  const viewQuery = mobile ? "&vista=movil" : calls ? `&vista=llamadas&sala=${callRoom}` : "";
  const orderQuery=/^[A-Za-z0-9-]{1,80}$/.test(candidate)?`&pedido=${encodeURIComponent(candidate)}`:"";
  const rate = await reserveLoginAttempt(request);
  if (rate.blocked) return NextResponse.redirect(new URL(`/admin-login?error=locked&retry=${rate.retryAfter}${orderQuery}${viewQuery}`, request.url), 303);
  const form = await readFormBody(request);
  const password = String(form.get("password") || "");
  const email=String(form.get("email")||"").trim().toLowerCase();
  let staffToken="";
  let valid=false;
  let ownerId="";
  let ownerPasswordHash="";
  if(email){
    const sql=getDb();
    const readOwner=()=>sql`SELECT id,email,password_hash,password_salt FROM rahy_customers WHERE LOWER(email)=${email} LIMIT 1`;
    const owners=await readOwner().catch(async(error: {code?:string})=>{
      if(error.code!=="42P01"&&error.code!=="42703")throw error;
      await ensureCustomersTable();return readOwner();
    });
    const owner=owners[0] as {id:string;email:string;password_hash:string;password_salt:string}|undefined;
    if(owner&&isOwnerCustomer(owner)&&validCustomerPassword(password.trim().slice(0,100),owner.password_salt,owner.password_hash)){valid=true;ownerId=owner.id;ownerPasswordHash=owner.password_hash;}
    if(!ownerId){
    const readStaff=()=>sql`SELECT id,password_hash,password_salt FROM rahy_staff WHERE email=${email} AND active=TRUE LIMIT 1`;
    const rows=await readStaff().catch(async(error: {code?:string})=>{
      if(error.code!=="42P01"&&error.code!=="42703")throw error;
      await ensureStaff();return readStaff();
    });
    if(rows[0]&&validCustomerPassword(password,rows[0].password_salt,rows[0].password_hash)){valid=true;staffToken=await newStaffSession(rows[0].id,request,rows[0].password_hash);}
    }
  }else valid=validAdminPassword(password);
  if (!valid) {  return NextResponse.redirect(new URL(`/admin-login?error=1${orderQuery}${viewQuery}`, request.url), 303); }
  await revokeRequestSessions(request);
  await clearLoginFailures(rate.key);
  const response = NextResponse.redirect(new URL(`${calls ? "/admin-pedidos/llamadas" : mobile ? "/admin-pedidos/movil" : "/admin-pedidos"}?unlocked=1${orderQuery}${viewQuery}`, request.url), 303);
  for(const name of [ADMIN_COOKIE,STAFF_COOKIE,CUSTOMER_COOKIE])response.cookies.set(name,"",{path:"/",maxAge:0});
  if(ownerId){
    response.cookies.set(CUSTOMER_COOKIE,await customerSessionValue(ownerId,ADMIN_SESSION_MAX_AGE,request,ownerPasswordHash),{...customerCookieOptions,maxAge:ADMIN_SESSION_MAX_AGE});
  }else{
    response.cookies.set(staffToken?STAFF_COOKIE:ADMIN_COOKIE,staffToken||await adminCookieValue(request),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:ADMIN_SESSION_MAX_AGE});
  }
  response.headers.set("Cache-Control", "no-store");
  return response;
}
