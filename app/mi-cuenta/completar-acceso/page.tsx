import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {readAccessCookie,ACCESS_PROFILE_COOKIE,type AccessProfile} from '../../../lib/customer-access';
export const dynamic='force-dynamic';
export const metadata={title:'Completa tu cuenta',robots:{index:false,follow:false}};
export default async function CompleteAccessPage({searchParams}:{searchParams:Promise<{error?:string}>}){
 const profile=readAccessCookie<AccessProfile>(new Request('http://localhost',{headers:await headers()}),ACCESS_PROFILE_COOKIE);
 if(!profile)redirect('/mi-cuenta/acceso');
 const {error}=await searchParams;
 const message=error==='exists'?'Ya existe una cuenta con ese correo o DNI. Usa tu cuenta o recupera el acceso.':error==='fields'?'Revisa tu nombre, DNI y teléfono.':error?'No se pudo completar el registro. Inténtalo nuevamente.':'';
 return <main className="rahyLegalPage"><Link href="/mi-cuenta">← Volver a mi cuenta</Link><h1>Completa tu cuenta</h1><p>Tu correo está verificado: <strong>{profile.email}</strong>. Completa tus datos para comprar y consultar tus pedidos.</p><form className="googleCompleteForm" action="/api/customer/access/complete" method="post">
 <label>Nombre completo<input name="name" defaultValue={profile.name} minLength={3} maxLength={120} autoComplete="name" required/></label>
 <label>DNI<input name="dni" inputMode="numeric" pattern="\d{8}" maxLength={8} required/></label>
 <label>Teléfono<input name="phone" type="tel" autoComplete="tel" maxLength={15} required/></label>
 {message&&<p role="alert">{message}</p>}<button type="submit">Crear mi cuenta</button></form></main>;
}
