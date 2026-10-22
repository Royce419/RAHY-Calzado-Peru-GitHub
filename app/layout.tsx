import "./styles/product-gallery.css";
import "./styles/storefront-navigation.css";
/**
 * FUNCIÓN PRINCIPAL: Estructura común de la aplicación, metadatos y carga de las hojas de estilo globales.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import OverlayScrollLock from "./components/OverlayScrollLock";
import PresenceHeartbeat from "./components/PresenceHeartbeat";
import PhotoSearch from "./components/PhotoSearch";
import "./styles/photo-search.css";
import type {Metadata} from "next";import "./globals.css";import "./styles/technical-products.css";import "./styles/payment-admin.css";import "./styles/tracking.css";import "./styles/header-payment-fixes.css";import "./styles/cart-redesign.css";import "./styles/detail-redesign.css";import "./styles/catalog-header.css";import "./styles/mobile-catalog.css";import "./styles/commerce-enhancements.css";import "./styles/scroll-performance.css";import "./styles/storefront-content.css";import "./styles/customer-account.css";import "./styles/customer-account-fixes.css";import "./styles/customer-account-button.css";import "./styles/customer-orders.css";import "./styles/account-security.css";import "./styles/responsive-final.css";import "./styles/storefront-campaign.css";import "./styles/customer-account-redesign.css";import "./styles/catalog-image-framing.css";import "./styles/storefront-mobile.css";import "./styles/storefront-responsive.css";
export const metadata:Metadata={metadataBase:new URL("https://rahy-peru.com"),applicationName:"RAHY Perú",appleWebApp:{capable:true,title:"RAHY Perú",statusBarStyle:"default"},title:{default:"RAHY Perú | Calzado",template:"%s | RAHY Perú"},description:"Calzado industrial, sport y CAT original para dama y caballero. Envíos a todo el Perú.",icons:{icon:[{url:"/favicon.svg",type:"image/svg+xml",sizes:"any"}],shortcut:"/favicon.svg",apple:"/rahy-favicon.png"},openGraph:{title:"RAHY Calzado Perú",description:"Calzado industrial, sport y CAT original. Compra con atención directa y envíos a todo el Perú.",url:"/",siteName:"RAHY Calzado Perú",locale:"es_PE",type:"website",images:[{url:"/rahy-social-cover-2026.png",width:1200,height:630,alt:"RAHY Perú · Calzado para el trabajo y la aventura"}]},twitter:{card:"summary_large_image",title:"RAHY Calzado Perú",description:"Calzado industrial, sport y CAT original.",images:["/rahy-social-cover-2026.png"]}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="es"><body><OverlayScrollLock/>{children}<PhotoSearch/><PresenceHeartbeat/></body></html>}
