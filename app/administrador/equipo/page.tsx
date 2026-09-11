import {headers} from "next/headers";
import Link from "next/link";
import {ownerRequest} from "../../../lib/owner-request";
import {ensureStaff} from "../../../lib/staff-auth";
import {getDb} from "../../../db";
import Team from "./Team";
import "../dashboard.css";
export const dynamic="force-dynamic";
export default async function TeamPage(){
 if(!await ownerRequest(new Request("http://localhost",{headers:await headers()})))return <main className="ownerPanel"><h1>Acceso exclusivo del propietario</h1><Link href="/">Volver a RAHY</Link></main>;
 await ensureStaff();const sql=getDb();
 const rows=await sql`SELECT id,name,email,role,active FROM rahy_staff ORDER BY name`;
 return <main className="ownerPanel" style={{padding:"32px clamp(16px,5vw,64px)"}}><Link href="/administrador">← Volver al administrador</Link><h1 style={{marginTop:24}}>Equipo de RAHY</h1><Team members={rows as {id:string;name:string;email:string;role:string;active:boolean}[]}/></main>;
}
