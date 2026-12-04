/**
 * FUNCIÓN PRINCIPAL: Pantalla que ve el cliente cuando algo falla, con reintento y contacto por WhatsApp.
 * Usa estilos en línea porque global-error.tsx no carga los estilos de la tienda.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import {useEffect} from "react";

const whatsapp = `https://wa.me/51912512980?text=${encodeURIComponent("Hola RAHY Perú, la página me mostró un error. ¿Me ayudan con mi pedido?")}`;

export default function StoreErrorView({retry}: {retry: () => void}) {
  useEffect(() => {
    // Avisa al propietario; si falla, el cliente igual ve la pantalla.
    void fetch("/api/client-error", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({path: window.location.pathname}), keepalive: true}).catch(() => undefined);
  }, []);
  return <main role="alert" style={{minHeight: "100vh", boxSizing: "border-box", display: "grid", placeItems: "center", padding: "48px 20px", background: "#f7f5ef", color: "#142c30", fontFamily: "Arial, Helvetica, sans-serif"}}>
    <div style={{maxWidth: 520, textAlign: "center"}}>
      <p style={{letterSpacing: ".14em", fontSize: 12, fontWeight: 700, color: "#5c6b6d", margin: 0}}>RAHY PERÚ</p>
      <h1 style={{fontSize: 30, lineHeight: 1.2, margin: "14px 0 12px"}}>Ocurrió un problema al cargar esta página</h1>
      <p style={{fontSize: 16, lineHeight: 1.6, color: "#3b4a4c", margin: "0 0 28px"}}>Ya nos llegó el aviso. Vuelve a intentarlo; si estabas haciendo un pedido, escríbenos por WhatsApp y te ayudamos a terminarlo.</p>
      <div style={{display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap"}}>
        <button type="button" onClick={() => retry()} style={{padding: "14px 24px", border: 0, borderRadius: 999, background: "#142c30", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer"}}>Reintentar</button>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" style={{padding: "14px 24px", borderRadius: 999, background: "#1f7a4d", color: "#fff", fontSize: 15, fontWeight: 700, textDecoration: "none"}}>Escribir por WhatsApp</a>
      </div>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- recarga completa: no reusar el estado que falló */}
      <p style={{marginTop: 26}}><a href="/" style={{color: "#142c30", fontWeight: 700}}>Volver a la tienda</a></p>
    </div>
  </main>;
}
