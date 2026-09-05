import { NextResponse } from "next/server";
import { ensureCustomersTable, getDb } from "../../../../db";
import { CUSTOMER_COOKIE, customerCookieOptions, customerSessionValue, hashCustomerPassword, validCustomerPassword } from "../../../../lib/customer-auth";
import { decryptTotp, recoveryHash, verifyTotp } from "../../../../lib/customer-totp";

type Customer={id:string;full_name:string;email:string;dni:string;phone:string;password_hash:string;password_salt:string;totp_enabled:boolean;totp_secret:string|null;recovery_codes:unknown};
const clean=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
export async function POST(request:Request){
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;const action=clean(body?.action,10);const email=clean(body?.email,160).toLowerCase();const password=clean(body?.password,100);
  if(!/^\S+@\S+\.\S+$/.test(email))return Response.json({error:"Ingresa un correo válido."},{status:400});
  if(password.length<8)return Response.json({error:"La contraseña debe tener al menos 8 caracteres."},{status:400});
  await ensureCustomersTable();const sql=getDb();let customer:Customer|undefined;
  if(action==="register"){
    const fullName=clean(body?.fullName,120),dni=clean(body?.dni,8),phone=clean(body?.phone,15);
    if(fullName.length<3||!/^\d{8}$/.test(dni)||!/^\+?\d[\d\s-]{7,14}$/.test(phone))return Response.json({error:"Revisa nombre, DNI y teléfono."},{status:400});
    const exists=await sql`SELECT id FROM rahy_customers WHERE LOWER(email)=${email} OR dni=${dni} LIMIT 1`;
    if(exists.length)return Response.json({error:"Ya existe una cuenta con ese correo o DNI."},{status:409});
    const id=crypto.randomUUID(),secured=hashCustomerPassword(password);const rows=await sql`INSERT INTO rahy_customers (id,full_name,email,dni,phone,password_hash,password_salt) VALUES (${id},${fullName},${email},${dni},${phone},${secured.hash},${secured.salt}) RETURNING *` as Customer[];customer=rows[0];
  }else{
    const rows=await sql`SELECT * FROM rahy_customers WHERE LOWER(email)=${email} LIMIT 1` as Customer[];customer=rows[0];
    if(!customer||!validCustomerPassword(password,customer.password_salt,customer.password_hash))return Response.json({error:"Correo o contraseña incorrectos."},{status:401});
    if(customer.totp_enabled){const otp=clean(body?.otp,20).replace(/\s|-/g,"");let valid=false;try{valid=Boolean(customer.totp_secret&&verifyTotp(decryptTotp(customer.totp_secret),otp))}catch{valid=false}if(!valid&&Array.isArray(customer.recovery_codes)){const hash=recoveryHash(otp);const codes=customer.recovery_codes.filter((item):item is string=>typeof item==="string");if(codes.includes(hash)){valid=true;await sql`UPDATE rahy_customers SET recovery_codes=${JSON.stringify(codes.filter(item=>item!==hash))}::jsonb WHERE id=${customer.id}`;}}if(!otp)return Response.json({requiresTwoFactor:true},{status:202});if(!valid)return Response.json({error:"El código de Authenticator no es válido.",requiresTwoFactor:true},{status:401});}
  }
  const response=NextResponse.json({customer:{name:customer.full_name,email:customer.email}});response.cookies.set(CUSTOMER_COOKIE,customerSessionValue(customer.id),customerCookieOptions);response.headers.set("Cache-Control","no-store");return response;
}
