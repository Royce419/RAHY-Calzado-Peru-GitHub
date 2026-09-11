import {ownerRequest} from "../../../../lib/owner-request";
import {ensureStaff} from "../../../../lib/staff-auth";
import {hashCustomerPassword} from "../../../../lib/customer-auth";
import {getDb} from "../../../../db";
export async function POST(request:Request){
 if(!await ownerRequest(request))return Response.json({error:"Acceso exclusivo del propietario."},{status:403});
 const body=await request.json().catch(()=>null);
 if(!body)return Response.json({error:"Solicitud inválida."},{status:400});
 await ensureStaff();const sql=getDb();
 if(body.action==="disable"){
  if(typeof body.id!=="string"||!/^[a-f0-9-]{36}$/i.test(body.id))return Response.json({error:"Cuenta inválida."},{status:400});
  await sql`UPDATE rahy_staff SET active=FALSE WHERE id=${body.id}`;
  return Response.json({ok:true});
 }
 const name=typeof body.name==="string"?body.name.trim():"",email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
 const password=typeof body.password==="string"?body.password:"";
 if(name.length<3||name.length>120||email.length>160||!/^\S+@\S+\.\S+$/.test(email)||password.length<12||password.length>100||!["operator","manager"].includes(body.role))return Response.json({error:"Revisa nombre, correo, perfil y contraseña (12 a 100 caracteres)."}, {status:400});
 const secured=hashCustomerPassword(password);
 const rows=await sql`INSERT INTO rahy_staff(id,name,email,password_hash,password_salt,role) VALUES(${crypto.randomUUID()},${name},${email},${secured.hash},${secured.salt},${body.role}) ON CONFLICT(email) DO NOTHING RETURNING id`;
 if(!rows.length)return Response.json({error:"Ese correo ya tiene una cuenta de trabajador."},{status:409});
 return Response.json({ok:true});
}
