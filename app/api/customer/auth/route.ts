/**
 * FUNCIÓN PRINCIPAL: Operaciones de autenticación y registro de clientes.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { loginRateStatus, recordLoginFailure, clearLoginFailures } from "../../../../lib/login-rate-limit";
import { isOwnerCustomer } from "../../../../lib/owner-access";
import { NextResponse } from "next/server";
import { ensureCustomersTable, getDb } from "../../../../db";
import { CUSTOMER_COOKIE, customerCookieOptions, customerSessionValue, hashCustomerPassword, validCustomerPassword } from "../../../../lib/customer-auth";

type Customer={id:string;full_name:string;email:string;dni:string;phone:string;password_hash:string;password_salt:string};
const clean=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 let databasePhase=false;
 try {
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;const action=clean(body?.action,10);const email=clean(body?.email,160).toLowerCase();const password=clean(body?.password,100);
  if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"La solicitud no es válida."},400);
  if(action!=="login"&&action!=="register")return json({error:"Acción no válida."},400);
  if(!/^\S+@\S+\.\S+$/.test(email))return json({error:"Ingresa un correo válido."},400);
  if(password.length<8)return json({error:"La contraseña debe tener al menos 8 caracteres."},400);
  if(!process.env.DATABASE_URL?.trim()||!(process.env.CUSTOMER_SESSION_SECRET||process.env.ADMIN_PASSWORD)?.trim())
    return json({error:"El acceso no está disponible: falta configurar el servicio. Comunícate con la tienda."},503);
  const rate = await loginRateStatus(request, "customer");
  if(rate.blocked) return NextResponse.json({error:"Demasiados intentos. Espera cinco minutos antes de volver a intentar."},{status:429,headers:{"Retry-After":String(rate.retryAfter),"Cache-Control":"no-store"}});
  await recordLoginFailure(rate.key);
  databasePhase=true;
  await ensureCustomersTable();const sql=getDb();let customer:Customer|undefined;
  if(action==="register"){
    const fullName=clean(body?.fullName,120),dni=clean(body?.dni,8),phone=clean(body?.phone,15);
    if(fullName.length<3||!/^\d{8}$/.test(dni)||!/^\+?\d[\d\s-]{7,14}$/.test(phone))return json({error:"Revisa nombre, DNI y teléfono."},400);
    const exists=await sql`SELECT id FROM rahy_customers WHERE LOWER(email)=${email} OR dni=${dni} LIMIT 1`;
    if(exists.length)return json({error:"Ya existe una cuenta con ese correo o DNI."},409);
    const id=crypto.randomUUID(),secured=hashCustomerPassword(password);const rows=await sql`INSERT INTO rahy_customers (id,full_name,email,dni,phone,password_hash,password_salt) VALUES (${id},${fullName},${email},${dni},${phone},${secured.hash},${secured.salt}) RETURNING *` as Customer[];customer=rows[0];
  }else{
    const rows=await sql`SELECT * FROM rahy_customers WHERE LOWER(email)=${email} LIMIT 1` as Customer[];customer=rows[0];
    if(!customer||!validCustomerPassword(password,customer.password_salt,customer.password_hash))return json({error:"Correo o contraseña incorrectos."},401);
  }
  await clearLoginFailures(rate.key);
  databasePhase=false;
  if(!customer)throw new Error("Missing customer");
  const response=json({customer:{name:customer.full_name,email:customer.email,isOwner:isOwnerCustomer(customer)}});response.cookies.set(CUSTOMER_COOKIE,customerSessionValue(customer.id),customerCookieOptions);response.headers.set("Cache-Control","no-store");return response;
 } catch(cause) {
  const code=typeof cause==="object"&&cause!==null&&"code" in cause?String(cause.code):"";
  if(code==="23505")return json({error:"Ya existe una cuenta con ese correo o DNI."},409);
  // Never log the request, database URL, credentials or provider error text.
  console.error("customer_auth_failed",{category:databasePhase?"database_or_credentials":"session"});
  return json({error:databasePhase?"No pudimos consultar o guardar tu cuenta. El servicio de datos no está disponible; inténtalo más tarde.":"No pudimos iniciar la sesión. Inténtalo más tarde o comunícate con la tienda."},databasePhase?503:500);
 }
}
