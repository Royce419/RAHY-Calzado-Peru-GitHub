import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {readGoogleCookie,GOOGLE_PROFILE_COOKIE,type GoogleProfile} from '../../../lib/google-auth';
export const dynamic='force-dynamic';
export const metadata={title:'Completa tu cuenta',robots:{index:false,follow:false}};
export default async function CompleteGooglePage({searchParams}:{searchParams:Promise<{error?:string}>}){
 const profile=readGoogleCookie<GoogleProfile>(new Request('http://localhost',{headers:await headers()}),GOOGLE_PROFILE_COOKIE);
 if(!profile)redirect('/mi-cuenta?google=expired');
 const {error}=await searchParams;
 const message=error==='exists'?'Ya existe una cuenta con ese correo o DNI. Inicia sesión con tu cuenta o recupera tu contraseña.':error==='fields'?'Revisa tu nombre, DNI y teléfono.':error?'No se pudo completar el registro. Inténtalo nuevamente.':'';
 return <main className="rahyLegalPage"><Link href="/mi-cuenta">← Volver a mi cuenta</Link><h1>Completa tu cuenta</h1><p>Google verificó tu correo: <strong>{profile.email}</strong>. Completa tus datos para comprar y consultar tus pedidos.</p><form className="googleCompleteForm" action="/api/customer/google/complete" method="post">
 <label>Nombre completo<input name="name" defaultValue={profile.name} minLength={3} maxLength={120} autoComplete="name" required/></label>
 <label>DNI<input name="dni" inputMode="numeric" pattern="\d{8}" maxLength={8} required/></label>
 <label>Teléfono<input name="phone" type="tel" autoComplete="tel" maxLength={15} required/></label>
 {message&&<p role="alert">{message}</p>}<button type="submit">Crear mi cuenta</button></form></main>;
}
