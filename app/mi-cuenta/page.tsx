/** Área personal del cliente y acceso a sus pedidos. */
import Link from "next/link";
import CustomerAccount from "../CustomerAccount";

export const metadata = { title: "Mi cuenta" };

export default function AccountPage() {
  return <main className="rahyLegalPage">
    <Link href="/">← Volver a la tienda</Link>
    <h1>Mi cuenta</h1>
    <p>Inicia sesión o crea tu cuenta para comprar y consultar tus pedidos.</p>
    <CustomerAccount initialOpen />
    <nav aria-label="Tu cuenta"><Link href="/mis-pedidos">Mis pedidos</Link><Link href="/seguimiento-pedido">Seguir mi pedido</Link></nav>
  </main>;
}
