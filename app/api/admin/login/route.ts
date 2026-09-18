/**
 * FUNCIÓN PRINCIPAL: Valida el acceso administrativo y establece la sesión correspondiente.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { isOwnerCustomer } from "../../../../lib/owner-access";
import { ensureStaff, newStaffSession, STAFF_COOKIE } from "../../../../lib/staff-auth";
import { ensureCustomersTable, getDb } from "../../../../db";
import { CUSTOMER_COOKIE, customerCookieOptions, customerSessionValue, validCustomerPassword } from "../../../../lib/customer-auth";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieValue, validAdminPassword } from "../../../../lib/admin-auth";
import { clearLoginFailures, loginRateStatus, recordLoginFailure } from "../../../../lib/login-rate-limit";

export async function POST(request: Request) {
  const candidate=new URL(request.url).searchParams.get("pedido")||"";
  const mobile = new URL(request.url).searchParams.get("vista") === "movil";
  const viewQuery = mobile ? "&vista=movil" : "";
  const orderQuery=/^[A-Za-z0-9-]{1,80}$/.test(candidate)?`&pedido=${encodeURIComponent(candidate)}`:"";
  const rate = await loginRateStatus(request);
  if (rate.blocked) return NextResponse.redirect(new URL(`/admin-login?error=locked&retry=${rate.retryAfter}${orderQuery}${viewQuery}`, request.url), 303);
  const form = await request.formData();
  const password = String(form.get("password") || "");
  const email=String(form.get("email")||"").trim().toLowerCase();
  let staffToken="";
  let valid=false;
  let ownerId="";
  if(email){
    const sql=getDb();
    const readOwner=()=>sql`SELECT id,email,password_hash,password_salt FROM rahy_customers WHERE LOWER(email)=${email} LIMIT 1`;
    const owners=await readOwner().catch(async(error: {code?:string})=>{
      if(error.code!=="42P01"&&error.code!=="42703")throw error;
      await ensureCustomersTable();return readOwner();
    });
    const owner=owners[0] as {id:string;email:string;password_hash:string;password_salt:string}|undefined;
    if(owner&&isOwnerCustomer(owner)&&validCustomerPassword(password.trim().slice(0,100),owner.password_salt,owner.password_hash)){valid=true;ownerId=owner.id;}
    if(!ownerId){
    const readStaff=()=>sql`SELECT id,password_hash,password_salt FROM rahy_staff WHERE email=${email} AND active=TRUE LIMIT 1`;
    const rows=await readStaff().catch(async(error: {code?:string})=>{
      if(error.code!=="42P01"&&error.code!=="42703")throw error;
      await ensureStaff();return readStaff();
    });
    if(rows[0]&&validCustomerPassword(password,rows[0].password_salt,rows[0].password_hash)){valid=true;staffToken=await newStaffSession(rows[0].id);}
    }
  }else valid=validAdminPassword(password);
  if (!valid) { await recordLoginFailure(rate.key); return NextResponse.redirect(new URL(`/admin-login?error=1${orderQuery}${viewQuery}`, request.url), 303); }
  await clearLoginFailures(rate.key);
  const response = NextResponse.redirect(new URL(`${mobile ? "/admin-pedidos/movil" : "/admin-pedidos"}?unlocked=1${orderQuery}${viewQuery}`, request.url), 303);
  for(const name of [ADMIN_COOKIE,STAFF_COOKIE,CUSTOMER_COOKIE])response.cookies.set(name,"",{path:"/",maxAge:0});
  if(ownerId){
    response.cookies.set(CUSTOMER_COOKIE,customerSessionValue(ownerId),{...customerCookieOptions,maxAge:8*60*60});
  }else{
    response.cookies.set(staffToken?STAFF_COOKIE:ADMIN_COOKIE,staffToken||adminCookieValue(),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/"});
  }
  response.headers.set("Cache-Control", "no-store");
  return response;
}
