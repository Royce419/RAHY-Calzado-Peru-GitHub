/**
 * FUNCIÓN PRINCIPAL: Configuración de la página de seguimiento, incluidos sus metadatos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Seguimiento de pedido",
  description: "Consulta el estado, saldo, guía y código de recojo de tu pedido RAHY.",
  openGraph: {
    title: "Seguimiento de pedido | RAHY Perú",
    description: "Revisa el avance de tu pedido RAHY con tu DNI.",
    url: "/seguimiento-pedido",
    siteName: "RAHY Calzado Perú",
    locale: "es_PE",
    type: "website",
    images: [{
      url: "/rahy-social-cover-2026.png",
      width: 1200,
      height: 630,
      alt: "RAHY Perú · Seguimiento de pedido",
    }],
  },
};

export default function TrackingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
