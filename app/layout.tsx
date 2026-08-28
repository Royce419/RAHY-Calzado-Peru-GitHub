import type {Metadata} from "next";import "./globals.css";import "./technical-products.css";import "./payment-admin.css";import "./header-payment-fixes.css";import "./cart-redesign.css";import "./detail-redesign.css";import "./catalog-header.css";import "./mobile-catalog.css";
export const metadata:Metadata={title:"RAHY Calzado Perú",description:"Calzado industrial, sport y CAT original para dama y caballero."};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>}
