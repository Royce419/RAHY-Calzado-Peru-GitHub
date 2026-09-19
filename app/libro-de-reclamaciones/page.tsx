import Link from "next/link";
import { complaintProvider } from "../../lib/complaints-server";
import ComplaintForm from "./ComplaintForm";
import "./complaints.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Libro de Reclamaciones"};
export default function ComplaintsPage() {
  const provider = complaintProvider();
  return <main className="complaintsPage">
    <Link className="complaintsBack" href="/">← Volver a RAHY</Link>
    <header><p>ATENCIÓN AL CONSUMIDOR</p><h1>Libro de Reclamaciones</h1><p>Cuéntanos lo sucedido. Al registrar tu solicitud recibirás una constancia que podrás descargar o imprimir.</p></header>
    <section className="complaintsProvider"><strong>{provider.name}</strong>{provider.ruc && <span>RUC: {provider.ruc}</span>}{provider.address && <span>{provider.address}</span>}{provider.email && <span>Atención: {provider.email}</span>}</section>
    <ComplaintForm/>
    <aside className="complaintsNotice"><p>El plazo máximo de respuesta es de 15 días hábiles. La respuesta se enviará al correo que indiques.</p><p>Presentar un reclamo no impide acudir a otras vías de solución ni es requisito previo para presentar una denuncia ante Indecopi.</p><a href="https://consumidor.gob.pe/libro-de-reclamaciones/" target="_blank" rel="noreferrer">Información sobre el Libro de Reclamaciones · Indecopi ↗</a></aside>
  </main>;
}
