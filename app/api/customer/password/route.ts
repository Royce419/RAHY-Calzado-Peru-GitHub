import { checkMutationRequest, readJsonBody } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Proceso de recuperación de contraseña del cliente.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { ensureCustomersTable, getDb } from "../../../../db";
import { recoveryEmailConfigured, sendRecoveryEmail } from "../../../../lib/customer-email";
import { hashCustomerPassword } from "../../../../lib/customer-auth";
import { reserveLoginAttempt } from "../../../../lib/login-rate-limit";

export const runtime="nodejs";

const clean=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
function codeHash(email:string,code:string){const secret=process.env.CUSTOMER_SESSION_SECRET||process.env.ADMIN_PASSWORD;if(!secret?.trim())throw new Error("Recovery secret unavailable");return createHmac("sha256",secret).update(`${email}:${code}`).digest("hex");}
function sameHash(a:string,b:string){try{const x=Buffer.from(a,"hex"),y=Buffer.from(b,"hex");return x.length===y.length&&timingSafeEqual(x,y)}catch{return false}}
function safe(value:string){return value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));}

async function handlePassword(request:Request){
 const body=await readJsonBody(request).catch(()=>null) as Record<string,unknown>|null;const action=clean(body?.action,10),email=clean(body?.email,160).toLowerCase();
 if(action!=="request"&&action!=="reset")return Response.json({error:"Solicitud inválida."},{status:400});
 if(!/^\S+@\S+\.\S+$/.test(email))return Response.json({error:"Ingresa un correo válido."},{status:400});
 const rate=await reserveLoginAttempt(request,"password-recovery");
 if(rate.blocked)return Response.json({error:"Demasiados intentos. Espera cinco minutos antes de volver a intentar."},{status:429,headers:{"Retry-After":String(rate.retryAfter),"Cache-Control":"no-store"}});
 await ensureCustomersTable();const sql=getDb();
 if(action==="request"){
  if(!recoveryEmailConfigured()){console.error("Recuperación: falta configurar el servicio de correo.");return Response.json({error:"El envío de códigos no está disponible por el momento. Inténtalo más tarde."},{status:503});}
  const rows=await sql`SELECT id,full_name FROM rahy_customers WHERE LOWER(email)=${email} LIMIT 1` as Array<{id:string;full_name:string}>;
  if(rows.length){
   const code=String(randomInt(100000,1000000)),hash=codeHash(email,code);
   // Reserve at most one email per minute, including concurrent requests.
   const reserved=await sql`UPDATE rahy_customers SET reset_code_hash=${hash},reset_expires_at=NOW()+INTERVAL '10 minutes',reset_attempts=0 WHERE id=${rows[0].id} AND (reset_expires_at IS NULL OR reset_expires_at<=NOW()+INTERVAL '9 minutes') RETURNING id`;
   if(reserved.length){
    try{
     await sendRecoveryEmail({
      to:email,
      text:`Tu código para recuperar tu cuenta RAHY es: ${code}. Vence en 10 minutos. Si no solicitaste este cambio, ignora el mensaje.`,
      html:`<div style="font-family:Arial;padding:24px"><h2>Hola, ${safe(rows[0].full_name)}</h2><p>Tu código para recuperar tu cuenta RAHY es:</p><p style="font-size:34px;font-weight:bold;letter-spacing:8px">${code}</p><p>El código vence en 10 minutos. Si no solicitaste este cambio, ignora el mensaje.</p></div>`,
     });
    }catch{
     console.error("Recuperación: el servicio de correo no pudo enviar el código.");
     await sql`UPDATE rahy_customers SET reset_code_hash=NULL,reset_expires_at=NULL WHERE id=${rows[0].id} AND reset_code_hash=${hash}`;
     return Response.json({error:"No se pudo enviar el código. Inténtalo nuevamente en unos minutos."},{status:502});
    }
   }
  }
  return Response.json({ok:true,message:"Si el correo está registrado, recibirás un código de 6 números."});
 }
 const code=clean(body?.code,100),password=clean(body?.password,100);if(!/^\d{6}$/.test(code)||password.length<8)return Response.json({error:"Revisa el código y usa una contraseña de al menos 8 caracteres."},{status:400});
 const rows=await sql`SELECT id,reset_code_hash,reset_expires_at,reset_attempts FROM rahy_customers WHERE LOWER(email)=${email} LIMIT 1` as Array<{id:string;reset_code_hash:string|null;reset_expires_at:string|null;reset_attempts:number}>;const customer=rows[0];if(!customer||customer.reset_attempts>=5||!customer.reset_expires_at||new Date(customer.reset_expires_at).getTime()<Date.now()||!customer.reset_code_hash||!sameHash(customer.reset_code_hash,codeHash(email,code))){if(customer)await sql`UPDATE rahy_customers SET reset_attempts=reset_attempts+1 WHERE id=${customer.id}`;return Response.json({error:"El código es incorrecto o ya venció."},{status:400});}
 const secured=hashCustomerPassword(password);const updated=await sql`UPDATE rahy_customers SET password_hash=${secured.hash},password_salt=${secured.salt},reset_code_hash=NULL,reset_expires_at=NULL,reset_attempts=0 WHERE id=${customer.id} AND reset_code_hash=${customer.reset_code_hash} AND reset_expires_at>NOW() AND reset_attempts<5 RETURNING id`;if(!updated.length)return Response.json({error:"El código es incorrecto o ya venció."},{status:400});return Response.json({ok:true,message:"Contraseña actualizada. Ya puedes iniciar sesión."});
}

export async function POST(request:Request){
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
 try{return await handlePassword(request);}catch{
  console.error("Recuperación: error al procesar la solicitud.");
  return Response.json({error:"No se pudo procesar la recuperación. Inténtalo más tarde."},{status:503});
 }
}
