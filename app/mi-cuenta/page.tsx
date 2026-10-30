/** Área personal del cliente y acceso a sus pedidos. */
import Link from "next/link";
import CustomerAccount from "../CustomerAccount";

export const metadata = { title: "Mi cuenta" };

export default async function AccountPage({searchParams}:{searchParams:Promise<{google?:string;microsoft?:string}>}) {
  const params=await searchParams;
  const google=params.google||params.microsoft;
  const provider=params.microsoft?"Microsoft":"Google";
  const googleError=!google?"":google==="cancelled"?"Cancelaste el acceso con Google. Puedes volver a intentarlo.":google==="expired"?"El acceso con Google venció. Inténtalo nuevamente.":google==="unavailable"?"El acceso con Google no está disponible en este momento.":google==="password"?"Inicia sesión con tu correo y contraseña.":"No se pudo iniciar sesión con Google. Inténtalo nuevamente o usa tu correo y contraseña.";
  return <main className="rahyLegalPage">
    <Link href="/">← Volver a la tienda</Link>
    <h1>Mi cuenta</h1>
    <p>Inicia sesión o crea tu cuenta para comprar y consultar tus pedidos.</p>
    <CustomerAccount initialOpen initialError={googleError.replaceAll("Google",provider)} />
    <nav aria-label="Tu cuenta"><Link href="/mis-pedidos">Mis pedidos</Link><Link href="/seguimiento-pedido">Seguir mi pedido</Link></nav>
  </main>;
}
