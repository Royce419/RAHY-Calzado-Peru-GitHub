import Link from 'next/link';
import {headers} from 'next/headers';
import {ownerRequest} from '../../../lib/owner-request';
import Billing from './Billing';
import BillingDemo from './BillingDemo';
import {billingIssuer} from '../../../lib/billing-issuer';
import '../dashboard.css';
import styles from './billing.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Facturación | RAHY Perú',robots:{index:false,follow:false}};
export default async function BillingPage(){
 if(!await ownerRequest(new Request('http://localhost/administrador/facturacion',{headers:await headers()})))return <main className={styles.page}><h1>Acceso exclusivo del propietario</h1><Link href="/">Ingresa desde Mi cuenta →</Link></main>;
 return <main className={styles.page}><nav><Link href="/administrador">← Administración</Link><Link href="/admin-pedidos">Gestionar pedidos</Link></nav><header className={styles.heading}><span>RAHY PERÚ · ADMINISTRACIÓN</span><h1>Facturación electrónica</h1><p>Prepara boletas y facturas a partir de tus ventas.</p><p><strong>{billingIssuer.legalName}</strong><br/>RUC {billingIssuer.ruc} · Precios con IGV incluido<br/>Domicilio proporcionado: {billingIssuer.address}<br/>{billingIssuer.district}, {billingIssuer.province}, {billingIssuer.department} · Ubigeo {billingIssuer.ubigeo}</p></header><aside className={styles.notice}><strong>Etapa 1 · Borradores sin validez tributaria</strong><p>La firma digital y el envío a SUNAT están pendientes. Guardar aquí no emite un comprobante ni reserva una numeración fiscal. Continúa emitiendo tus comprobantes en tu sistema habitual.</p></aside><BillingDemo/><Billing/></main>;
}
