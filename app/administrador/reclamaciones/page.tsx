import Link from "next/link";
import { headers } from "next/headers";
import { ownerRequest } from "../../../lib/owner-request";
import { getDb } from "../../../db";
import { ensureComplaintsTable } from "../../../lib/complaints-server";
import { complaintLabels, type Complaint } from "../../../lib/complaints";
import "../../libro-de-reclamaciones/complaints.css";

export const dynamic="force-dynamic";
export const metadata={title:"Reclamaciones · Administración",robots:{index:false,follow:false}};
export default async function AdminComplaints({searchParams}:{searchParams:Promise<{page?:string}>}) {
  if(!await ownerRequest(new Request("http://localhost",{headers:await headers()})))return <main className="complaintsPage"><h1>Acceso exclusivo del propietario</h1><Link href="/">Iniciar sesión en RAHY</Link></main>;
  const query=await searchParams;
  const page=Math.max(1,Math.min(100000,Number.parseInt(query.page||"1",10)||1));
  await ensureComplaintsTable();
  const sql=getDb();
  const rows=await sql`SELECT number,created_at,data FROM rahy_complaints ORDER BY number DESC LIMIT 21 OFFSET ${(page-1)*20}`;
  return <main className="complaintsPage"><Link className="complaintsBack" href="/administrador">← Volver al resumen</Link><h1>Libro de Reclamaciones</h1><p>Solicitudes recibidas, de la más reciente a la más antigua. Responde al correo del consumidor en un plazo máximo de 15 días hábiles.</p>
    {!rows.length&&<p>No hay solicitudes en esta página.</p>}
    {rows.slice(0,20).map(row=>{const data=row.data as Complaint;return <details className="complaintReceipt" key={String(row.number)}><summary>LR-{String(row.number).padStart(6,"0")} · {data.kind} · {data.fullName}</summary><p>{new Date(row.created_at).toLocaleString("es-PE",{timeZone:"America/Lima"})}</p><dl>{Object.entries(complaintLabels).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{typeof data[key as keyof Complaint]==="boolean"?data.minor?"Sí":"No":data[key as keyof Complaint]||"—"}</dd></div>)}</dl></details>;})}
    <nav className="complaintsActions" aria-label="Páginas de reclamaciones">{page>1&&<Link href={`?page=${page-1}`}>Anterior</Link>}<span>Página {page}</span>{rows.length>20&&<Link href={`?page=${page+1}`}>Siguiente</Link>}</nav>
  </main>;
}
